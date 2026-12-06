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
import { buildStylesheet } from '../themes/stylesheets.mjs';
import { MODE_META, REGISTER_META } from './config.mjs';
import {
  escHtml,
  renderMarkdownProse,
  renderVerdict,
  renderMetrics,
  renderCompare,
  renderSteps,
  renderCode,
  renderAskCard,
} from '../renderers/blocks.mjs';
import { renderTopology } from '../renderers/topology.mjs';
import { renderPlanTree } from '../renderers/plan-tree.mjs';
import { renderSandbox, renderScene3dStandalone } from '../renderers/sandbox.mjs';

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
    case 'prose':
    default:
      return renderMarkdownProse(block.markdown || '', baseDir);
  }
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
  const sectionsHtml = ir.blocks
    .map(
      (b, idx) =>
        `<section class="sky-section sky-slide" data-block-type="${escHtml(b.type)}" data-slide-idx="${idx + 1}">\n${renderBlockHtml(b, baseDir)}\n</section>`
    )
    .join('\n\n');

  const metaBits = [];
  if (ir.meta.author) metaBits.push(escHtml(ir.meta.author));
  if (ir.meta.createdAt) metaBits.push(escHtml(ir.meta.createdAt));
  if (MODE_META[ir.style.mode]) metaBits.push(`模式：${escHtml(MODE_META[ir.style.mode].short)}`);
  if (ir.meta.tags?.length) metaBits.push(ir.meta.tags.map(escHtml).join(' · '));

  const runtimeMeta = JSON.stringify({
    workId: ir.id,
    title: ir.meta.title,
    mode: ir.style.mode,
    register: ir.style.register,
    theme: ir.style.theme,
    initialView: ir.style.initialView,
    bridgeUrl: ir.bridgeUrl || '',
    respondMode: ir.style.respondMode || 'bridge_first',
    askCount: ir.askCount,
  }).replace(/</g, '\\u003c');

  const swatchDefs = [
    { id: 'editorial', label: '东方静奢', bg: '#F7F5F0', accent: '#1E3BA5' },
    { id: 'swiss', label: '瑞士网格', bg: '#FAFAF8', accent: '#002FA7' },
    { id: 'rams', label: '精密仪器', bg: '#15181D', accent: '#E08A2E' },
    { id: 'daylight', label: '纯净原生', bg: '#F5F5F7', accent: '#0066CC' },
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
  const clientCode = `${getClientExprSnippet()}\n${loadClientRuntime()}`;
  const initialView = ir.style.initialView === 'deck' ? 'deck' : 'read';
  const respondBtnClass = ir.askCount > 0 ? 'sky-btn sky-btn-primary' : 'sky-btn sky-btn-ghost';

  const html = `<!doctype html>
<html lang="zh-CN" data-register="${escHtml(ir.style.register)}" data-theme="${escHtml(ir.style.theme)}">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${escHtml(ir.meta.title)} — SkyShow</title>
  <style>${css}</style>
</head>
<body data-view="${initialView}">
  <div class="sky-deck-progress" data-deck-progress></div>
  <header class="sky-bar">
    <div class="sky-brand">
      <span class="sky-mark"><span class="sky-mark-dot"></span>SkyShow</span>
      <span class="sky-mode-hint">${escHtml(MODE_META[ir.style.mode]?.short || '')}</span>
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

  <main class="sky-main">
    <div class="sky-masthead sky-slide is-current-slide" data-slide-idx="0">
      <h1 class="sky-title">${escHtml(ir.meta.title)}</h1>
      ${ir.meta.subtitle ? `<p class="sky-subtitle">${escHtml(ir.meta.subtitle)}</p>` : ''}
      ${metaBits.length ? `<div class="sky-meta-row">${metaBits.join('<span class="sky-meta-sep">·</span>')}</div>` : ''}
    </div>

    ${sectionsHtml}
  </main>

  <div class="sky-float-bar${ir.askCount > 0 ? '' : ' is-hidden'}" data-float-bar>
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
 * Compile 3 contrasting visual directions from ONE semantic manuscript in ~6ms!
 */
export function compileTastingSet(source, options = {}) {
  const directions = [
    { id: 'editorial-light', label: '东方静奢 · 宣纸浅色', register: 'editorial', theme: 'light' },
    { id: 'swiss-light', label: '瑞士网格 · 建筑白纸', register: 'swiss', theme: 'light' },
    { id: 'rams-dark', label: '精密仪器 · 哑光深色', register: 'rams', theme: 'dark' },
  ];
  const parsed = parseManuscript(source);
  return directions.map((d) => {
    const cloned = {
      frontmatter: { ...(parsed.frontmatter || {}), register: d.register, theme: d.theme },
      blocks: parsed.blocks,
    };
    const res = compileManuscript(cloned, { ...options, disableLedger: true });
    return { ...d, ok: res.ok, html: res.html, compileMs: res.compileMs };
  });
}
