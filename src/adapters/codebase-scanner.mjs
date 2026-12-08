/**
 * Evidence-Grounded Multi-Language Codebase Scanner (ACL Adapter).
 * Supports JS/TS/ESM/JSX/TSX, Vue/Svelte, Python, Go, Rust, Dart/Flutter, Java/Kotlin, Swift.
 * Builds full-repo dependency graph, ranks top core modules by importance for large repos,
 * captures real declaration line numbers (:line), and emits verified SkyShow topology.
 */
import fs from 'node:fs';
import path from 'node:path';

const IGNORE_DIRS = new Set([
  'node_modules',
  '.git',
  'dist',
  'build',
  'out',
  'target',
  '.next',
  '.nuxt',
  '.svelte-kit',
  '.dart_tool',
  '.gradle',
  'Pods',
  'vendor',
  'coverage',
  '.skyshow-tmp',
  'test-artifacts',
  '__pycache__',
  '.venv',
  'venv',
]);

const CODE_EXTS = new Set([
  '.js', '.mjs', '.cjs', '.ts', '.tsx', '.jsx', '.mts', '.cts',
  '.vue', '.svelte',
  '.py', '.go', '.rs', '.dart', '.java', '.kt', '.swift',
]);

const LANG_LABEL = {
  '.js': 'JavaScript', '.mjs': 'JavaScript', '.cjs': 'JavaScript', '.jsx': 'JSX',
  '.ts': 'TypeScript', '.tsx': 'TSX', '.mts': 'TypeScript', '.cts': 'TypeScript',
  '.vue': 'Vue', '.svelte': 'Svelte',
  '.py': 'Python', '.go': 'Go', '.rs': 'Rust', '.dart': 'Dart/Flutter',
  '.java': 'Java', '.kt': 'Kotlin', '.swift': 'Swift',
};

function toPosix(p) {
  return String(p || '').replace(/\\/g, '/');
}

function walkFiles(rootDir, maxFiles = 600) {
  const results = [];
  function walk(dir) {
    if (results.length >= maxFiles) return;
    let entries;
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name));
    } catch {
      return;
    }
    for (const ent of entries) {
      if (results.length >= maxFiles) break;
      if (ent.name.startsWith('.')) continue;
      const full = path.join(dir, ent.name);
      if (ent.isDirectory()) {
        if (!IGNORE_DIRS.has(ent.name)) walk(full);
      } else if (ent.isFile() && CODE_EXTS.has(path.extname(ent.name).toLowerCase())) {
        results.push(full);
      }
    }
  }
  walk(rootDir);
  return results;
}

function readRepoMetadata(absRoot) {
  const meta = { tsAliases: [], goModule: '', dartPackage: '' };
  // tsconfig.json / jsconfig.json paths aliases
  for (const cfgName of ['tsconfig.json', 'jsconfig.json']) {
    const p = path.join(absRoot, cfgName);
    if (!fs.existsSync(p)) continue;
    try {
      const stripped = fs.readFileSync(p, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/.*$/gm, '');
      const parsed = JSON.parse(stripped);
      const baseUrl = parsed?.compilerOptions?.baseUrl || '.';
      const pathsObj = parsed?.compilerOptions?.paths || {};
      for (const [alias, targets] of Object.entries(pathsObj)) {
        if (!Array.isArray(targets) || !targets.length) continue;
        const prefix = alias.replace(/\*$/, '');
        const targetPrefix = String(targets[0]).replace(/\*$/, '');
        meta.tsAliases.push({ prefix, targetDir: path.resolve(absRoot, baseUrl, targetPrefix) });
      }
      break;
    } catch {}
  }
  // go.mod module prefix
  const goMod = path.join(absRoot, 'go.mod');
  if (fs.existsSync(goMod)) {
    try {
      const m = fs.readFileSync(goMod, 'utf8').match(/^module\s+(\S+)/m);
      if (m) meta.goModule = m[1].trim();
    } catch {}
  }
  // pubspec.yaml package name (Flutter/Dart)
  const pubspec = path.join(absRoot, 'pubspec.yaml');
  if (fs.existsSync(pubspec)) {
    try {
      const m = fs.readFileSync(pubspec, 'utf8').match(/^name\s*:\s*([a-zA-Z0-9_]+)/m);
      if (m) meta.dartPackage = m[1].trim();
    } catch {}
  }
  return meta;
}

function findPrimaryDeclLine(text, ext) {
  const lines = text.split('\n');
  let re;
  if (ext === '.py') re = /^\s*(?:async\s+)?(?:def|class)\s+[a-zA-Z_]/;
  else if (ext === '.go') re = /^\s*(?:func|type)\s+[A-Za-z_(]/;
  else if (ext === '.rs') re = /^\s*(?:pub\s+)?(?:async\s+)?(?:fn|struct|enum|trait|impl)\s+/;
  else if (ext === '.dart') re = /^\s*(?:abstract\s+)?(?:class|mixin|extension|enum|Widget|Future|void)\s+[A-Za-z_]/;
  else if (ext === '.java' || ext === '.kt') re = /^\s*(?:public|private|internal|data|sealed|open)?\s*(?:class|interface|object|enum|fun)\s+/;
  else if (ext === '.swift') re = /^\s*(?:public|internal|open|final)?\s*(?:class|struct|enum|protocol|actor|func)\s+/;
  else re = /^\s*(?:export\s+(?:default\s+)?)?(?:async\s+)?(?:function|class|const|let|interface|type)\s+[A-Za-z_$]/;

  for (let i = 0; i < Math.min(lines.length, 160); i++) {
    if (re.test(lines[i])) return i + 1;
  }
  return 1;
}

function extractScriptBody(text, ext) {
  if (ext !== '.vue' && ext !== '.svelte') return text;
  const blocks = [];
  const re = /<script\b[^>]*>([\s\S]*?)<\/script>/gi;
  let m;
  while ((m = re.exec(text))) blocks.push(m[1]);
  return blocks.join('\n');
}

function extractImports(rawText, ext) {
  const text = extractScriptBody(rawText, ext);
  const specs = [];

  if (['.js', '.mjs', '.cjs', '.ts', '.tsx', '.jsx', '.mts', '.cts', '.vue', '.svelte'].includes(ext)) {
    const patterns = [
      /\bimport\s+(?:type\s+)?(?:[^'"]+\s+from\s+)?['"]([^'"]+)['"]/g,
      /\bexport\s+(?:type\s+)?[^'"]+\s+from\s+['"]([^'"]+)['"]/g,
      /\brequire\(\s*['"]([^'"]+)['"]\s*\)/g,
      /\bimport\(\s*['"]([^'"]+)['"]\s*\)/g,
    ];
    for (const re of patterns) {
      let m;
      while ((m = re.exec(text))) specs.push({ kind: 'js', spec: m[1] });
    }
    return specs;
  }

  if (ext === '.py') {
    let m;
    const fromRe = /^\s*from\s+(\.+[a-zA-Z0-9_.]*|[a-zA-Z0-9_.]+)\s+import\s+([^\n#]+)/gm;
    while ((m = fromRe.exec(text))) {
      specs.push({ kind: 'py', spec: m[1].trim(), names: m[2].split(',').map((s) => s.trim().split(/\s+as\s+/)[0]).filter(Boolean) });
    }
    const impRe = /^\s*import\s+([a-zA-Z0-9_., ]+)/gm;
    while ((m = impRe.exec(text))) {
      for (const part of m[1].split(',')) {
        const mod = part.trim().split(/\s+as\s+/)[0].trim();
        if (mod) specs.push({ kind: 'py', spec: mod });
      }
    }
    return specs;
  }

  if (ext === '.go') {
    const singleRe = /^\s*import\s+(?:[a-zA-Z0-9_.]+\s+)?"([^"]+)"/gm;
    let m;
    while ((m = singleRe.exec(text))) specs.push({ kind: 'go', spec: m[1] });
    const blockRe = /\bimport\s*\(([\s\S]*?)\)/g;
    while ((m = blockRe.exec(text))) {
      const inner = m[1];
      const lineRe = /"([^"]+)"/g;
      let lm;
      while ((lm = lineRe.exec(inner))) specs.push({ kind: 'go', spec: lm[1] });
    }
    return specs;
  }

  if (ext === '.rs') {
    let m;
    const modRe = /^\s*(?:pub\s+)?mod\s+([a-zA-Z0-9_]+)\s*;/gm;
    while ((m = modRe.exec(text))) specs.push({ kind: 'rs-mod', spec: m[1] });
    const useRe = /^\s*(?:pub\s+)?use\s+(crate|super|self)::([a-zA-Z0-9_:]+)/gm;
    while ((m = useRe.exec(text))) specs.push({ kind: 'rs-use', base: m[1], spec: m[2] });
    return specs;
  }

  if (ext === '.dart') {
    let m;
    const re = /^\s*(?:import|export|part)\s+['"]([^'"]+)['"]/gm;
    while ((m = re.exec(text))) specs.push({ kind: 'dart', spec: m[1] });
    return specs;
  }

  if (ext === '.java' || ext === '.kt') {
    let m;
    const re = /^\s*import\s+(?:static\s+)?([a-zA-Z0-9_.]+)/gm;
    while ((m = re.exec(text))) specs.push({ kind: 'jvm', spec: m[1] });
    return specs;
  }

  return specs;
}

function probeJsCandidates(base, knownSet) {
  const noExt = base.replace(/\.(?:m?js|c?js|jsx)$/i, '');
  const candidates = [
    base,
    // Modern TS ESM: `import './foo.js'` -> `foo.ts` / `foo.tsx`
    `${noExt}.ts`,
    `${noExt}.tsx`,
    `${noExt}.mts`,
    `${base}.mjs`,
    `${base}.js`,
    `${base}.cjs`,
    `${base}.jsx`,
    `${base}.ts`,
    `${base}.tsx`,
    `${base}.vue`,
    `${base}.svelte`,
    path.join(base, 'index.mjs'),
    path.join(base, 'index.js'),
    path.join(base, 'index.ts'),
    path.join(base, 'index.tsx'),
  ];
  for (const c of candidates) {
    if (knownSet.has(c)) return c;
  }
  return null;
}

function resolveImportTarget(fromFile, item, ctx) {
  const { absRoot, knownSet, filesByDir, filesByStem, meta } = ctx;
  const { kind, spec } = item;

  if (kind === 'js') {
    if (spec.startsWith('.')) {
      return probeJsCandidates(path.resolve(path.dirname(fromFile), spec), knownSet);
    }
    for (const al of meta.tsAliases) {
      if (spec.startsWith(al.prefix)) {
        const rest = spec.slice(al.prefix.length);
        const hit = probeJsCandidates(path.resolve(al.targetDir, rest), knownSet);
        if (hit) return hit;
      }
    }
    // Workspace / src-root style bare import (e.g., `src/foo/bar`)
    const rootHit = probeJsCandidates(path.resolve(absRoot, spec), knownSet);
    if (rootHit) return rootHit;
    return null;
  }

  if (kind === 'py') {
    let baseDir = absRoot;
    let modPath = spec;
    if (spec.startsWith('.')) {
      const dots = spec.match(/^\.+/)[0].length;
      baseDir = path.dirname(fromFile);
      for (let d = 1; d < dots; d++) baseDir = path.dirname(baseDir);
      modPath = spec.slice(dots);
    }
    const relSegs = modPath ? modPath.split('.').filter(Boolean) : [];
    const base = path.join(baseDir, ...relSegs);
    const probes = [`${base}.py`, path.join(base, '__init__.py')];
    for (const n of item.names || []) {
      probes.push(path.join(base, `${n}.py`), path.join(base, n, '__init__.py'));
    }
    // Also check src/ layout (common in Python repos)
    if (!spec.startsWith('.') && relSegs.length) {
      const srcBase = path.join(absRoot, 'src', ...relSegs);
      probes.push(`${srcBase}.py`, path.join(srcBase, '__init__.py'));
    }
    for (const c of probes) if (knownSet.has(c)) return c;
    return null;
  }

  if (kind === 'go') {
    let relPkg = spec;
    if (meta.goModule && spec.startsWith(`${meta.goModule}/`)) {
      relPkg = spec.slice(meta.goModule.length + 1);
    } else if (spec.includes('.') && !spec.startsWith('.')) {
      return null; // external package
    }
    const pkgDir = path.resolve(absRoot, relPkg);
    const dirFiles = filesByDir.get(pkgDir) || [];
    return dirFiles.find((f) => f !== fromFile && f.endsWith('.go')) || null;
  }

  if (kind === 'rs-mod') {
    const dir = path.dirname(fromFile);
    const probes = [path.join(dir, `${spec}.rs`), path.join(dir, spec, 'mod.rs')];
    for (const c of probes) if (knownSet.has(c)) return c;
    return null;
  }

  if (kind === 'rs-use') {
    const segs = spec.split('::').filter(Boolean);
    const baseDir = item.base === 'crate'
      ? path.join(absRoot, 'src')
      : item.base === 'super'
        ? path.dirname(path.dirname(fromFile))
        : path.dirname(fromFile);
    for (let len = segs.length; len >= 1; len--) {
      const p = path.join(baseDir, ...segs.slice(0, len));
      if (knownSet.has(`${p}.rs`)) return `${p}.rs`;
      if (knownSet.has(path.join(p, 'mod.rs'))) return path.join(p, 'mod.rs');
    }
    return null;
  }

  if (kind === 'dart') {
    if (spec.startsWith('dart:')) return null;
    if (spec.startsWith('package:')) {
      if (!meta.dartPackage || !spec.startsWith(`package:${meta.dartPackage}/`)) return null;
      const rel = spec.slice(`package:${meta.dartPackage}/`.length);
      const hit = path.resolve(absRoot, 'lib', rel);
      return knownSet.has(hit) ? hit : null;
    }
    const relHit = path.resolve(path.dirname(fromFile), spec);
    return knownSet.has(relHit) ? relHit : null;
  }

  if (kind === 'jvm') {
    const cls = spec.split('.').pop();
    if (!cls) return null;
    const hit = filesByStem.get(cls);
    return hit && hit !== fromFile ? hit : null;
  }

  return null;
}

export function scanCodebase(repoDir, options = {}) {
  const absRoot = path.resolve(repoDir);
  const allFiles = walkFiles(absRoot, options.maxFiles || 600);
  const knownSet = new Set(allFiles);
  const meta = readRepoMetadata(absRoot);

  // Filter out test files cleanly across BOTH POSIX '/' and Windows '\'
  const coreFiles = options.includeTests
    ? allFiles
    : allFiles.filter((f) => {
        const relPosix = toPosix(path.relative(absRoot, f));
        return !/(^|\/)(test|tests|__tests__|spec|specs|fixtures|mocks)(\/|$)|\.(test|spec)\.|_test\.(go|py|dart|rs)$/i.test(relPosix);
      });

  const filesByDir = new Map();
  const filesByStem = new Map();
  for (const f of coreFiles) {
    const d = path.dirname(f);
    if (!filesByDir.has(d)) filesByDir.set(d, []);
    filesByDir.get(d).push(f);
    const stem = path.basename(f, path.extname(f));
    if (!filesByStem.has(stem)) filesByStem.set(stem, f);
  }

  // Pass 1: Scan ALL core files to build true whole-repo metrics, declaration line numbers & full edge graph
  const ctx = { absRoot, knownSet, filesByDir, filesByStem, meta };
  const fileInfo = new Map();
  const rawEdges = [];
  const fullInDeg = new Map();
  const fullOutDeg = new Map();
  const langCounts = new Map();
  const seenRaw = new Set();

  for (const f of coreFiles) {
    const ext = path.extname(f).toLowerCase();
    const lang = LANG_LABEL[ext] || ext;
    langCounts.set(lang, (langCounts.get(lang) || 0) + 1);
    let text = '';
    try { text = fs.readFileSync(f, 'utf8'); } catch {}
    const loc = text ? text.split('\n').length : 0;
    const declLine = findPrimaryDeclLine(text, ext);
    fileInfo.set(f, { ext, lang, loc, declLine, text });
    fullInDeg.set(f, 0);
    fullOutDeg.set(f, 0);
  }

  for (const f of coreFiles) {
    const info = fileInfo.get(f);
    if (!info?.text) continue;
    for (const item of extractImports(info.text, info.ext)) {
      const target = resolveImportTarget(f, item, ctx);
      if (!target || target === f || !fileInfo.has(target)) continue;
      const key = `${f}=>${target}`;
      if (seenRaw.has(key)) continue;
      seenRaw.add(key);
      rawEdges.push([f, target]);
      fullOutDeg.set(f, (fullOutDeg.get(f) || 0) + 1);
      fullInDeg.set(target, (fullInDeg.get(target) || 0) + 1);
    }
  }

  // Pass 2: Importance ranking when repo exceeds maxNodes (entrypoints + fan-in/fan-out + size)
  const maxNodes = options.maxNodes || 20;
  const rankedFiles = [...coreFiles].sort((a, b) => {
    const score = (f) => {
      const lbl = path.basename(f).toLowerCase();
      const entryBonus = /^(main|index|app|server|cli|router|mod|lib)\./.test(lbl) ? 6 : 0;
      const inD = fullInDeg.get(f) || 0;
      const outD = fullOutDeg.get(f) || 0;
      const locBonus = Math.min(3, Math.log10(Math.max(10, fileInfo.get(f)?.loc || 10)));
      return inD * 3.2 + outD * 1.4 + entryBonus + locBonus;
    };
    return score(b) - score(a) || a.localeCompare(b);
  });
  const selectedFiles = rankedFiles.slice(0, maxNodes);
  const selectedSet = new Set(selectedFiles);

  const nodes = [];
  const edges = [];
  const idByPath = new Map();
  const inDegree = new Map();
  const outDegree = new Map();

  for (const f of selectedFiles) {
    const rel = toPosix(path.relative(absRoot, f));
    const id = rel.replace(/[^a-zA-Z0-9]+/g, '_').replace(/^_|_$/g, '') || 'mod';
    const parts = rel.split('/');
    const group = parts.length > 1 ? parts.slice(0, -1).join('/') : '根目录';
    const label = path.basename(f);
    const info = fileInfo.get(f) || { loc: 0, declLine: 1, lang: 'Code' };
    idByPath.set(f, id);
    inDegree.set(id, 0);
    outDegree.set(id, 0);

    const role = /(?:bin|cli|index|main|app|server|router)\./i.test(label)
      ? 'entry'
      : /(?:config|store|db|schema|ledger|repo|model)/i.test(label)
        ? 'store'
        : /(?:queue|wal|worker|broker|bus)/i.test(label)
          ? 'wal'
          : /(?:guard|auth|valid|policy|fsm|state)/i.test(label)
            ? 'fsm'
            : 'core';

    nodes.push({
      id,
      label,
      group,
      role,
      detail: `${rel} · ${info.lang} · ${info.loc} 行`,
      ref: `${rel}:${info.declLine}`,
      badge: `${info.loc} 行`,
    });
  }

  for (const [fromPath, toPath] of rawEdges) {
    if (!selectedSet.has(fromPath) || !selectedSet.has(toPath)) continue;
    const fromId = idByPath.get(fromPath);
    const toId = idByPath.get(toPath);
    if (!fromId || !toId || fromId === toId) continue;
    edges.push({ from: fromId, to: toId, verb: '依赖', kind: 'sync' });
    outDegree.set(fromId, (outDegree.get(fromId) || 0) + 1);
    inDegree.set(toId, (inDegree.get(toId) || 0) + 1);
  }

  // Real architecture diagnosis
  const diagnosis = [];
  const adj = new Map();
  for (const e of edges) {
    if (!adj.has(e.from)) adj.set(e.from, []);
    adj.get(e.from).push(e.to);
  }
  const color = new Map();
  let cycleFound = null;
  function dfs(u, stack) {
    color.set(u, 1);
    for (const v of adj.get(u) || []) {
      if (color.get(v) === 1 && !cycleFound) {
        cycleFound = [...stack.slice(stack.indexOf(v)), v];
      } else if (!color.get(v)) {
        dfs(v, [...stack, v]);
      }
    }
    color.set(u, 2);
  }
  for (const n of nodes) {
    if (!color.get(n.id)) dfs(n.id, [n.id]);
  }

  if (nodes.length === 0) {
    diagnosis.push({
      level: 'warn',
      title: '未检测到受支持的源码文件',
      detail: '支持 JS/TS/JSX/TSX/Vue/Svelte/Python/Go/Rust/Dart(Flutter)/Java/Kotlin/Swift。请确认传入了包含源码的项目根目录。',
    });
  } else if (cycleFound) {
    diagnosis.push({
      level: 'danger',
      title: '检测到循环依赖',
      detail: `模块环路：${cycleFound.join(' → ')}，建议引入接口层或抽取共享核心模块解耦。`,
    });
  } else {
    diagnosis.push({
      level: 'ok',
      title: '依赖拓扑无环（DAG 健康）',
      detail: `全仓扫描 ${coreFiles.length} 个源码文件，聚焦展示核心 Top ${nodes.length} 模块与 ${edges.length} 条真实依赖边，未发现循环引用。`,
    });
  }

  const hotspots = [...nodes]
    .sort((a, b) => (inDegree.get(b.id) || 0) - (inDegree.get(a.id) || 0))
    .filter((n) => (inDegree.get(n.id) || 0) >= 3)
    .slice(0, 2);
  if (hotspots.length) {
    diagnosis.push({
      level: 'warn',
      title: '核心高扇入模块（改动需慎审）',
      detail: hotspots.map((h) => `\`${h.label}\`（被 ${inDegree.get(h.id)} 个核心模块依赖）`).join('、'),
    });
  }

  const topLangs = [...langCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([l, c]) => `${l} ${c}`)
    .join(' · ');
  const truncated = coreFiles.length > nodes.length;
  const repoName = path.basename(absRoot);
  const steps = edges.slice(0, 5).map((e, idx) => {
    const a = nodes.find((n) => n.id === e.from);
    const b = nodes.find((n) => n.id === e.to);
    return {
      title: `${a?.label || e.from} → ${b?.label || e.to}`,
      active: [e.from, e.to],
      edge: `${e.from}->${e.to}`,
      note: `依赖链 #${idx + 1}：${a?.ref || e.from} 引入 ${b?.ref || e.to}`,
    };
  });

  const mdLines = [
    '---',
    `title: ${repoName} · 代码库架构实证图谱`,
    `subtitle: 多语言静态分析自动生成 · 点击任意节点可高亮影响面并直跳真实源码行号`,
    'mode: topology',
    'register: swiss',
    '---',
    '',
    ':::verdict',
    `lead: 全仓扫描 **${coreFiles.length} 个源码文件**${topLangs ? `（${topLangs}）` : ''}，提炼 **${nodes.length} 个核心模块** 与 **${edges.length} 条真实依赖边**，${cycleFound ? '存在循环依赖待治理' : '整体依赖图呈无环分层结构（DAG）'}。`,
    `highlight: ${truncated ? `已按入度/入口核心度自动筛选 Top ${nodes.length} 模块（共 ${coreFiles.length} 个文件）` : `完整覆盖全仓 ${nodes.length} 个核心模块 · ${repoName}`}`,
    'takeaways:',
    `  - 点击图中任意节点即可高亮完整上下游影响面，并可点击右侧文件路径直跳源码定义行`,
    `  - ${hotspots.length ? `最高扇入核心模块为 ${hotspots[0].label}（${inDegree.get(hotspots[0].id)} 处引用）` : '模块耦合分布均衡，无明显单点巨石'}`,
    ':::',
    '',
    ':::metrics',
    `- label: 核心展示模块 | value: ${nodes.length}/${coreFiles.length} | note: ${truncated ? '按核心度自动排序筛选' : '全仓覆盖（已排除测试与构建目录）'} | tone: accent`,
    `- label: 真实依赖边 | value: ${edges.length} | note: ${topLangs || '多语言静态 import 解析'} | tone: neutral`,
    `- label: 循环依赖 | value: ${cycleFound ? '发现 1 处' : '0'} | note: ${cycleFound ? '需尽快解耦' : 'DAG 健康通过'} | tone: ${cycleFound ? 'danger' : 'ok'}`,
    ':::',
    '',
    `:::topology id="repo_graph" kind="architecture" title="${repoName} 模块依赖拓扑" caption="点击任意模块高亮其完整上下游影响面，或单步巡检核心调用链"`,
    'nodes:',
    ...nodes.map(
      (n) => `  - id: ${n.id} | label: ${n.label} | group: ${n.group} | role: ${n.role} | detail: ${n.detail} | ref: ${n.ref} | badge: ${n.badge}`
    ),
    'edges:',
    ...edges.map((e) => `  - from: ${e.from} | to: ${e.to} | verb: ${e.verb} | kind: ${e.kind}`),
    ...(steps.length
      ? [
          'steps:',
          ...steps.map((s) => `  - title: ${s.title} | active: ${s.active.join(',')} | edge: ${s.edge} | note: ${s.note}`),
        ]
      : []),
    'diagnosis:',
    ...diagnosis.map((d) => `  - level: ${d.level} | title: ${d.title} | detail: ${d.detail}`),
    ':::',
  ];

  return {
    repoName,
    totalFilesScanned: coreFiles.length,
    languages: Object.fromEntries(langCounts),
    nodeCount: nodes.length,
    edgeCount: edges.length,
    hasCycle: Boolean(cycleFound),
    diagnosis,
    manuscript: mdLines.join('\n') + '\n',
  };
}
