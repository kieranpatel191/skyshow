/**
 * High-Density Visual Mechanism Renderers:
 * 1. :::chart (curve / bars / phases) — deterministic pure-SVG data & physics charts
 * 2. :::cases (small-multiples scenario diagnosis cards)
 * 3. :::mockup (clickable high-fidelity desktop / mobile / sheet UI prototype)
 */
import { escHtml, renderInlineMd } from './blocks.mjs';

function renderCurveChart(block) {
  const width = 760;
  const height = 314;
  const padL = 48;
  const padR = 24;
  const padT = 48;
  const padB = 62;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const series = block.series || [];
  const allPts = series.flatMap((s) => s.points || []);
  const xMin = block.xMin ?? (allPts.length ? Math.min(...allPts.map((p) => p[0])) : 0);
  const xMax = block.xMax ?? Math.max(xMin + 10, ...allPts.map((p) => p[0]));
  const rawYMin = allPts.length ? Math.min(0, ...allPts.map((p) => p[1])) : 0;
  const rawYMax = allPts.length ? Math.max(10, ...allPts.map((p) => p[1])) : 100;
  const yMin = block.yMin ?? rawYMin;
  const yMax = block.yMax ?? (rawYMax <= 100 && rawYMax >= 60 ? 100 : Math.ceil(rawYMax * 1.1));

  const sx = (x) => padL + ((x - xMin) / Math.max(1e-6, xMax - xMin)) * plotW;
  const sy = (y) => padT + plotH - ((y - yMin) / Math.max(1e-6, yMax - yMin)) * plotH;

  const toneVar = (t) =>
    t === 'ok' ? 'var(--ok)' : t === 'warn' ? 'var(--warn)' : t === 'danger' ? 'var(--danger)' : t === 'muted' ? 'var(--muted)' : 'var(--accent)';

  // Subtle horizontal grid ticks (4 steps) + highlighted 0-axis when negative Y exists
  const gridLines = [0, 0.25, 0.5, 0.75, 1].map((r) => {
    const y = padT + plotH * (1 - r);
    const val = Math.round((yMin + (yMax - yMin) * r) * 10) / 10;
    return `<line x1="${padL}" y1="${y.toFixed(1)}" x2="${width - padR}" y2="${y.toFixed(1)}" stroke="var(--line)" stroke-width="0.8"/>
      <text x="${padL - 8}" y="${(y + 3.5).toFixed(1)}" text-anchor="end" font-size="10.5" fill="var(--muted)">${val}${escHtml(block.yUnit || '')}</text>`;
  });
  if (yMin < 0 && yMax > 0) {
    const zy = sy(0);
    gridLines.push(`<line x1="${padL}" y1="${zy.toFixed(1)}" x2="${width - padR}" y2="${zy.toFixed(1)}" stroke="var(--line-strong)" stroke-dasharray="4 3" stroke-width="1"/>`);
  }

  // Dynamic clean human X-axis ticks (works across ANY numeric range, zero hardcoded espresso bounds!)
  const xSpan = Math.max(1e-6, xMax - xMin);
  const rawStep = xSpan / 5;
  const mag = Math.pow(10, Math.floor(Math.log10(rawStep)));
  const normStep = rawStep / mag;
  const niceStep = (normStep <= 1.2 ? 1 : normStep <= 2.5 ? 2 : normStep <= 5.5 ? 5 : 10) * mag;
  const tickVals = [xMin];
  const firstNice = Math.ceil(xMin / niceStep) * niceStep;
  for (let v = firstNice; v < xMax - niceStep * 0.25; v += niceStep) {
    const r = Math.round(v * 1000) / 1000;
    if (r > xMin + xSpan * 0.04) tickVals.push(r);
  }
  tickVals.push(xMax);
  const xTicks = tickVals.map((val) => {
    const x = sx(val);
    return `<text x="${x.toFixed(1)}" y="${(padT + plotH + 17).toFixed(1)}" text-anchor="middle" font-size="10.5" fill="var(--muted)">${val}${escHtml(block.xUnit || '')}</text>`;
  });

  // Optional shaded golden target zone on X axis (20px clean air gap ABOVE 100% gridline!)
  let zoneSvg = '';
  if (block.zoneMin !== null && block.zoneMax !== null) {
    const zx1 = sx(block.zoneMin);
    const zx2 = sx(block.zoneMax);
    const zMid = (zx1 + zx2) / 2;
    const zLabelW = Math.max(106, (block.zoneLabel || '').length * 9 + 20);
    zoneSvg = `<rect x="${zx1.toFixed(1)}" y="${padT}" width="${Math.max(4, zx2 - zx1).toFixed(1)}" height="${plotH}" fill="var(--ok-soft)" />
      <line x1="${zx1.toFixed(1)}" y1="${padT}" x2="${zx1.toFixed(1)}" y2="${padT + plotH}" stroke="var(--ok)" stroke-dasharray="3 3" stroke-width="1"/>
      <line x1="${zx2.toFixed(1)}" y1="${padT}" x2="${zx2.toFixed(1)}" y2="${padT + plotH}" stroke="var(--ok)" stroke-dasharray="3 3" stroke-width="1"/>
      ${block.zoneLabel ? `<rect x="${(zMid - zLabelW / 2).toFixed(1)}" y="8" width="${zLabelW.toFixed(1)}" height="20" rx="4" fill="var(--ok-soft)" stroke="var(--ok)" stroke-width="0.75"/>
        <text x="${zMid.toFixed(1)}" y="21.5" text-anchor="middle" font-size="10.5" font-weight="600" fill="var(--ok)">${escHtml(block.zoneLabel)}</text>` : ''}`;
  }

  // Smooth Catmull-Rom-like quadratic SVG path per series (danger dashed for instant visual & colorblind distinction!)
  const seriesSvg = series
    .map((s) => {
      const pts = (s.points || []).map(([x, y]) => [sx(x), sy(y)]);
      if (pts.length < 2) return '';
      let d = `M ${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`;
      for (let i = 1; i < pts.length; i++) {
        const [x0, y0] = pts[i - 1];
        const [x1, y1] = pts[i];
        const cx = ((x0 + x1) / 2).toFixed(1);
        d += ` C ${cx} ${y0.toFixed(1)}, ${cx} ${y1.toFixed(1)}, ${x1.toFixed(1)} ${y1.toFixed(1)}`;
      }
      const col = toneVar(s.tone);
      const dashAttr = s.tone === 'danger' ? ' stroke-dasharray="6 3.5"' : '';
      const dots = pts
        .map(([px, py]) => `<circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="2.8" fill="var(--canvas)" stroke="${col}" stroke-width="1.6"/>`)
        .join('');
      return `<g class="sky-chart-series">
        <path d="${d}" fill="none" stroke="${col}" stroke-width="2.2" stroke-linecap="round"${dashAttr}/>
        ${dots}
      </g>`;
    })
    .join('\n');

  const legend = series
    .map(
      (s) =>
        `<span class="sky-legend-item"><span class="sky-legend-dot${s.tone === 'danger' ? ' is-dashed' : ''}" style="${s.tone === 'danger' ? `border-color:${toneVar(s.tone)};` : `background:${toneVar(s.tone)};`}"></span>${escHtml(s.label)}</span>`
    )
    .join('');

  // Emit chart metadata + live crosshair playhead on EVERY curve chart (sandbox-bound OR standalone hover!)
  const metaJson = escHtml(
    JSON.stringify({ xMin, xMax, yMin, yMax, padL, padR, padT, padB, width, height, xUnit: block.xUnit || '', yUnit: block.yUnit || '', series })
  );
  const bindAttrs = block.bindSandbox
    ? ` data-chart-bind="${escHtml(block.bindSandbox)}" data-chart-bind-x="${escHtml(block.bindX || 'flow_time')}" data-chart-meta="${metaJson}"`
    : ` data-chart-hover="true" data-chart-meta="${metaJson}"`;
  const playheadSvg = `<g class="sky-chart-playhead" data-chart-playhead style="opacity:0;">
        <line data-ph-line x1="${padL}" y1="${padT}" x2="${padL}" y2="${padT + plotH}" stroke="var(--accent)" stroke-width="1.4" stroke-dasharray="3 2"/>
        <g data-ph-dots></g>
        <rect data-ph-bg x="${padL}" y="${padT + plotH + 28}" width="84" height="20" rx="4" fill="var(--accent)"/>
        <text data-ph-lbl x="${padL + 42}" y="${padT + plotH + 41.5}" text-anchor="middle" font-size="10.5" font-weight="600" fill="var(--accent-ink)"></text>
      </g>`;

  return `<div class="sky-chart-wrap"${bindAttrs}>
    <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:8px;">
      ${legend ? `<div class="sky-chart-legend" style="margin-bottom:0;">${legend}</div>` : '<span></span>'}
      <div class="sky-chart-live-bar" data-chart-live-bar></div>
    </div>
    <svg class="sky-chart-svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" role="img" aria-label="${escHtml(block.title || '趋势曲线图')}">
      ${zoneSvg}
      ${gridLines.join('\n')}
      <line x1="${padL}" y1="${padT + plotH}" x2="${width - padR}" y2="${padT + plotH}" stroke="var(--line-strong)" stroke-width="1"/>
      ${xTicks.join('\n')}
      ${seriesSvg}
      ${playheadSvg}
    </svg>
    ${block.bindSandbox ? '<div class="sky-chart-scrub-hint" data-chart-scrub-hint>点击或横向拖动曲线，可直接反推上方实验台参数</div>' : '<div class="sky-chart-scrub-hint">移动鼠标悬停曲线，查看各序列实时交叉读数</div>'}
  </div>`;
}

function renderBarChart(block) {
  const items = block.bars || [];
  const hasNeg = items.some((b) => (b.value || 0) < 0);
  const maxVal = Math.max(1, ...items.map((b) => Math.abs(b.value || 0)));
  const rows = items
    .map((b) => {
      const v = Number(b.value || 0);
      const ratio = Math.max(0.03, Math.min(1, Math.abs(v) / maxVal));
      const trackHtml = hasNeg
        ? `<div class="sky-bar-track" style="position:relative;background:var(--surface);">
             <div style="position:absolute;left:50%;top:0;bottom:0;width:1px;background:var(--line-strong);"></div>
             <div class="sky-bar-fill" style="position:absolute;top:0;bottom:0;${v >= 0 ? `left:50%;width:${(ratio * 50).toFixed(2)}%;` : `right:50%;width:${(ratio * 50).toFixed(2)}%;`}transform:none;"></div>
           </div>`
        : `<div class="sky-bar-track"><div class="sky-bar-fill" style="transform:scaleX(${ratio.toFixed(4)});"></div></div>`;
      return `<div class="sky-bar-row" data-tone="${escHtml(b.tone || (v < 0 ? 'danger' : 'accent'))}">
        <div class="sky-bar-meta">
          <span class="sky-bar-label">${escHtml(b.label)}</span>
          <span class="sky-bar-val">${escHtml(b.display || b.value)}${escHtml(b.unit || '')}${b.note ? ` <span class="sky-bar-note">· ${escHtml(b.note)}</span>` : ''}</span>
        </div>
        ${trackHtml}
      </div>`;
    })
    .join('');
  return `<div class="sky-chart-wrap sky-bars-wrap">${rows}</div>`;
}

function renderWaterfallChart(block) {
  const items = block.bars || [];
  let cursor = 0;
  const spans = items.map((b) => {
    const start = Number.isFinite(b.start) ? b.start : cursor;
    const dur = Math.max(0.1, Number.isFinite(b.duration) ? b.duration : Math.abs(b.value || 1));
    cursor = start + dur;
    return { ...b, start, dur, end: start + dur };
  });
  const total = Math.max(1, ...spans.map((s) => s.end));
  const unit = block.xUnit || spans[0]?.unit || 'ms';
  const ticks = [0, 0.25, 0.5, 0.75, 1]
    .map((r) => `<span>${Math.round(total * r * 10) / 10}${escHtml(unit)}</span>`)
    .join('');
  const rows = spans
    .map((s) => {
      const leftPct = ((s.start / total) * 100).toFixed(2);
      const widthPct = Math.max(1.8, (s.dur / total) * 100).toFixed(2);
      return `<div class="sky-bar-row" data-tone="${escHtml(s.tone || 'accent')}">
        <div class="sky-bar-meta">
          <span class="sky-bar-label">${escHtml(s.label)}${s.note ? ` <span class="sky-bar-note">· ${escHtml(s.note)}</span>` : ''}</span>
          <span class="sky-bar-val">${escHtml(s.display || `${s.dur}${unit}`)} <span class="sky-bar-note">@ ${s.start}${escHtml(unit)}</span></span>
        </div>
        <div class="sky-bar-track" style="position:relative;height:12px;">
          <div class="sky-bar-fill" style="position:absolute;top:0;bottom:0;left:${leftPct}%;width:${widthPct}%;transform:none;border-radius:3px;"></div>
        </div>
      </div>`;
    })
    .join('');
  return `<div class="sky-chart-wrap sky-bars-wrap">
    <div style="display:flex;justify-content:space-between;font-family:var(--font-mono);font-size:10.5px;color:var(--muted);padding-bottom:6px;border-bottom:1px solid var(--line);">${ticks}</div>
    ${rows}
  </div>`;
}

function renderPhasesChart(block) {
  const items = block.bars || [];
  const total = Math.max(1, items.reduce((s, b) => s + Math.max(1, b.value || 0), 0));
  const segs = items
    .map((b) => {
      const pct = ((Math.max(1, b.value || 0) / total) * 100).toFixed(1);
      return `<div class="sky-phase-seg" data-tone="${escHtml(b.tone || 'accent')}" style="flex:${Math.max(1, b.value || 0)};" title="${escHtml(b.label)} (${pct}%)">
        <span>${escHtml(b.label)}</span>
      </div>`;
    })
    .join('');
  const details = items
    .map(
      (b) => `<div class="sky-phase-item" data-tone="${escHtml(b.tone || 'accent')}">
      <div class="sky-phase-title"><span class="sky-phase-dot"></span>${escHtml(b.label)} · ${escHtml(b.display || b.value)}${escHtml(b.unit || '')}</div>
      ${b.note ? `<div class="sky-phase-note">${renderInlineMd(b.note)}</div>` : ''}
    </div>`
    )
    .join('');
  return `<div class="sky-chart-wrap sky-phases-wrap">
    <div class="sky-phase-track">${segs}</div>
    <div class="sky-phase-grid">${details}</div>
  </div>`;
}

export function renderChart(block) {
  const inner =
    block.kind === 'bars'
      ? renderBarChart(block)
      : block.kind === 'phases'
      ? renderPhasesChart(block)
      : block.kind === 'waterfall'
      ? renderWaterfallChart(block)
      : renderCurveChart(block);
  return `<div class="sky-sec-head">
      <div>
        <h2 class="sky-sec-title">${escHtml(block.title || '机制与数据图')}</h2>
        ${block.caption ? `<p class="sky-sec-caption">${renderInlineMd(block.caption)}</p>` : ''}
      </div>
      <button type="button" class="sky-comment-trigger" data-comment-target="${escHtml(block.title || block.id)}">批注</button>
    </div>
    ${inner}`;
}

export function renderCases(block) {
  const targetSb = block.targetSandbox || '';
  const cards = (block.items || [])
    .map((c) => {
      const hasRes = Boolean(targetSb && (c.preset || c.fixPreset));
      const resBtns = hasRes
        ? `<div class="sky-case-btns">
            ${c.preset ? `<button type="button" class="sky-resonate-btn" data-resonate-sb="${escHtml(targetSb)}" data-resonate-set="${escHtml(c.preset)}">${escHtml(c.presetLabel || '在实验台复现')}</button>` : ''}
            ${c.fixPreset ? `<button type="button" class="sky-resonate-btn is-fix" data-resonate-sb="${escHtml(targetSb)}" data-resonate-set="${escHtml(c.fixPreset)}">${escHtml(c.fixLabel || '一键调回平衡')}</button>` : ''}
          </div>`
        : '';
      return `<article class="sky-case" data-tone="${escHtml(c.tone || 'neutral')}"${c.match ? ` data-case-match="${escHtml(c.match)}"` : ''}>
      <div class="sky-case-head">
        <span class="sky-case-title">${escHtml(c.title)}</span>
        ${c.metric ? `<span class="sky-case-metric">${escHtml(c.metric)}</span>` : ''}
      </div>
      ${c.symptom ? `<div class="sky-case-body">${renderInlineMd(c.symptom)}</div>` : ''}
      ${c.action ? `<div class="sky-case-action">${renderInlineMd(c.action)}</div>` : ''}
      ${resBtns}
    </article>`;
    })
    .join('');
  return `<div class="sky-sec-head">
      <div>
        <h2 class="sky-sec-title">${escHtml(block.title || '典型场景对照')}</h2>
        ${block.caption ? `<p class="sky-sec-caption">${renderInlineMd(block.caption)}</p>` : ''}
      </div>
      <button type="button" class="sky-comment-trigger" data-comment-target="${escHtml(block.title || block.id)}">批注</button>
    </div>
    <div class="sky-cases-grid" data-count="${(block.items || []).length}"${targetSb ? ` data-cases-target="${escHtml(targetSb)}"` : ''}>${cards}</div>`;
}

export function renderMockup(block) {
  const device = block.device || 'desktop';
  const frame = block.frame || 'card';
  const states = block.states || [];
  const tabsHtml =
    states.length > 1
      ? `<div class="sky-seg" data-seg data-mock-seg="${escHtml(block.id)}" role="group" aria-label="交互状态预览">
          <span class="sky-seg-thumb" data-seg-thumb aria-hidden="true"></span>
          ${states
            .map(
              (s, idx) =>
                `<button type="button" data-mock-tab="${idx}" aria-pressed="${idx === 0 ? 'true' : 'false'}">${escHtml(s.tab || `状态 ${idx + 1}`)}</button>`
            )
            .join('')}
        </div>`
      : '';

  const panesHtml = states
    .map((s, idx) => {
      const itemsHtml = (s.rows || [])
        .map(
          (r) => `<div class="sky-mock-row">
          <span>${renderInlineMd(r.label)}</span>
          <span class="sky-mock-pill" data-tone="${escHtml(r.tone || 'neutral')}">${escHtml(r.value || '')}</span>
        </div>`
        )
        .join('');
      const pin1 = (s.pins || [])[0] ? `<span class="sky-pin-inline" title="${escHtml(s.pins[0].title)}">${escHtml(s.pins[0].badge)}</span>` : '';
      const pin2 = (s.pins || [])[1] ? `<span class="sky-pin-inline" title="${escHtml(s.pins[1].title)}">${escHtml(s.pins[1].badge)}</span>` : '';
      const menuHtml = (s.menu || []).length
        ? `<div class="sky-mock-popover" role="menu">
            ${s.menu
              .map(
                (m, mi) => `<button type="button" class="sky-mock-menu-item${m.active ? ' is-active' : ''}" data-mock-action="${escHtml(m.label)}">
                <span>${escHtml(m.label)}</span>
                <span style="display:inline-flex;align-items:center;gap:6px;">
                  ${m.hint ? `<span class="sky-mock-menu-hint">${escHtml(m.hint)}</span>` : ''}
                  ${(m.active || (mi === 0 && !s.menu.some((x) => x.active))) && pin2 ? pin2 : ''}
                </span>
              </button>`
              )
              .join('')}
          </div>`
        : '';
      const actionsHtml = (s.actions || [])
        .map((rawAct, ai) => {
          const [label, gotoIdx] = rawAct.split('->').map((x) => x.trim());
          const gotoAttr = gotoIdx !== undefined && gotoIdx !== '' ? ` data-mock-goto="${escHtml(gotoIdx)}"` : '';
          return `<button type="button" class="sky-btn${ai === 0 ? ' sky-btn-primary' : ''}" data-mock-action="${escHtml(label)}"${gotoAttr}>${escHtml(label)}${ai === 0 && pin1 ? ` ${pin1}` : ''}</button>`;
        })
        .join('');
      const pinsHtml = (s.pins || []).length
        ? `<div class="sky-pin-list">
            ${s.pins
              .map(
                (p) => `<div class="sky-pin-item">
                <span class="sky-pin-badge">${escHtml(p.badge)}</span>
                <div style="flex:1;"><strong>${escHtml(p.title)}</strong>${p.detail ? `<span> — ${renderInlineMd(p.detail)}</span>` : ''}${p.jumpRef ? ` <button type="button" class="sky-pin-jump" data-call-jump="${escHtml(p.jumpRef)}">看背后代码 →</button>` : ''}</div>
              </div>`
              )
              .join('')}
          </div>`
        : '';

      if (frame === 'composer') {
        return `<div class="sky-mock-pane sky-mock-composer${idx === 0 ? ' is-active' : ''}" data-mock-pane="${idx}">
          ${s.to ? `<div class="sky-comp-field"><span class="sky-comp-lbl">收件人</span><span class="sky-comp-chip">${escHtml(s.to)}</span></div>` : ''}
          ${s.subject ? `<div class="sky-comp-field"><span class="sky-comp-lbl">主题</span><strong>${escHtml(s.subject)}</strong></div>` : ''}
          ${s.headline ? `<div class="sky-mock-headline" style="margin-top:10px;">${renderInlineMd(s.headline)}</div>` : ''}
          ${s.body ? `<p class="sky-mock-desc">${renderInlineMd(s.body)}</p>` : ''}
          ${itemsHtml ? `<div class="sky-mock-list">${itemsHtml}</div>` : ''}
          <div class="sky-comp-footer">
            ${menuHtml}
            ${actionsHtml ? `<div class="sky-mock-actions">${actionsHtml}</div>` : ''}
          </div>
          ${pinsHtml}
        </div>`;
      }

      if (frame === 'terminal') {
        const termLines = (s.rows || [])
          .map(
            (r) => `<div class="sky-term-line" data-tone="${escHtml(r.tone || 'neutral')}">
            <span class="sky-term-prompt">${r.tone === 'accent' ? '$' : r.tone === 'ok' ? '✓' : '·'}</span>
            <span>${escHtml(r.label)}</span>
            ${r.value ? `<span class="sky-term-val">${escHtml(r.value)}</span>` : ''}
          </div>`
          )
          .join('');
        return `<div class="sky-mock-pane sky-mock-term${idx === 0 ? ' is-active' : ''}" data-mock-pane="${idx}">
          ${s.headline ? `<div class="sky-term-head">${escHtml(s.headline)}</div>` : ''}
          ${termLines}
          ${actionsHtml ? `<div class="sky-mock-actions" style="margin-top:12px;">${actionsHtml}</div>` : ''}
          ${pinsHtml}
        </div>`;
      }

      return `<div class="sky-mock-pane${idx === 0 ? ' is-active' : ''}" data-mock-pane="${idx}">
        ${s.headline ? `<div class="sky-mock-headline">${renderInlineMd(s.headline)}</div>` : ''}
        ${s.body ? `<p class="sky-mock-desc">${renderInlineMd(s.body)}</p>` : ''}
        ${itemsHtml ? `<div class="sky-mock-list">${itemsHtml}</div>` : ''}
        ${menuHtml}
        ${actionsHtml ? `<div class="sky-mock-actions">${actionsHtml}</div>` : ''}
        ${pinsHtml}
      </div>`;
    })
    .join('');

  return `<div class="sky-sec-head">
      <div>
        <h2 class="sky-sec-title">${escHtml(block.title || '界面交互原型')}</h2>
        ${block.caption ? `<p class="sky-sec-caption">${renderInlineMd(block.caption)}</p>` : ''}
      </div>
      ${tabsHtml}
    </div>
    <div class="sky-mock-device" data-device="${escHtml(device)}" data-frame="${escHtml(frame)}" data-mockup-root="${escHtml(block.id)}">
      <div class="sky-mock-chrome">
        <span class="sky-mock-dots"><i></i><i></i><i></i></span>
        <span class="sky-mock-bar-title">${escHtml(block.windowTitle || block.title || '原型预览')}</span>
        <span class="sky-mock-live-tag" data-mock-feedback></span>
      </div>
      <div class="sky-mock-stage">${panesHtml}</div>
    </div>`;
}
