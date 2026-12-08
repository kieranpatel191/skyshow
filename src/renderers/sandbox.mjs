/**
 * Causal Interactive Sandbox & Zero-CDN 3D Isometric Cutaway Renderer.
 * "Explain in chapters (wrong -> right -> extreme), then let the viewer break it."
 */
import { escHtml, renderInlineMd } from './blocks.mjs';
import { safeEvalExpr } from '../core/expr.mjs';

function evaluateInitial(block) {
  const env = {};
  for (const c of block.controls || []) {
    env[c.id] = Number.isFinite(c.default) ? c.default : c.min;
  }
  for (const f of block.formulas || []) {
    try {
      env[f.id] = safeEvalExpr(f.expr, env);
    } catch {
      env[f.id] = 0;
    }
  }
  return env;
}

export function renderSandbox(block) {
  const initEnv = evaluateInitial(block);

  const chaptersHtml = (block.chapters || []).length
    ? `<div class="sky-chapters">
        ${block.chapters
          .map(
            (ch, idx) =>
              `<button type="button" class="sky-chap-btn${idx === 1 ? ' is-active' : ''}" data-sb-chap="${idx}">${escHtml(ch.title)}</button>`
          )
          .join('')}
      </div>
      <div class="sky-chap-note" data-sb-chap-note>${escHtml(block.chapters[1]?.note || block.chapters[0]?.note || block.question || '切换章节观察因果演变，或直接拖动参数滑块。')}</div>`
    : '';

  const slidersHtml = (block.controls || [])
    .map(
      (c) => `<div class="sky-slider-row">
      <div class="sky-slider-top">
        <label for="sb_${escHtml(block.id)}_${escHtml(c.id)}">${escHtml(c.label)}</label>
        <span class="sky-slider-val"><span data-sb-val="${escHtml(c.id)}">${escHtml(initEnv[c.id])}</span> ${escHtml(c.unit || '')}</span>
      </div>
      <input class="sky-range" id="sb_${escHtml(block.id)}_${escHtml(c.id)}" type="range"
        min="${escHtml(c.min)}" max="${escHtml(c.max)}" step="${escHtml(c.step)}" value="${escHtml(initEnv[c.id])}"
        data-sb-ctrl="${escHtml(c.id)}" />
      ${c.note ? `<div class="sky-slider-note">${escHtml(c.note)}</div>` : ''}
    </div>`
    )
    .join('');

  const readoutsHtml = (block.readouts || [])
    .map((r) => {
      const val = initEnv[r.id] ?? 0;
      const targetNice = r.target ? r.target.replace('..', '–') : '';
      return `<div class="sky-readout" data-sb-readout="${escHtml(r.id)}" data-state="ok">
        <div class="sky-readout-lbl">${escHtml(r.label)}</div>
        <div class="sky-readout-num"><span data-sb-out="${escHtml(r.id)}">${escHtml(val)}</span><span style="font-size:13px;font-weight:400;margin-left:3px;color:var(--muted);">${escHtml(r.unit || '')}</span></div>
        <div class="sky-readout-bar"><div class="sky-readout-fill" data-sb-bar="${escHtml(r.id)}" style="transform:scaleX(0.5);"></div></div>
        ${targetNice ? `<div style="margin-top:5px;font-size:11px;color:var(--muted);">理想 ${escHtml(targetNice)}${escHtml(r.unit || '')}</div>` : ''}
      </div>`;
    })
    .join('');

  const preset = block.scene3d?.preset || 'espresso-machine';
  const supportsPull = preset === 'espresso-machine';
  const scene3dHtml = block.scene3d
    ? `<div class="sky-3d-stage" data-scene3d-wrap data-scene3d-id="${escHtml(block.id)}" data-scene-preset="${escHtml(preset)}">
        <div class="sky-3d-head">
          <span>${escHtml(block.scene3d.title || '3D 交互剖面')}</span>
          <div style="display:flex;gap:5px;align-items:center;flex-wrap:wrap;">
            ${supportsPull ? '<button type="button" class="sky-btn sky-btn-primary" data-3d-pull style="padding:3px 10px;font-size:11.5px;">萃一杯</button>' : ''}
            <button type="button" class="sky-btn" data-3d-cutaway style="padding:3px 8px;font-size:11px;">剖面展开</button>
            <button type="button" class="sky-btn sky-btn-ghost is-hidden" data-3d-reset style="padding:3px 8px;font-size:11px;">归位</button>
          </div>
        </div>
        <div class="sky-3d-canvas-wrap">
          <canvas class="sky-3d-canvas" data-scene3d-canvas width="540" height="300" aria-label="${escHtml(block.scene3d.title || '3D 交互剖面')}"></canvas>
          <span class="sky-3d-inspect" data-3d-inspect aria-live="polite"></span>
          <span class="sky-3d-hint" data-3d-hint aria-hidden="true">拖拽旋转 · 点击部件检视</span>
        </div>
        <div class="sky-3d-foot">
          <div class="sky-3d-views" role="group" aria-label="快捷视角">
            <button type="button" class="sky-3d-pill is-active" data-3d-view="iso">轴测</button>
            <button type="button" class="sky-3d-pill" data-3d-view="top">俯视</button>
            <button type="button" class="sky-3d-pill" data-3d-view="side">侧剖</button>
          </div>
          <label class="sky-3d-xray-ctrl">
            <span>X 光</span>
            <input type="range" class="sky-xray-range" min="0" max="100" step="1" value="0" data-3d-xray style="--pct:0%;" />
            <span class="sky-3d-xray-val" data-3d-xray-val>关</span>
          </label>
          <button type="button" class="sky-3d-pill" data-audio-toggle aria-pressed="false" title="开启纯代码机械微声学手感">声学</button>
        </div>
        ${supportsPull ? '<div class="sky-tally-strip" data-3d-tally></div>' : ''}
      </div>`
    : '';

  const payload = escHtml(
    JSON.stringify({
      id: block.id,
      controls: block.controls || [],
      formulas: block.formulas || [],
      readouts: block.readouts || [],
      verdicts: block.verdicts || [],
      chapters: block.chapters || [],
      scene3d: block.scene3d || null,
    })
  );

  return `<div class="sky-sec-head">
      <div>
        <h2 class="sky-sec-title">${escHtml(block.title || '因果互动实验室')}</h2>
        ${block.question ? `<p class="sky-sec-caption">${renderInlineMd(block.question)}</p>` : ''}
      </div>
      <button type="button" class="sky-comment-trigger" data-comment-target="${escHtml(block.title || block.id)}">批注实验</button>
    </div>
    <div class="sky-sandbox" data-sandbox="${escHtml(block.id)}" data-sandbox-json="${payload}">
      ${chaptersHtml}
      <div class="sky-sb-grid">
        <div class="sky-sb-left">
          ${slidersHtml}
          <div class="sky-verdict-live" data-sb-verdict data-tone="ok">
            <div class="sky-verdict-live-title" data-sb-verdict-title>模型初始化中</div>
            <div class="sky-verdict-live-detail" data-sb-verdict-detail></div>
          </div>
        </div>
        <div class="sky-sb-right">
          <div class="sky-readouts">${readoutsHtml}</div>
          ${scene3dHtml}
        </div>
      </div>
    </div>`;
}

export function renderScene3dStandalone(block) {
  const payload = escHtml(
    JSON.stringify({
      id: block.id,
      preset: block.preset || 'cutaway-machine',
      title: block.title || '3D 正交剖面视图',
      layers: block.layers || [],
    })
  );
  return `<div class="sky-sec-head">
      <div>
        <h2 class="sky-sec-title">${escHtml(block.title || '3D 正交剖面视图')}</h2>
        ${block.caption ? `<p class="sky-sec-caption">${renderInlineMd(block.caption)}</p>` : ''}
      </div>
    </div>
    <div class="sky-3d-stage" data-standalone-3d="${escHtml(block.id)}" data-scene3d-id="${escHtml(block.id)}" data-scene-preset="${escHtml(block.preset || 'cutaway-machine')}" data-scene3d-json="${payload}">
      <div class="sky-3d-head">
        <span>${escHtml(block.title || '3D 交互剖面')}</span>
        <div style="display:flex;gap:6px;">
          <button type="button" class="sky-btn" data-3d-cutaway style="padding:2px 8px;font-size:11px;">剖面展开</button>
          <button type="button" class="sky-btn sky-btn-ghost is-hidden" data-3d-reset style="padding:2px 8px;font-size:11px;">归位</button>
        </div>
      </div>
      <div class="sky-3d-canvas-wrap">
        <canvas class="sky-3d-canvas" data-scene3d-canvas width="920" height="320" aria-label="${escHtml(block.title || '3D 正交视图')}"></canvas>
        <span class="sky-3d-inspect" data-3d-inspect aria-live="polite"></span>
        <span class="sky-3d-hint" data-3d-hint aria-hidden="true">拖拽旋转 · 点击部件检视</span>
      </div>
      <div class="sky-3d-foot">
        <div class="sky-3d-views" role="group" aria-label="快捷视角">
          <button type="button" class="sky-3d-pill is-active" data-3d-view="iso">轴测</button>
          <button type="button" class="sky-3d-pill" data-3d-view="top">俯视</button>
          <button type="button" class="sky-3d-pill" data-3d-view="side">侧剖</button>
        </div>
        <label class="sky-3d-xray-ctrl">
          <span>X 光</span>
          <input type="range" class="sky-xray-range" min="0" max="100" step="1" value="0" data-3d-xray style="--pct:0%;" />
          <span class="sky-3d-xray-val" data-3d-xray-val>关</span>
        </label>
        <button type="button" class="sky-3d-pill" data-audio-toggle aria-pressed="false" title="开启纯代码机械微声学手感">声学</button>
      </div>
    </div>`;
}
