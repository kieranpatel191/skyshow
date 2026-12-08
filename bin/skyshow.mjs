#!/usr/bin/env node
/**
 * SkyShow Unified CLI (Single Source of Truth across Terminal, Studio, MCP & Skills).
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFile } from 'node:child_process';
import {
  loadConfig,
  saveConfig,
  recordModeUsage,
  addTasteNote,
  registerWork,
  ensureHomeDir,
  MODES,
  REGISTERS,
  THEMES,
} from '../src/core/config.mjs';
import { readLedger, recordLedgerEntry } from '../src/core/ledger.mjs';
import { parseManuscript } from '../src/core/parser.mjs';
import { normalizeIR } from '../src/core/ir.mjs';
import { validateIR } from '../src/core/validator.mjs';
import { compileManuscript } from '../src/core/compiler.mjs';
import { scanCodebase } from '../src/adapters/codebase-scanner.mjs';
import { auditHtmlPage } from '../src/adapters/browser-audit.mjs';
import { exportMarkdownSummary, exportPng, exportPdf, exportDeckFrames, exportEditablePptx } from '../src/adapters/exporter.mjs';
import { startStudioServer } from '../src/studio/server.mjs';
import { startMcpStdioServer } from '../src/mcp/server.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const PKG_VERSION = (() => {
  try {
    return JSON.parse(fs.readFileSync(path.join(ROOT_DIR, 'package.json'), 'utf8')).version || '2.0.1';
  } catch {
    return '2.0.1';
  }
})();

const SHORT_FLAGS = { o: 'out', f: 'format', p: 'port', m: 'mode', r: 'register', t: 'theme', h: 'help', v: 'version' };

function parseArgs(argv) {
  const pos = [];
  const flags = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith('--')) {
      const eq = a.indexOf('=');
      if (eq !== -1) {
        flags[a.slice(2, eq)] = a.slice(eq + 1);
      } else {
        const k = a.slice(2);
        const next = argv[i + 1];
        if (!next || next.startsWith('-')) flags[k] = true;
        else { flags[k] = next; i++; }
      }
    } else if (a.startsWith('-') && a.length === 2 && SHORT_FLAGS[a[1]]) {
      const k = SHORT_FLAGS[a[1]];
      const next = argv[i + 1];
      if (k === 'help' || k === 'version' || !next || next.startsWith('-')) flags[k] = true;
      else { flags[k] = next; i++; }
    } else {
      pos.push(a);
    }
  }
  return { pos, flags };
}

function openUrl(target) {
  const cmd = process.platform === 'darwin' ? 'open' : process.platform === 'win32' ? 'cmd' : 'xdg-open';
  const args = process.platform === 'win32' ? ['/c', 'start', '', target] : [target];
  execFile(cmd, args, () => {});
}

function printHelp() {
  console.log(`SkyShow v${PKG_VERSION} — 极简语义源稿 -> 博物馆级离线交互 HTML

用法:
  skyshow compile <file.skyshow.md> [-o|--out <out.html>] [--mode ...] [--register ...] [--theme ...]
  skyshow build   <file.skyshow.md> [-o|--out <out.html>]   (compile 别名)
  skyshow validate <file.skyshow.md>
  skyshow scan <repoDir> [-o|--out <out.html>]
  skyshow audit <file.html> [--shots <dir>]
  skyshow export <file> --format pptx|pdf|deck-pdf|png|md|deck-frames -o|--out <path>
  skyshow config [show | set <key> <val>] [--json]
  skyshow taste [list | add "<品味原话>" [--scope global|plan|...]]
  skyshow ledger
  skyshow studio [--port 4173] [--no-open]
  skyshow mcp
  skyshow build-examples [--out <dir>]
  skyshow install-skill [--target antigravity|claude|codex|cursor|all]
`);
}

async function main() {
  const { pos, flags } = parseArgs(process.argv.slice(2));
  const cmd = pos[0];

  if (flags.version || cmd === '--version') {
    console.log(`skyshow v${PKG_VERSION}`);
    return;
  }

  if (!cmd || cmd === 'help' || flags.help) {
    printHelp();
    return;
  }

  if (cmd === 'mcp') {
    if (flags.data_dir || flags['data-dir']) {
      process.env.SKYSHOW_HOME = path.resolve(flags.data_dir || flags['data-dir']);
    }
    if (flags.rules_path || flags['rules-path']) {
      process.env.SKYSHOW_PLUGIN_RULES_PATH = path.resolve(flags.rules_path || flags['rules-path']);
    }
    startMcpStdioServer({ seedExamples: Boolean(flags['seed-examples'] || flags.seed_examples) });
    return;
  }

  if (cmd === 'config') {
    const sub = pos[1] || 'show';
    if (sub === 'show') {
      const cfg = loadConfig();
      console.log(JSON.stringify(cfg, null, 2));
      return;
    }
    if (sub === 'set') {
      const key = pos[2];
      const rawVal = pos[3];
      if (!key || rawVal === undefined) {
        console.error('用法: skyshow config set <preferredMode|defaultRegister|defaultTheme|respondMode> <value>');
        process.exit(1);
      }
      const val = rawVal === 'true' ? true : rawVal === 'false' ? false : rawVal;
      const updated = saveConfig({ [key]: val });
      console.log(JSON.stringify({ ok: true, config: updated }, null, 2));
      return;
    }
    console.error(`未知 config 子命令: ${sub}`);
    process.exit(1);
  }

  if (cmd === 'taste') {
    const sub = pos[1] || 'list';
    if (sub === 'add') {
      const text = pos.slice(2).join(' ');
      if (!text) { console.error('用法: skyshow taste add "<品味原话>" [--scope global|plan|...]'); process.exit(1); }
      const updated = addTasteNote(text, flags.scope || 'global');
      console.log(JSON.stringify({ ok: true, tasteNotes: updated.tasteNotes }, null, 2));
      return;
    }
    console.log(JSON.stringify({ ok: true, tasteNotes: loadConfig().tasteNotes || [] }, null, 2));
    return;
  }

  if (cmd === 'ledger') {
    console.log(JSON.stringify({ ok: true, ledger: readLedger(20) }, null, 2));
    return;
  }

  if (cmd === 'validate') {
    const file = pos[1];
    if (!file) { console.error('请提供 .skyshow.md 文件路径'); process.exit(1); }
    const src = fs.readFileSync(path.resolve(file), 'utf8');
    const ir = normalizeIR(parseManuscript(src));
    const v = validateIR(ir);
    console.log(JSON.stringify(v, null, 2));
    if (!v.ok) process.exit(1);
    return;
  }

  if (cmd === 'compile' || cmd === 'build') {
    const file = pos[1];
    if (!file) { console.error('请提供 .skyshow.md 文件路径'); process.exit(1); }
    const absFile = path.resolve(file);
    let src = fs.readFileSync(absFile, 'utf8');
    const cfg = loadConfig();
    const overrideCfg = {
      ...cfg,
      ...(flags.mode && MODES.includes(flags.mode) ? { preferredMode: flags.mode } : {}),
      ...(flags.register && REGISTERS.includes(flags.register) ? { defaultRegister: flags.register } : {}),
      ...(flags.theme && THEMES.includes(flags.theme) ? { defaultTheme: flags.theme } : {}),
    };
    const res = compileManuscript(src, {
      config: overrideCfg,
      baseDir: path.dirname(absFile),
      bridgeUrl: flags.bridge || '',
    });
    if (!res.ok) {
      console.error('编译校验失败:', JSON.stringify(res.validation.errors, null, 2));
      process.exit(1);
    }
    const home = ensureHomeDir();
    const outPath = flags.out
      ? path.resolve(flags.out)
      : path.join(home, 'works', `${res.ir.id}.html`);
    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    fs.writeFileSync(outPath, res.html, 'utf8');
    recordModeUsage(res.ir.style.mode);
    recordLedgerEntry({
      id: res.ir.id,
      title: res.ir.meta.title,
      mode: res.ir.style.mode,
      register: res.ir.style.register,
      theme: res.ir.style.theme,
      blockTypes: res.ir.blocks.map((b) => b.type),
    });
    registerWork({
      id: res.ir.id,
      title: res.ir.meta.title,
      subtitle: res.ir.meta.subtitle,
      mode: res.ir.style.mode,
      register: res.ir.style.register,
      theme: res.ir.style.theme,
      htmlPath: outPath,
      srcPath: absFile,
      compileMs: res.compileMs,
    });
    console.log(JSON.stringify({ ok: true, id: res.ir.id, outPath, compileMs: res.compileMs, warnings: res.validation.warnings }, null, 2));
    return;
  }

  if (cmd === 'scan') {
    const repoDir = pos[1] || '.';
    const scanned = scanCodebase(repoDir);
    if (flags.manuscript) {
      console.log(scanned.manuscript);
      return;
    }
    const res = compileManuscript(scanned.manuscript);
    const outPath = flags.out
      ? path.resolve(flags.out)
      : path.join(ensureHomeDir(), 'works', `${res.ir.id}.html`);
    const srcPath = path.join(ensureHomeDir(), 'works', `${res.ir.id}.skyshow.md`);
    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    fs.writeFileSync(outPath, res.html, 'utf8');
    fs.writeFileSync(srcPath, scanned.manuscript, 'utf8');
    recordLedgerEntry({
      id: res.ir.id,
      title: res.ir.meta.title,
      mode: res.ir.style.mode,
      register: res.ir.style.register,
      theme: res.ir.style.theme,
    });
    registerWork({
      id: res.ir.id,
      title: res.ir.meta.title,
      subtitle: res.ir.meta.subtitle,
      mode: res.ir.style.mode,
      register: res.ir.style.register,
      theme: res.ir.style.theme,
      htmlPath: outPath,
      srcPath,
      compileMs: res.compileMs,
    });
    console.log(JSON.stringify({ ok: true, nodeCount: scanned.nodeCount, edgeCount: scanned.edgeCount, hasCycle: scanned.hasCycle, outPath }, null, 2));
    return;
  }

  if (cmd === 'audit') {
    const target = pos[1];
    if (!target) { console.error('请提供 HTML 路径或 URL'); process.exit(1); }
    const report = await auditHtmlPage(target, {
      screenshotDir: flags.shots ? path.resolve(flags.shots) : null,
      name: path.basename(target, '.html'),
      captureMobile: Boolean(flags.shots),
    });
    console.log(JSON.stringify(report, null, 2));
    if (report.available && !report.ok) process.exit(1);
    return;
  }

  if (cmd === 'export') {
    const file = pos[1];
    const fmt = flags.format || 'md';
    const out = flags.out;
    if (!file || !out) { console.error('用法: skyshow export <file> --format png|md|deck-frames --out <path>'); process.exit(1); }
    if (fmt === 'md') {
      const ir = normalizeIR(parseManuscript(fs.readFileSync(path.resolve(file), 'utf8')));
      const md = exportMarkdownSummary(ir);
      fs.mkdirSync(path.dirname(path.resolve(out)), { recursive: true });
      fs.writeFileSync(path.resolve(out), md, 'utf8');
      console.log(JSON.stringify({ ok: true, format: 'md', outputPath: path.resolve(out) }));
    } else if (fmt === 'pptx') {
      const ir = normalizeIR(parseManuscript(fs.readFileSync(path.resolve(file), 'utf8')));
      const r = exportEditablePptx(ir, out);
      console.log(JSON.stringify(r, null, 2));
    } else if (fmt === 'png') {
      const r = await exportPng(file, out, { fullPage: Boolean(flags.full) });
      console.log(JSON.stringify(r, null, 2));
    } else if (fmt === 'pdf' || fmt === 'deck-pdf') {
      const r = await exportPdf(file, out, { mode: fmt === 'deck-pdf' ? 'deck' : 'read' });
      console.log(JSON.stringify(r, null, 2));
    } else if (fmt === 'deck-frames') {
      const r = await exportDeckFrames(file, path.resolve(out));
      console.log(JSON.stringify(r, null, 2));
    } else {
      console.error(`不支持的导出格式: ${fmt}`);
      process.exit(1);
    }
    return;
  }

  if (cmd === 'build-examples') {
    const examplesDir = path.join(ROOT_DIR, 'examples');
    const outDir = flags.out ? path.resolve(flags.out) : path.join(ROOT_DIR, 'dist', 'examples');
    fs.mkdirSync(outDir, { recursive: true });
    const files = fs.readdirSync(examplesDir).filter((f) => f.endsWith('.skyshow.md')).sort();
    const built = [];
    for (const f of files) {
      const full = path.join(examplesDir, f);
      const src = fs.readFileSync(full, 'utf8');
      const id = f.replace(/\.skyshow\.md$/, '');
      const res = compileManuscript(src, { workId: id });
      if (!res.ok) {
        console.error(`示例 ${f} 校验失败:`, res.validation.errors);
        process.exit(1);
      }
      const htmlPath = path.join(outDir, `${id}.html`);
      fs.writeFileSync(htmlPath, res.html, 'utf8');
      registerWork({
        id,
        title: res.ir.meta.title,
        subtitle: res.ir.meta.subtitle,
        mode: res.ir.style.mode,
        register: res.ir.style.register,
        theme: res.ir.style.theme,
        htmlPath,
        srcPath: full,
        compileMs: res.compileMs,
      });
      built.push({ id, title: res.ir.meta.title, mode: res.ir.style.mode, register: res.ir.style.register, compileMs: res.compileMs, htmlPath });
    }
    console.log(JSON.stringify({ ok: true, count: built.length, built }, null, 2));
    return;
  }

  if (cmd === 'studio') {
    const port = Number(flags.port || 4173);
    const extraDirs = [path.join(ROOT_DIR, 'dist', 'examples')];
    const sourceDirs = [path.join(ROOT_DIR, 'examples')];
    const info = await startStudioServer({ port, staticDirs: extraDirs, sourceDirs });
    console.log(`SkyShow Studio 运行中: ${info.url}`);
    if (!flags['no-open']) openUrl(info.url);
    return;
  }

  if (cmd === 'install-skill') {
    const target = flags.target || 'antigravity';
    const home = os.homedir();
    const map = {
      antigravity: path.join(home, '.gemini', 'config', 'skills', 'skyshow'),
      claude: path.join(home, '.claude', 'skills', 'skyshow'),
      codex: path.join(home, '.codex', 'skills', 'skyshow'),
      cursor: path.join(home, '.cursor', 'skills', 'skyshow'),
    };
    const targets = target === 'all' ? Object.keys(map) : [target];
    const installed = [];
    for (const t of targets) {
      if (!map[t]) continue;
      fs.cpSync(path.join(ROOT_DIR, 'skill'), map[t], { recursive: true });
      installed.push({ target: t, path: map[t] });
    }
    console.log(JSON.stringify({ ok: true, installed }, null, 2));
    return;
  }

  console.error(`未知命令: ${cmd}`);
  printHelp();
  process.exit(1);
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
