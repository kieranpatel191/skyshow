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

function renderBlockHtml(block) {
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
      return renderMarkdownProse(block.markdown || '');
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

  const sectionsHtml = ir.blocks
    .map(
      (b, idx) =>
        `<section class="sky-section sky-slide" data-block-type="${escHtml(b.type)}" data-slide-idx="${idx + 1}">\n${renderBlockHtml(b)}\n</section>`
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

  const registerOptions = ['editorial', 'swiss', 'rams', 'daylight']
    .map(
      (r) =>
        `<option value="${r}"${ir.style.register === r ? ' selected' : ''}>${escHtml(REGISTER_META[r].name.slice(0, 4))}</option>`
    )
    .join('');

  const css = buildStylesheet();
  const clientCode = `${getClientExprSnippet()}\n${loadClientRuntime()}`;
  const initialView = ir.style.initialView === 'deck' ? 'deck' : 'read';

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
      <span class="sky-mode-hint" title="${escHtml(ir.style.modeReason || '')}">${escHtml(REGISTER_META[ir.style.register]?.name?.slice(0, 4) || '')} · ${escHtml(MODE_META[ir.style.mode]?.short || '')}</span>
    </div>
    <div class="sky-controls">
      <div class="sky-seg" role="group" aria-label="阅读与演示视图切换">
        <button type="button" data-view-btn="read" aria-pressed="${initialView === 'read' ? 'true' : 'false'}">长页</button>
        <button type="button" data-view-btn="deck" aria-pressed="${initialView === 'deck' ? 'true' : 'false'}">幻灯片</button>
      </div>
      <select class="sky-select" data-register-select aria-label="视觉谱系">${registerOptions}</select>
      <button type="button" class="sky-btn" data-theme-toggle aria-label="切换明暗主题">${ir.style.theme === 'dark' ? '浅色纸面' : '深色仪器'}</button>
      <button type="button" class="sky-btn sky-btn-primary" data-open-respond>
        回传 AI <span class="sky-badge" data-respond-badge style="display:none;">0</span>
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

  <div class="sky-float-bar" data-float-bar style="${ir.askCount > 0 ? '' : 'display:none;'}">
    <span class="sky-float-status" data-float-status>待拍板 ${ir.askCount} 项</span>
    <div style="display:flex;gap:6px;">
      ${ir.askCount > 0 ? '<button type="button" class="sky-btn" data-next-ask>下一项</button>' : ''}
      <button type="button" class="sky-btn sky-btn-primary" data-open-respond>确认并回传</button>
    </div>
  </div>

  <nav class="sky-deck-nav" aria-label="幻灯片翻页">
    <button type="button" class="sky-btn" data-deck-prev>上一页</button>
    <span style="font-size:12.5px;color:var(--muted);min-width:52px;text-align:center;" data-deck-counter>1 / ${ir.blocks.length + 1}</span>
    <button type="button" class="sky-btn sky-btn-primary" data-deck-next>下一页</button>
    <button type="button" class="sky-btn" data-view-btn="read">退出幻灯片</button>
  </nav>

  <div class="sky-drawer-mask" data-respond-modal role="dialog" aria-modal="true" aria-label="回传决策与批注给 AI">
    <div class="sky-drawer">
      <h3>回传给 AI Agent</h3>
      <p style="margin:0 0 12px;font-size:13.5px;color:var(--muted);" data-respond-desc>以下已自动整理你的选项、Schema 修改与页面批注：</p>
      <pre data-respond-preview></pre>
      <div class="sky-drawer-actions">
        <button type="button" class="sky-btn" data-close-respond>关闭</button>
        <button type="button" class="sky-btn" data-download-respond>导出 JSON</button>
        <button type="button" class="sky-btn" data-copy-respond>复制回执</button>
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
