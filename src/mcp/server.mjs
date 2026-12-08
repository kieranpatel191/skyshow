/**
 * SkyShow Zero-Runtime-Dependency Stdio MCP & MCP-App Server (JSON-RPC 2.0, SEP-1865).
 * Supports Antigravity native side pane (aux_pane), global full-page studio (global),
 * inline chat visuals (inline), app-only state/load/export tools, plus cross-agent stdio MCP.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  loadConfig,
  saveConfig,
  recordModeUsage,
  addTasteNote,
  removeTasteNote,
  listWorks,
  registerWork,
  deleteWork,
  listFeedback,
  appendFeedback,
  saveWorkDraftState,
  loadWorkDraftState,
  ensureHomeDir,
  MODE_META,
  REGISTER_META,
  REGISTERS,
} from '../core/config.mjs';
import { readLedger, recordLedgerEntry } from '../core/ledger.mjs';
import { parseManuscript } from '../core/parser.mjs';
import { extractManuscriptBlocks, applyManuscriptPatch } from '../core/patcher.mjs';
import { normalizeIR } from '../core/ir.mjs';
import { validateIR } from '../core/validator.mjs';
import { compileManuscript, compileStageFragment } from '../core/compiler.mjs';
import { scanCodebase } from '../adapters/codebase-scanner.mjs';
import { exportMarkdownSummary, exportEditablePptx, exportPdf, exportPng } from '../adapters/exporter.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..', '..');

export const APP_URI = 'ui://skyshow/studio.html';
export const APP_MIME = 'text/html;profile=mcp-app';

const UNIFIED_PANE_META = {
  ui: { resourceUri: APP_URI },
  'com.google.antigravity/ui': {
    entrypoints: [
      { type: 'aux_pane', title: 'SkyShow' },
      { type: 'global', title: 'SkyShow' },
    ],
  },
};

const INLINE_UI_META = {
  ui: { resourceUri: APP_URI },
};

const APP_ONLY_META = {
  ui: { visibility: ['app'] },
};

const CONCRETE_REGS = REGISTERS.filter((r) => r !== 'auto');

export const TOOLS = [
  {
    name: 'skyshow_get_preferences',
    description:
      'Read user preferred workflow mode, triggerPolicy (proactive vs explicit), enabled capabilities, default aesthetic register/theme, taste notes, and recent visual ledger. Call before authoring a new SkyShow visualization.',
    inputSchema: { type: 'object', properties: {} },
  },
  {
    name: 'skyshow_set_preferences',
    description:
      'Update user preferred workflow mode, triggerPolicy (proactive | explicit — live-syncs plugin routing rules), aesthetic register, theme, or respond mode.',
    inputSchema: {
      type: 'object',
      properties: {
        preferredMode: { type: 'string', enum: ['smart', 'explainer', 'topology', 'plan', 'sandbox', 'deck'] },
        defaultRegister: { type: 'string', enum: ['auto', ...CONCRETE_REGS] },
        defaultTheme: { type: 'string', enum: ['light', 'dark', 'system'] },
        respondMode: { type: 'string', enum: ['bridge_first', 'copy_only'] },
        triggerPolicy: { type: 'string', enum: ['proactive', 'explicit'] },
        autoLearnPriority: { type: 'boolean' },
      },
    },
  },
  {
    name: 'skyshow_validate',
    description:
      'Pre-flight validate a compact .skyshow.md manuscript (topology integrity, safe sandbox formulas, unique ask IDs, anti-slop rules) before compiling.',
    inputSchema: {
      type: 'object',
      required: ['manuscript'],
      properties: { manuscript: { type: 'string' } },
    },
  },
  {
    name: 'skyshow_compile',
    title: 'SkyShow',
    description:
      'Unified SkyShow side-pane & global workbench tool: compile a compact .skyshow.md semantic manuscript (~1/8 tokens), scan a repoPath, or open a specific workId/tab (canvas|settings|inbox) in the single SkyShow side pane. Calling with {} opens the latest work.',
    inputSchema: {
      type: 'object',
      properties: {
        manuscript: { type: 'string', description: 'Compact .skyshow.md semantic manuscript. Optional when opening existing work, tab, or scanning repoPath.' },
        repoPath: { type: 'string', description: 'Optional local codebase path to scan and visualize directly in the SkyShow side pane.' },
        workId: { type: 'string' },
        tab: { type: 'string', enum: ['canvas', 'settings', 'inbox'] },
        outputPath: { type: 'string' },
        bridgeUrl: { type: 'string' },
        workspaceRoot: { type: 'string' },
      },
    },
    _meta: UNIFIED_PANE_META,
  },
  {
    name: 'skyshow_render_inline',
    title: 'SkyShow Inline Visual',
    description:
      'Compile a lightweight, compact .skyshow.md visual (single chart, mini topology, or quick decision card) and render it inline inside the conversation.',
    inputSchema: {
      type: 'object',
      required: ['manuscript'],
      properties: {
        manuscript: { type: 'string' },
        workId: { type: 'string' },
        workspaceRoot: { type: 'string' },
      },
    },
    _meta: INLINE_UI_META,
  },
  {
    name: 'skyshow_open_studio',
    title: 'SkyShow Studio Data',
    description:
      'Return current SkyShow Studio state/work metadata (for side-pane visual display, prefer skyshow_compile with optional workId/tab).',
    inputSchema: {
      type: 'object',
      properties: {
        workId: { type: 'string' },
        tab: { type: 'string', enum: ['canvas', 'settings', 'inbox'] },
      },
    },
  },
  {
    name: 'skyshow_scan_repo',
    title: 'SkyShow Repo Scanner',
    description:
      'Scan a local code repository to produce an evidence-grounded architecture topology & diagnosis manuscript (to display directly in the side pane, pass repoPath to skyshow_compile or compile here).',
    inputSchema: {
      type: 'object',
      required: ['repoPath'],
      properties: {
        repoPath: { type: 'string' },
        compile: { type: 'boolean', description: 'Default true.' },
        outputPath: { type: 'string' },
      },
    },
  },
  {
    name: 'skyshow_get_manuscript',
    description:
      'Read the current .skyshow.md source and block ID index of an existing work before calling skyshow_patch for token-efficient incremental edits.',
    inputSchema: {
      type: 'object',
      required: ['workId'],
      properties: { workId: { type: 'string' } },
    },
  },
  {
    name: 'skyshow_patch',
    title: 'SkyShow Patch',
    description:
      'Incrementally patch an existing SkyShow work (set_frontmatter, replace_block, insert_after, insert_before, append_block, delete_block, replace_text) without rewriting the full manuscript or losing user decisions/comments/schema edits.',
    inputSchema: {
      type: 'object',
      required: ['workId', 'operations'],
      properties: {
        workId: { type: 'string' },
        operations: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              op: { type: 'string', enum: ['set_frontmatter', 'replace_block', 'insert_after', 'insert_before', 'append_block', 'delete_block', 'replace_text'] },
              blockId: { type: 'string' },
              content: { type: 'string' },
              key: { type: 'string' },
              value: { type: 'string' },
              fields: { type: 'object' },
              target: { type: 'string' },
              replacement: { type: 'string' },
              replaceAll: { type: 'boolean' },
            },
          },
        },
        workspaceRoot: { type: 'string' },
      },
    },
    _meta: INLINE_UI_META,
  },
  {
    name: 'skyshow_read_feedback',
    description:
      'Read structured user decisions, Schema edits, inline comments, and sandbox snapshots submitted from SkyShow pages.',
    inputSchema: {
      type: 'object',
      properties: { workId: { type: 'string' } },
    },
  },
  {
    name: 'skyshow_list_works',
    description: 'List compiled SkyShow works registered in local Studio library.',
    inputSchema: { type: 'object', properties: {} },
  },
  {
    name: 'skyshow_add_taste_note',
    description:
      'Record a verbatim user aesthetic preference note scoped to global or a specific mode so future SkyShow pages honor user taste automatically.',
    inputSchema: {
      type: 'object',
      required: ['text'],
      properties: {
        text: { type: 'string' },
        scope: { type: 'string', enum: ['global', 'explainer', 'topology', 'plan', 'sandbox', 'deck'] },
      },
    },
  },
  // === App-Only Private Tools (visibility: ["app"] — invisible to model, ZERO token cost!) ===
  {
    name: 'skyshow_app_load_work',
    description: 'App-only: load or recompile mountable stage fragment + saved draft state for a workId.',
    inputSchema: {
      type: 'object',
      properties: {
        workId: { type: 'string' },
        layout: { type: 'string' },
        register: { type: 'string' },
        theme: { type: 'string' },
        persist: { type: 'boolean' },
      },
    },
    _meta: APP_ONLY_META,
  },
  {
    name: 'skyshow_app_list_works',
    description: 'App-only: list all works, current config, and feedback inbox.',
    inputSchema: { type: 'object', properties: {} },
    _meta: APP_ONLY_META,
  },
  {
    name: 'skyshow_app_save_config',
    description: 'App-only: save user preferences (including triggerPolicy live rule sync) or taste notes.',
    inputSchema: {
      type: 'object',
      properties: {
        preferredMode: { type: 'string' },
        defaultRegister: { type: 'string' },
        defaultTheme: { type: 'string' },
        respondMode: { type: 'string' },
        triggerPolicy: { type: 'string' },
        addTasteNote: { type: 'string' },
        removeTasteNoteId: { type: 'string' },
      },
    },
    _meta: APP_ONLY_META,
  },
  {
    name: 'skyshow_app_save_state',
    description: 'App-only: eagerly persist in-progress decisions, comments, schema edits, and optional submitted feedback.',
    inputSchema: {
      type: 'object',
      properties: {
        workId: { type: 'string' },
        title: { type: 'string' },
        decisions: { type: 'object' },
        notes: { type: 'object' },
        comments: { type: 'array' },
        schemaEdits: { type: 'object' },
        markdown: { type: 'string' },
        submit: { type: 'boolean' },
      },
    },
    _meta: APP_ONLY_META,
  },
  {
    name: 'skyshow_app_export',
    description: 'App-only: export a work to offline HTML, editable PPTX, vector PDF, 2x PNG, or Markdown.',
    inputSchema: {
      type: 'object',
      required: ['workId', 'format'],
      properties: {
        workId: { type: 'string' },
        format: { type: 'string', enum: ['html', 'pptx', 'pdf', 'deck-pdf', 'png', 'md'] },
      },
    },
    _meta: APP_ONLY_META,
  },
  {
    name: 'skyshow_app_delete_work',
    description: 'App-only: remove a work from the local library.',
    inputSchema: {
      type: 'object',
      required: ['workId'],
      properties: { workId: { type: 'string' } },
    },
    _meta: APP_ONLY_META,
  },
  {
    name: 'skyshow_app_scan_repo',
    description: 'App-only: scan a local codebase directory and compile directly into the canvas.',
    inputSchema: {
      type: 'object',
      required: ['repoPath'],
      properties: { repoPath: { type: 'string' } },
    },
    _meta: APP_ONLY_META,
  },
  {
    name: 'skyshow_app_save_source',
    description: 'App-only: validate, compile, and save edited .skyshow.md source for a work.',
    inputSchema: {
      type: 'object',
      required: ['workId', 'manuscript'],
      properties: {
        workId: { type: 'string' },
        manuscript: { type: 'string' },
      },
    },
    _meta: APP_ONLY_META,
  },
];

export function seedFlagshipExamplesIfEmpty() {
  if (listWorks().length > 0) return;
  const examplesDir = path.join(ROOT_DIR, 'examples');
  if (!fs.existsSync(examplesDir)) return;
  const home = ensureHomeDir();
  const files = fs.readdirSync(examplesDir).filter((f) => f.endsWith('.skyshow.md')).sort();
  for (const f of files) {
    const id = f.replace(/\.skyshow\.md$/, '');
    const srcFull = path.join(examplesDir, f);
    const src = fs.readFileSync(srcFull, 'utf8');
    const res = compileManuscript(src, { workId: id, baseDir: examplesDir, disableLedger: true });
    if (!res.ok) continue;
    const htmlPath = path.join(home, 'works', `${id}.html`);
    const srcPath = path.join(home, 'works', `${id}.skyshow.md`);
    fs.writeFileSync(htmlPath, res.html, 'utf8');
    fs.writeFileSync(srcPath, src, 'utf8');
    registerWork({
      id,
      title: res.ir.meta.title,
      subtitle: res.ir.meta.subtitle,
      mode: res.ir.style.mode,
      layout: res.ir.style.layout,
      register: res.ir.style.register,
      theme: res.ir.style.theme,
      htmlPath,
      srcPath,
      compileMs: res.compileMs,
    });
  }
}

function findWorkPaths(workId) {
  const safeId = String(workId || '').replace(/[^a-zA-Z0-9_-]/g, '');
  const works = listWorks();
  const work = safeId ? works.find((w) => w.id === safeId) : works[0];
  if (!work) return { work: null, htmlPath: null, srcPath: null };
  const home = ensureHomeDir();
  const srcCandidates = [
    work.srcPath,
    path.join(home, 'works', `${work.id}.skyshow.md`),
    path.join(ROOT_DIR, 'examples', `${work.id}.skyshow.md`),
  ].filter(Boolean);
  const htmlCandidates = [
    work.htmlPath,
    path.join(home, 'works', `${work.id}.html`),
    path.join(ROOT_DIR, 'dist', 'examples', `${work.id}.html`),
  ].filter(Boolean);
  return {
    work,
    srcPath: srcCandidates.find((p) => fs.existsSync(p)) || null,
    htmlPath: htmlCandidates.find((p) => fs.existsSync(p)) || null,
  };
}

function compileAndRegister(args, surface = 'pane') {
  const manuscript = String(args.manuscript || '');
  const res = compileManuscript(manuscript, {
    workId: args.workId,
    bridgeUrl: args.bridgeUrl || '',
    baseDir: args.workspaceRoot ? path.resolve(args.workspaceRoot) : process.cwd(),
  });
  if (!res.ok) {
    return { ok: false, validation: res.validation };
  }
  const home = ensureHomeDir();
  const htmlPath = args.outputPath
    ? path.resolve(args.outputPath)
    : path.join(home, 'works', `${res.ir.id}.html`);
  const srcPath = path.join(home, 'works', `${res.ir.id}.skyshow.md`);
  fs.mkdirSync(path.dirname(htmlPath), { recursive: true });
  fs.writeFileSync(htmlPath, res.html, 'utf8');
  fs.writeFileSync(srcPath, manuscript, 'utf8');
  recordModeUsage(res.ir.style.mode);
  recordLedgerEntry({
    id: res.ir.id,
    title: res.ir.meta.title,
    mode: res.ir.style.mode,
    layout: res.ir.style.layout,
    register: res.ir.style.register,
    theme: res.ir.style.theme,
    blockTypes: res.ir.blocks.map((b) => b.type),
  });
  const work = registerWork({
    id: res.ir.id,
    title: res.ir.meta.title,
    subtitle: res.ir.meta.subtitle,
    mode: res.ir.style.mode,
    layout: res.ir.style.layout,
    register: res.ir.style.register,
    theme: res.ir.style.theme,
    workspaceRoot: args.workspaceRoot || '',
    htmlPath,
    srcPath,
    compileMs: res.compileMs,
  });
  return {
    ok: true,
    view: 'work',
    surface,
    workId: work.id,
    work,
    htmlPath,
    workspaceRoot: args.workspaceRoot || '',
    compileMs: res.compileMs,
    validation: res.validation,
  };
}

export async function handleToolCall(name, args = {}) {
  if (name === 'skyshow_get_preferences') {
    return {
      config: loadConfig(),
      recentLedger: readLedger(8),
      modes: MODE_META,
      registers: REGISTER_META,
    };
  }
  if (name === 'skyshow_add_taste_note') {
    return { ok: true, config: addTasteNote(args.text, args.scope || 'global') };
  }
  if (name === 'skyshow_set_preferences') {
    return { ok: true, config: saveConfig(args) };
  }
  if (name === 'skyshow_validate') {
    const parsed = parseManuscript(args.manuscript || '');
    const ir = normalizeIR(parsed);
    const validation = validateIR(ir);
    return { ok: validation.ok, validation, resolvedStyle: ir.style };
  }
  if (name === 'skyshow_compile') {
    // Unified side-pane driver: supports repoPath scan, manuscript compile, or opening existing workId/tab!
    if (args.repoPath && (!args.manuscript || !String(args.manuscript).trim())) {
      const absRepo = path.resolve(args.repoPath);
      const scanned = scanCodebase(absRepo);
      const compiled = compileAndRegister(
        {
          manuscript: scanned.manuscript,
          workId: args.workId,
          outputPath: args.outputPath,
          workspaceRoot: absRepo,
        },
        'pane'
      );
      return { ...compiled, nodeCount: scanned.nodeCount, edgeCount: scanned.edgeCount, hasCycle: scanned.hasCycle };
    }
    if (!args.manuscript || !String(args.manuscript).trim()) {
      const works = listWorks();
      const target = (args.workId && works.find((w) => w.id === args.workId)) || works[0] || null;
      return {
        ok: true,
        view: args.tab || (target ? 'work' : 'studio'),
        surface: 'pane',
        workId: target?.id || '',
        title: target?.title || 'SkyShow',
        worksCount: works.length,
      };
    }
    return compileAndRegister(args, 'pane');
  }
  if (name === 'skyshow_render_inline') {
    return compileAndRegister(args, 'inline');
  }
  if (name === 'skyshow_open_studio') {
    const works = listWorks();
    const target = (args.workId && works.find((w) => w.id === args.workId)) || works[0] || null;
    return {
      ok: true,
      view: args.tab || (target ? 'work' : 'studio'),
      surface: 'pane',
      workId: target?.id || '',
      worksCount: works.length,
      triggerPolicy: loadConfig().triggerPolicy,
    };
  }
  if (name === 'skyshow_scan_repo') {
    const absRepo = path.resolve(args.repoPath || '.');
    const scanned = scanCodebase(absRepo);
    const shouldCompile = args.compile !== false;
    if (shouldCompile) {
      const compiled = compileAndRegister(
        {
          manuscript: scanned.manuscript,
          outputPath: args.outputPath,
          workspaceRoot: absRepo,
        },
        'pane'
      );
      return { ...scanned, compiled, view: 'work', workId: compiled.workId, workspaceRoot: absRepo };
    }
    return scanned;
  }
  if (name === 'skyshow_get_manuscript') {
    const { work, srcPath } = findWorkPaths(args.workId);
    if (!work || !srcPath) {
      return { ok: false, error: `未找到作品 "${args.workId}" 的源稿`, availableWorkIds: listWorks().map((w) => w.id) };
    }
    const manuscript = fs.readFileSync(srcPath, 'utf8');
    const { blocks } = extractManuscriptBlocks(manuscript);
    return {
      ok: true,
      workId: work.id,
      title: work.title,
      blocks: blocks.map((b) => ({ id: b.id, type: b.type, startLine: b.start + 1, endLine: b.end + 1 })),
      manuscript,
    };
  }
  if (name === 'skyshow_patch') {
    const { work, srcPath } = findWorkPaths(args.workId);
    if (!work || !srcPath) {
      return { ok: false, error: `未找到要增量更新的作品 "${args.workId}"`, availableWorkIds: listWorks().map((w) => w.id) };
    }
    const prevSource = fs.readFileSync(srcPath, 'utf8');
    const patched = applyManuscriptPatch(prevSource, args.operations || []);
    if (!patched.ok) {
      return { ok: false, errors: patched.errors, appliedCount: patched.appliedCount };
    }
    const compiled = compileAndRegister(
      {
        manuscript: patched.manuscript,
        workId: work.id,
        workspaceRoot: args.workspaceRoot || work.workspaceRoot || '',
      },
      'pane'
    );
    return {
      ...compiled,
      patched: true,
      appliedCount: patched.appliedCount,
      preservedDraft: Boolean(loadWorkDraftState(work.id)),
    };
  }
  if (name === 'skyshow_read_feedback') {
    return { ok: true, feedback: listFeedback(args.workId || null) };
  }
  if (name === 'skyshow_list_works') {
    return { ok: true, works: listWorks() };
  }

  // === App-Only Private Tools ===
  if (name === 'skyshow_app_list_works') {
    return {
      ok: true,
      works: listWorks(),
      config: loadConfig(),
      feedback: listFeedback(null),
    };
  }
  if (name === 'skyshow_app_load_work') {
    const { work, srcPath } = findWorkPaths(args.workId);
    if (!work || !srcPath) {
      return { ok: false, error: '未找到对应作品源稿', works: listWorks(), config: loadConfig() };
    }
    const rawSrc = fs.readFileSync(srcPath, 'utf8');
    const parsed = parseManuscript(rawSrc);
    const patched = {
      frontmatter: {
        ...(parsed.frontmatter || {}),
        ...(args.layout ? { layout: args.layout } : {}),
        ...(args.register ? { register: args.register } : {}),
        ...(args.theme ? { theme: args.theme } : {}),
      },
      blocks: parsed.blocks,
    };
    const frag = compileStageFragment(patched, {
      workId: work.id,
      baseDir: path.dirname(srcPath),
      disableLedger: true,
    });
    if (!frag.ok) {
      return { ok: false, error: frag.validation?.errors?.[0]?.message || '作品渲染失败' };
    }
    if (args.persist && (args.layout || args.register || args.theme)) {
      const full = compileManuscript(patched, {
        workId: work.id,
        baseDir: path.dirname(srcPath),
        disableLedger: true,
      });
      if (full.ok && work.htmlPath) {
        fs.writeFileSync(work.htmlPath, full.html, 'utf8');
      }
      registerWork({
        ...work,
        layout: frag.meta.layout,
        register: frag.meta.register,
        theme: frag.meta.theme,
      });
    }
    return {
      ok: true,
      mainHtml: frag.mainHtml,
      meta: { ...frag.meta, workspaceRoot: work.workspaceRoot || '' },
      hasBento: frag.hasBento,
      rawSource: rawSrc,
      work,
      works: listWorks(),
      config: loadConfig(),
      savedDraft: loadWorkDraftState(work.id),
    };
  }
  if (name === 'skyshow_app_save_config') {
    let cfg = loadConfig();
    if (args.addTasteNote) {
      cfg = addTasteNote(args.addTasteNote, 'global');
    } else if (args.removeTasteNoteId) {
      cfg = removeTasteNote(args.removeTasteNoteId);
    } else {
      const { addTasteNote: _a, removeTasteNoteId: _r, ...patch } = args;
      cfg = saveConfig(patch);
    }
    return { ok: true, config: cfg };
  }
  if (name === 'skyshow_app_save_state') {
    const saved = saveWorkDraftState(args.workId, args);
    if (args.submit) {
      appendFeedback({
        workId: args.workId,
        title: args.title || args.workId,
        decisions: args.decisions,
        comments: args.comments,
        schemaEdits: args.schemaEdits,
        markdown: args.markdown || '',
      });
    }
    return { ok: true, saved };
  }
  if (name === 'skyshow_app_export') {
    const { work, htmlPath, srcPath } = findWorkPaths(args.workId);
    if (!work) return { ok: false, error: '未找到要导出的作品' };
    // Prefer user-visible ~/Downloads/SkyShow when available; fall back to ~/.skyshow/exports (or SKYSHOW_HOME/exports in tests)
    const downloadsDir = path.join(os.homedir(), 'Downloads');
    const exportDir =
      !process.env.SKYSHOW_HOME && fs.existsSync(downloadsDir)
        ? path.join(downloadsDir, 'SkyShow')
        : path.join(ensureHomeDir(), 'exports');
    fs.mkdirSync(exportDir, { recursive: true });
    const fmt = args.format || 'html';

    if (fmt === 'html') {
      if (!htmlPath) return { ok: false, error: 'HTML 文件不存在' };
      const filename = `${work.id}.html`;
      const outPath = path.join(exportDir, filename);
      fs.copyFileSync(htmlPath, outPath);
      return { ok: true, format: 'html', filename, outputPath: outPath };
    }
    if (fmt === 'md') {
      if (!srcPath) return { ok: false, error: '缺少源稿' };
      const ir = normalizeIR(parseManuscript(fs.readFileSync(srcPath, 'utf8')));
      const filename = `${work.id}.md`;
      const outPath = path.join(exportDir, filename);
      fs.writeFileSync(outPath, exportMarkdownSummary(ir), 'utf8');
      return { ok: true, format: 'md', filename, outputPath: outPath };
    }
    if (fmt === 'pptx') {
      if (!srcPath) return { ok: false, error: '缺少源稿' };
      const ir = normalizeIR(parseManuscript(fs.readFileSync(srcPath, 'utf8')));
      const filename = `${work.id}.pptx`;
      const outPath = path.join(exportDir, filename);
      exportEditablePptx(ir, outPath);
      return { ok: true, format: 'pptx', filename, outputPath: outPath };
    }
    if (fmt === 'png') {
      if (!htmlPath) return { ok: false, error: 'HTML 文件不存在' };
      const filename = `${work.id}.png`;
      const outPath = path.join(exportDir, filename);
      const r = await exportPng(htmlPath, outPath, { fullPage: true });
      if (!r.available) return { ok: false, error: r.reason };
      return { ok: true, format: 'png', filename, outputPath: outPath };
    }
    if (fmt === 'pdf' || fmt === 'deck-pdf') {
      if (!htmlPath) return { ok: false, error: 'HTML 文件不存在' };
      const filename = `${work.id}${fmt === 'deck-pdf' ? '-deck' : ''}.pdf`;
      const outPath = path.join(exportDir, filename);
      const r = await exportPdf(htmlPath, outPath, { mode: fmt === 'deck-pdf' ? 'deck' : 'read' });
      if (!r.available) return { ok: false, error: r.reason };
      return { ok: true, format: fmt, filename, outputPath: outPath };
    }
    return { ok: false, error: `不支持的导出格式: ${fmt}` };
  }
  if (name === 'skyshow_app_delete_work') {
    const res = deleteWork(args.workId);
    return { ok: res.ok, works: res.works };
  }
  if (name === 'skyshow_app_scan_repo') {
    const absRepo = path.resolve(String(args.repoPath || '.'));
    if (!fs.existsSync(absRepo)) return { ok: false, error: `路径不存在：${absRepo}` };
    const scanned = scanCodebase(absRepo);
    const compiled = compileAndRegister({ manuscript: scanned.manuscript, workspaceRoot: absRepo }, 'pane');
    if (!compiled.ok) return compiled;
    return handleToolCall('skyshow_app_load_work', { workId: compiled.workId });
  }
  if (name === 'skyshow_app_save_source') {
    const { work } = findWorkPaths(args.workId);
    const compiled = compileAndRegister(
      {
        manuscript: String(args.manuscript || ''),
        workId: work?.id || args.workId,
        workspaceRoot: work?.workspaceRoot || '',
      },
      'pane'
    );
    if (!compiled.ok) return compiled;
    return handleToolCall('skyshow_app_load_work', { workId: compiled.workId });
  }

  throw new Error(`Unknown tool: ${name}`);
}

function readAppShellHtml() {
  const candidates = [
    process.env.SKYSHOW_APP_HTML,
    path.join(ROOT_DIR, 'dist', 'app-shell.html'),
  ].filter(Boolean);
  const found = candidates.find((p) => fs.existsSync(p));
  if (!found) {
    throw new Error('MCP App shell HTML not found (run: node scripts/build-mcp-app.mjs)');
  }
  return fs.readFileSync(found, 'utf8');
}

export async function handleJsonRpc(msg) {
  const { id, method, params } = msg;
  if (method === 'initialize') {
    const pkgVer = (() => {
      try { return JSON.parse(fs.readFileSync(path.join(ROOT_DIR, 'package.json'), 'utf8')).version || '2.0.1'; } catch { return '2.0.1'; }
    })();
    return {
      jsonrpc: '2.0',
      id,
      result: {
        protocolVersion: params?.protocolVersion || '2025-06-18',
        capabilities: { tools: {}, resources: {} },
        serverInfo: { name: 'skyshow', version: pkgVer },
      },
    };
  }
  if (method === 'notifications/initialized' || method === 'notifications/cancelled') {
    return null;
  }
  if (method === 'ping') {
    return { jsonrpc: '2.0', id, result: {} };
  }
  if (method === 'resources/list') {
    return {
      jsonrpc: '2.0',
      id,
      result: {
        resources: [
          {
            uri: APP_URI,
            name: 'SkyShow Interactive Canvas',
            description: 'Zero-CDN adaptive interactive visualization canvas & Studio workbench for Antigravity side pane, global view, and inline cards.',
            mimeType: APP_MIME,
            _meta: { ui: { prefersBorder: false } },
          },
        ],
      },
    };
  }
  if (method === 'resources/read') {
    const uri = params?.uri;
    if (uri !== APP_URI) {
      return { jsonrpc: '2.0', id, error: { code: -32002, message: `Resource not found: ${uri}` } };
    }
    try {
      const html = readAppShellHtml();
      return {
        jsonrpc: '2.0',
        id,
        result: {
          contents: [
            {
              uri: APP_URI,
              mimeType: APP_MIME,
              text: html,
              _meta: { ui: { prefersBorder: false } },
            },
          ],
        },
      };
    } catch (err) {
      return { jsonrpc: '2.0', id, error: { code: -32603, message: err.message } };
    }
  }
  if (method === 'tools/list') {
    return { jsonrpc: '2.0', id, result: { tools: TOOLS } };
  }
  if (method === 'tools/call') {
    try {
      const out = await handleToolCall(params?.name, params?.arguments || {});
      // Keep model-facing text compact for heavy HTML app-only responses while keeping structuredContent complete
      const isHeavyAppLoad = params?.name === 'skyshow_app_load_work';
      const textPayload = isHeavyAppLoad
        ? { ok: out?.ok !== false, workId: out?.work?.id || null, title: out?.work?.title || null }
        : out;
      return {
        jsonrpc: '2.0',
        id,
        result: {
          content: [{ type: 'text', text: JSON.stringify(textPayload, null, 2) }],
          structuredContent: out,
          isError: out?.ok === false,
        },
      };
    } catch (err) {
      return {
        jsonrpc: '2.0',
        id,
        result: {
          content: [{ type: 'text', text: JSON.stringify({ ok: false, error: err.message }) }],
          isError: true,
        },
      };
    }
  }
  return {
    jsonrpc: '2.0',
    id,
    error: { code: -32601, message: `Method not found: ${method}` },
  };
}

export function startMcpStdioServer(options = {}) {
  if (options.seedExamples) {
    seedFlagshipExamplesIfEmpty();
  }
  let buf = '';
  let useContentLength = false;

  const emit = (obj) => {
    if (!obj) return;
    const str = JSON.stringify(obj);
    if (useContentLength) {
      process.stdout.write(`Content-Length: ${Buffer.byteLength(str, 'utf8')}\r\n\r\n${str}`);
    } else {
      process.stdout.write(str + '\n');
    }
  };

  const dispatchPayload = (rawJson) => {
    let parsed;
    try {
      parsed = JSON.parse(rawJson);
    } catch {
      return;
    }
    Promise.resolve(handleJsonRpc(parsed))
      .then((reply) => emit(reply))
      .catch((err) => {
        if (parsed?.id !== undefined) {
          emit({ jsonrpc: '2.0', id: parsed.id, error: { code: -32603, message: err.message } });
        }
      });
  };

  process.stdin.setEncoding('utf8');
  process.stdin.on('data', (chunk) => {
    buf += chunk;
    while (true) {
      if (buf.startsWith('Content-Length:')) {
        useContentLength = true;
        const sep = buf.indexOf('\r\n\r\n');
        if (sep === -1) break;
        const m = buf.slice(0, sep).match(/Content-Length:\s*(\d+)/i);
        const len = m ? Number(m[1]) : 0;
        const rest = buf.slice(sep + 4);
        if (Buffer.byteLength(rest, 'utf8') < len) break;
        const payload = Buffer.from(rest, 'utf8').subarray(0, len).toString('utf8');
        buf = Buffer.from(rest, 'utf8').subarray(len).toString('utf8');
        dispatchPayload(payload);
      } else {
        const nl = buf.indexOf('\n');
        if (nl === -1) break;
        const line = buf.slice(0, nl).trim();
        buf = buf.slice(nl + 1);
        if (!line) continue;
        dispatchPayload(line);
      }
    }
  });
}
