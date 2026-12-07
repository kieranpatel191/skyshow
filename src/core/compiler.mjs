/**
 * SkyShow Deterministic Single-File HTML Compiler (~20-50ms, 0 external deps).
 * Compiles canonical IR -> self-contained, offline-first, bidirectional HTML artifact.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseManuscript } from './parser.mjs';
import { normalizeIR } from './ir.mjs';
import { validateIR } from './validator.mjs';
import { getClientExprSnippet } from './expr.mjs';
import { getIso3DEngineSnippet } from '../runtime/iso3d.js';
import { buildStylesheet } from '../themes/stylesheets.mjs';
import { MODE_META, REGISTER_META, LAYOUT_META } from './config.mjs';
import {
  escHtml,
  renderMarkdownProse,
  renderVerdict,
  renderMetrics,
  renderCompare,
  renderSteps,
  renderCode,
  renderAskCard,
  renderKv,
  renderCallout,
  renderTree,
} from '../renderers/blocks.mjs';
import { renderTopology } from '../renderers/topology.mjs';
import { renderPlanTree } from '../renderers/plan-tree.mjs';
import { renderSandbox, renderScene3dStandalone } from '../renderers/sandbox.mjs';
import { renderChart, renderCases, renderMockup } from '../renderers/charts.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
let cachedClientJs = null;

function loadClientRuntime() {
  if (!cachedClientJs) {
    cachedClientJs = fs.readFileSync(path.resolve(__dirname, '../runtime/client.js'), 'utf8');
  }
  return cachedClientJs;
}

function renderBlockHtml(block, baseDir = '') {
  switch (block.type) {
    case 'verdict':
      return renderVerdict(block);
    case 'metrics':
      return renderMetrics(block);
    case 'topology':
      return renderTopology(block);
    case 'plan':
      return renderPlanTree(block);
    case 'sandbox':
      return renderSandbox(block);
    case 'scene3d':
      return renderScene3dStandalone(block);
    case 'compare':
      return renderCompare(block);
    case 'steps':
      return renderSteps(block);
    case 'code':
      return renderCode(block);
    case 'ask':
      return renderAskCard(block);
    case 'chart':
      return renderChart(block);
    case 'cases':
      return renderCases(block);
    case 'mockup':
      return renderMockup(block);
    case 'kv':
      return renderKv(block);
    case 'callout':
      return renderCallout(block);
    case 'tree':
      return renderTree(block);
    case 'prose':
    default:
      return renderMarkdownProse(block.markdown || '', baseDir);
  }
}

function pickHeroBlockIndex(blocks) {
  const priority = ['sandbox', 'scene3d', 'topology', 'mockup', 'plan', 'chart', 'compare', 'steps'];
  for (const kind of priority) {
    const idx = blocks.findIndex((b) => b.type === kind);
    if (idx !== -1) return idx;
  }
  return -1;
}

function getBlockAnchorTitle(b, idx) {
  if (b.title) return b.title;
  const fallbacks = {
    verdict: '核心结论',
    metrics: '关键指标',
    topology: '结构拓扑',
    plan: '实施方案',
    sandbox: '互动实验',
    scene3d: '3D 剖面',
    chart: '机制曲线',
    cases: '典型场景',
    mockup: '交互原型',
    compare: '核心对比',
    steps: '演进路径',
    ask: '待拍板决策',
    code: '代码片段',
    kv: '核心规格',
    callout: '关键说明',
    tree: '目录结构',
    prose: `章节 ${idx + 1}`,
  };
  return fallbacks[b.type] || `区块 ${idx + 1}`;
}

function buildMainContentHtml(ir, baseDir) {
  const layout = ir.style.layout || 'monograph';
  const blocks = ir.blocks || [];
  const metaBits = [];
  if (ir.meta.author) metaBits.push(`<span class="sky-meta-item">${escHtml(ir.meta.author)}</span>`);
  if (ir.meta.createdAt) metaBits.push(`<span class="sky-meta-item">${escHtml(ir.meta.createdAt)}</span>`);
  if (MODE_META[ir.style.mode]) metaBits.push(`<span class="sky-meta-item">${escHtml(MODE_META[ir.style.mode].short)}</span>`);
  if (ir.meta.tags?.length) {
    for (const t of ir.meta.tags) metaBits.push(`<span class="sky-meta-item">${escHtml(t)}</span>`);
  }

  const renderSec = (b, idx, extraClass = '') => {
    const anchorId = `sec_${escHtml(b.id || idx + 1)}`;
    const span = b.span && b.span >= 3 && b.span <= 12 ? b.span : 12;
    const isPanel = Boolean(b.panel || (b.span && b.span < 12));
    const cls = [
      'sky-section',
      'sky-slide',
      `sky-span-${span}`,
      isPanel ? 'sky-is-panel' : '',
      extraClass,
    ]
      .filter(Boolean)
      .join(' ');
    const panelBar = b.panel
      ? `<div class="sky-panel-bar"><span class="sky-panel-label">${escHtml(b.panel)}</span>${
          b.meta ? `<span class="sky-panel-meta">${escHtml(b.meta)}</span>` : ''
        }</div>`
      : '';
    return `<section id="${anchorId}" class="${cls}" data-block-type="${escHtml(b.type)}" data-span="${span}" data-slide-idx="${idx + 1}">\n${panelBar}\n${renderBlockHtml(b, baseDir)}\n</section>`;
  };

  // --- LAYOUT B: SWISS BROADSHEET (Left Sticky Thesis + Metrics + TOC | Right Wide Visual Stage) ---
  if (layout === 'broadsheet') {
    const verdictIdx = blocks.findIndex((b) => b.type === 'verdict');
    const metricsIdx = blocks.findIndex((b) => b.type === 'metrics');
    const railSet = new Set([verdictIdx, metricsIdx].filter((i) => i !== -1));
    const stageEntries = blocks.map((b, i) => ({ b, i })).filter(({ i }) => !railSet.has(i));
    const tocHtml = stageEntries.length >= 2
      ? `<nav class="sky-broadsheet-toc" aria-label="章节导航">${stageEntries
          .map(
            ({ b, i }) =>
              `<a href="#sec_${escHtml(b.id || i + 1)}"><span class="sky-toc-dot" aria-hidden="true"></span><span>${escHtml(getBlockAnchorTitle(b, i))}</span></a>`
          )
          .join('')}</nav>`
      : '';

    const railVerdict = verdictIdx !== -1 ? renderSec(blocks[verdictIdx], verdictIdx, 'sky-rail-sec') : '';
    const railMetrics = metricsIdx !== -1 ? renderSec(blocks[metricsIdx], metricsIdx, 'sky-rail-sec') : '';
    const stageHtml = stageEntries.map(({ b, i }) => renderSec(b, i)).join('\n\n');

    return `<div class="sky-broadsheet-grid">
      <aside class="sky-broadsheet-rail">
        <div class="sky-masthead sky-slide is-current-slide" data-slide-idx="0">
          <h1 class="sky-title">${escHtml(ir.meta.title)}</h1>
          ${ir.meta.subtitle ? `<p class="sky-subtitle">${escHtml(ir.meta.subtitle)}</p>` : ''}
          ${metaBits.length ? `<div class="sky-meta-row">${metaBits.join('<span class="sky-meta-sep">·</span>')}</div>` : ''}
        </div>
        ${railVerdict}
        ${railMetrics}
        ${tocHtml}
      </aside>
      <div class="sky-broadsheet-stage sky-bento-grid">
        ${stageHtml}
      </div>
    </div>`;
  }

  // --- LAYOUT C: PRECISION COCKPIT (Compact Title+KPI Strip -> Hero Interactive Stage First -> Lower Bento) ---
  if (layout === 'cockpit') {
    const metricsIdx = blocks.findIndex((b) => b.type === 'metrics');
    const heroIdx = pickHeroBlockIndex(blocks);
    const used = new Set([metricsIdx, heroIdx].filter((i) => i !== -1));
    const lowerEntries = blocks.map((b, i) => ({ b, i })).filter(({ i }) => !used.has(i));

    const compactMetricsHtml =
      metricsIdx !== -1
        ? `<div class="sky-cockpit-kpis">${(blocks[metricsIdx].items || [])
            .map(
              (m) => `<div class="sky-ck-kpi" data-tone="${escHtml(m.tone || 'neutral')}">
              <span class="sky-ck-val">${escHtml(m.value)}</span>
              <span class="sky-ck-lbl">${escHtml(m.label)}</span>
            </div>`
            )
            .join('')}</div>`
        : '';

    const heroHtml = heroIdx !== -1 ? `<div class="sky-cockpit-hero">${renderSec(blocks[heroIdx], heroIdx, 'sky-hero-sec')}</div>` : '';
    const lowerHtml = lowerEntries.length
      ? `<div class="sky-cockpit-lower">${lowerEntries.map(({ b, i }) => renderSec(b, i, 'sky-lower-sec')).join('\n\n')}</div>`
      : '';

    return `<div class="sky-cockpit-wrap">
      <div class="sky-cockpit-header sky-slide is-current-slide" data-slide-idx="0">
        <div class="sky-cockpit-title-col">
          <h1 class="sky-title">${escHtml(ir.meta.title)}</h1>
          ${ir.meta.subtitle ? `<p class="sky-subtitle">${escHtml(ir.meta.subtitle)}</p>` : ''}
        </div>
        ${compactMetricsHtml}
      </div>
      ${heroHtml}
      ${lowerHtml}
    </div>`;
  }

  // --- LAYOUT A: MONOGRAPH (Classic Single-Column Editorial Narrative + Optional 12-Col Bento Grid) ---
  const sectionsHtml = blocks.map((b, idx) => renderSec(b, idx)).join('\n\n');
  return `<div class="sky-masthead sky-slide is-current-slide" data-slide-idx="0">
      <h1 class="sky-title">${escHtml(ir.meta.title)}</h1>
      ${ir.meta.subtitle ? `<p class="sky-subtitle">${escHtml(ir.meta.subtitle)}</p>` : ''}
      ${metaBits.length ? `<div class="sky-meta-row">${metaBits.join('<span class="sky-meta-sep">·</span>')}</div>` : ''}
    </div>

    <div class="sky-bento-grid">
      ${sectionsHtml}
    </div>`;
}

/**
 * Compile ONLY the mountable stage HTML fragment + runtime metadata (for Zero-iframe MCP App Shell).
 */
export function compileStageFragment(source, options = {}) {
  const t0 = performance.now();
  const parsed = parseManuscript(source);
  const ir = normalizeIR(parsed, options);
  const validation = validateIR(ir);
  if (!validation.ok && !options.allowErrors) {
    return { ok: false, ir, validation, mainHtml: '', meta: null, compileMs: Math.round(performance.now() - t0) };
  }
  const baseDir = options.baseDir || '';
  const mainHtml = buildMainContentHtml(ir, baseDir);
  const hasBento = (ir.blocks || []).some((b) => (b.span && b.span < 12) || b.panel);
  const meta = {
    workId: ir.id,
    title: ir.meta.title,
    subtitle: ir.meta.subtitle,
    mode: ir.style.mode,
    register: ir.style.register,
    layout: ir.style.layout || 'monograph',
    theme: ir.style.theme,
    initialView: ir.style.initialView === 'deck' ? 'deck' : 'read',
    bridgeUrl: ir.bridgeUrl || '',
    respondMode: ir.style.respondMode || 'bridge_first',
    askCount: ir.askCount,
    blockCount: (ir.blocks || []).length,
    hasBento,
  };
  return { ok: true, ir, validation, meta, mainHtml, hasBento, compileMs: Math.round(performance.now() - t0) };
}

export function compileManuscript(source, options = {}) {
  const t0 = performance.now();
  const parsed = parseManuscript(source);
  const ir = normalizeIR(parsed, options);
  const validation = validateIR(ir);

  if (!validation.ok && !options.allowErrors) {
    return {
      ok: false,
      ir,
      validation,
      html: null,
      compileMs: Math.round(performance.now() - t0),
    };
  }

  const baseDir = options.baseDir || '';
  const mainInnerHtml = buildMainContentHtml(ir, baseDir);

  const runtimeMeta = JSON.stringify({
    workId: ir.id,
    title: ir.meta.title,
    mode: ir.style.mode,
    register: ir.style.register,
    layout: ir.style.layout || 'monograph',
    theme: ir.style.theme,
    initialView: ir.style.initialView,
    bridgeUrl: ir.bridgeUrl || '',
    respondMode: ir.style.respondMode || 'bridge_first',
    askCount: ir.askCount,
  }).replace(/</g, '\\u003c');

  const swatchDefs = [
    { id: 'editorial', label: '东方静奢', bg: '#F7F5F0', accent: '#1E3BA5' },
    { id: 'roastery', label: '烘焙工坊', bg: '#F7F3EB', accent: '#B5531A' },
    { id: 'atelier', label: '产品室', bg: '#F6F6F2', accent: '#1A5C61' },
    { id: 'press', label: '典藏专刊', bg: '#F7F6F1', accent: '#B83025' },
    { id: 'swiss', label: '瑞士蓝图', bg: '#FAFAF8', accent: '#002FA7' },
    { id: 'rams', label: '精密仪器', bg: '#15181D', accent: '#E08A2E' },
  ];
  const swatchHtml = swatchDefs
    .map(
      (s) =>
        `<button type="button" class="sky-swatch${ir.style.register === s.id ? ' is-selected' : ''}" data-pick-register="${s.id}">
          <span class="sky-swatch-chip" style="background:${s.bg};--chip-accent:${s.accent};"></span>
          <span>${s.label}</span>
        </button>`
    )
    .join('');

  const css = buildStylesheet();
  const clientCode = `${getClientExprSnippet()}\n${getIso3DEngineSnippet()}\n${loadClientRuntime()}`;
  const hasBento = (ir.blocks || []).some((b) => (b.span && b.span < 12) || b.panel);
  const initialView = ir.style.initialView === 'deck' ? 'deck' : 'read';
  const respondBtnClass = ir.askCount > 0 ? 'sky-btn sky-btn-primary' : 'sky-btn sky-btn-ghost';

  const html = `<!doctype html>
<html lang="zh-CN" data-register="${escHtml(ir.style.register)}" data-layout="${escHtml(ir.style.layout || 'monograph')}" data-theme="${escHtml(ir.style.theme)}">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${escHtml(ir.meta.title)} — SkyShow</title>
  <script>if(location.search.indexOf('embed=studio')!==-1){document.documentElement.dataset.embed='studio';}</script>
  <style>${css}</style>
</head>
<body data-view="${initialView}">
  <div class="sky-read-progress" data-read-progress aria-hidden="true"></div>
  <div class="sky-deck-progress" data-deck-progress></div>
  <header class="sky-bar">
    <div class="sky-brand">
      <span class="sky-mark"><span class="sky-mark-dot"></span>SkyShow</span>
      <span class="sky-mode-hint">${escHtml(LAYOUT_META[ir.style.layout]?.short || '')} · ${escHtml(MODE_META[ir.style.mode]?.short || '')}</span>
    </div>
    <div class="sky-controls">
      <div class="sky-seg" data-seg role="group" aria-label="视图切换">
        <span class="sky-seg-thumb" data-seg-thumb aria-hidden="true"></span>
        <button type="button" data-view-btn="read" aria-pressed="${initialView === 'read' ? 'true' : 'false'}">长页</button>
        <button type="button" data-view-btn="deck" aria-pressed="${initialView === 'deck' ? 'true' : 'false'}">幻灯片</button>
      </div>
      <button type="button" class="sky-btn" data-appearance-toggle aria-expanded="false" aria-haspopup="true">外观</button>
      <div class="sky-popover" data-appearance-popover role="dialog" aria-label="外观与微调">
        <div class="sky-pop-label">
          <span>视觉气质</span>
          <button type="button" class="sky-btn sky-btn-ghost is-hidden" data-tweaks-reset style="padding:1px 6px;font-size:11px;">恢复默认</button>
        </div>
        <div class="sky-swatch-grid">${swatchHtml}</div>
        <div class="sky-pop-row">
          <span>深色外观</span>
          <button type="button" class="sky-btn" data-theme-toggle aria-pressed="${ir.style.theme === 'dark' ? 'true' : 'false'}">${ir.style.theme === 'dark' ? '已开启' : '浅色纸面'}</button>
        </div>
        <div class="sky-pop-row">
          <span>字号</span>
          <div class="sky-seg" data-seg role="group" aria-label="字号微调">
            <span class="sky-seg-thumb" data-seg-thumb aria-hidden="true"></span>
            <button type="button" data-font-scale="md" aria-pressed="true" style="padding:2px 8px;font-size:11.5px;">标准</button>
            <button type="button" data-font-scale="lg" aria-pressed="false" style="padding:2px 8px;font-size:11.5px;">舒展</button>
            <button type="button" data-font-scale="xl" aria-pressed="false" style="padding:2px 8px;font-size:11.5px;">大字</button>
          </div>
        </div>
        <div class="sky-pop-row">
          <span>版面密度</span>
          <div class="sky-seg" data-seg role="group" aria-label="密度微调">
            <span class="sky-seg-thumb" data-seg-thumb aria-hidden="true"></span>
            <button type="button" data-density="compact" aria-pressed="false" style="padding:2px 8px;font-size:11.5px;">紧凑</button>
            <button type="button" data-density="comfortable" aria-pressed="true" style="padding:2px 8px;font-size:11.5px;">舒展</button>
          </div>
        </div>
      </div>
      <button type="button" class="${respondBtnClass}" data-open-respond>
        <span data-respond-label>${ir.askCount > 0 ? '回传 AI' : '批注'}</span>
        <span class="sky-badge" data-respond-badge style="display:none;">0</span>
      </button>
    </div>
  </header>

  <main class="sky-main"${hasBento ? ' data-has-bento="true"' : ''}>
    ${mainInnerHtml}
  </main>

  <div class="sky-float-bar is-hidden" data-float-bar>
    <span class="sky-float-status" data-float-status>待拍板 ${ir.askCount} 项</span>
    <div style="display:flex;gap:6px;">
      ${ir.askCount > 0 ? '<button type="button" class="sky-btn" data-next-ask>下一项</button>' : ''}
      <button type="button" class="sky-btn sky-btn-primary" data-open-respond>回传给 AI</button>
    </div>
  </div>

  <nav class="sky-deck-nav" aria-label="幻灯片翻页">
    <button type="button" class="sky-btn" data-deck-prev>上一页</button>
    <span style="font-size:12.5px;color:var(--muted);min-width:52px;text-align:center;" data-deck-counter>1 / ${ir.blocks.length + 1}</span>
    <button type="button" class="sky-btn sky-btn-primary" data-deck-next>下一页</button>
    <button type="button" class="sky-btn sky-btn-ghost" data-view-btn="read">返回长页</button>
  </nav>

  <div class="sky-drawer-mask" data-respond-modal role="dialog" aria-modal="true" aria-label="回传给 AI">
    <div class="sky-drawer">
      <h3>回传给 AI</h3>
      <p style="margin:0 0 12px;font-size:13.5px;color:var(--muted);" data-respond-desc>已整理好你的选择与批注，发送后 AI 将按此继续推进。</p>
      <pre data-respond-preview></pre>
      <div class="sky-drawer-actions">
        <button type="button" class="sky-btn sky-btn-ghost" data-close-respond>先不发</button>
        <button type="button" class="sky-btn" data-download-respond>导出文件</button>
        <button type="button" class="sky-btn" data-copy-respond>复制</button>
        <button type="button" class="sky-btn sky-btn-primary" data-send-respond>发送给 AI</button>
      </div>
    </div>
  </div>

  <div class="sky-toast" data-toast role="status" aria-live="polite"></div>

  <script>
    window.__SKYSHOW__ = ${runtimeMeta};
    (function(){
      ${clientCode}
    })();
  </script>
</body>
</html>`;

  return {
    ok: true,
    ir,
    validation,
    html,
    compileMs: Math.round(performance.now() - t0),
  };
}

/**
 * Compile 3 genuinely different architectural directions (DIFFERENT spatial layout skeletons,
 * reading hierarchies, AND aesthetic systems) from ONE semantic manuscript in ~6ms!
 */
export function compileTastingSet(source, options = {}) {
  const directions = [
    {
      id: 'monograph-editorial',
      title: '博物社论',
      label: '博物社论 · 单栏纵深叙事',
      summary: '先给判断，再逐屏娓娓展开 · 东方静奢宣纸',
      layout: 'monograph',
      register: 'editorial',
      theme: 'light',
    },
    {
      id: 'broadsheet-swiss',
      title: '瑞士双栏',
      label: '瑞士双栏 · 左锁结论 × 右屏直出主图',
      summary: '左侧粘性锁定核心结论与目录，右侧首屏直看交互主图 · 瑞士建筑网格',
      layout: 'broadsheet',
      register: 'swiss',
      theme: 'light',
    },
    {
      id: 'cockpit-rams',
      title: '仪表展台',
      label: '仪表展台 · 互动主角顶置首屏 C 位',
      summary: '翻转阅读顺序，交互沙盒/拓扑直接登顶首屏，配顶行 KPI 仪表带 · 精密仪器',
      layout: 'cockpit',
      register: 'rams',
      theme: 'dark',
    },
  ];
  const parsed = parseManuscript(source);
  return directions.map((d) => {
    const cloned = {
      frontmatter: {
        ...(parsed.frontmatter || {}),
        layout: d.layout,
        register: d.register,
        theme: d.theme,
        mode: parsed.frontmatter?.mode === 'deck' ? 'explainer' : (parsed.frontmatter?.mode || 'auto'),
      },
      blocks: parsed.blocks,
    };
    const res = compileManuscript(cloned, { ...options, disableLedger: true });
    return { ...d, ok: res.ok, html: res.html, compileMs: res.compileMs };
  });
}
