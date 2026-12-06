/**
 * Deterministic Auto-Layout SVG Topology Engine.
 * Supports 10 diagram types with zero-overlap geometry, pill-backed verb edges,
 * upstream/downstream reachability metadata, step replay, and diagnosis.
 */
import { escHtml, renderInlineMd } from './blocks.mjs';

function truncLabel(str, maxVisual = 22) {
  let acc = 0;
  let out = '';
  for (const ch of String(str || '')) {
    const w = /[\u3000-\u9fff\uff00-\uffef]/.test(ch) ? 2 : 1;
    if (acc + w > maxVisual) return out + '…';
    acc += w;
    out += ch;
  }
  return out;
}

function layoutLayered(block) {
  const nodes = block.nodes || [];
  const groups = [];
  const groupMap = new Map();
  for (const n of nodes) {
    const g = n.group || '核心';
    if (!groupMap.has(g)) {
      groupMap.set(g, []);
      groups.push(g);
    }
    groupMap.get(g).push(n);
  }

  const isHorizontal = ['flow', 'pipeline', 'timeline'].includes(block.kind);
  const nodeW = 166;
  const nodeH = 58;
  const gapX = 116;
  const gapY = 64;
  const padX = 44;
  const padY = 48;

  const pos = new Map();
  const lanes = [];
  let width = 760;
  let height = 320;

  if (isHorizontal && groups.length <= 1) {
    // Linear horizontal flow with wrapping at 4 per row
    const cols = Math.min(4, Math.max(1, nodes.length));
    const rows = Math.ceil(nodes.length / cols);
    width = Math.max(680, padX * 2 + cols * nodeW + (cols - 1) * gapX);
    height = Math.max(220, padY * 2 + rows * nodeH + (rows - 1) * (gapY + 24));
    nodes.forEach((n, idx) => {
      const r = Math.floor(idx / cols);
      const c = r % 2 === 0 ? idx % cols : cols - 1 - (idx % cols);
      const x = padX + c * (nodeW + gapX);
      const y = padY + r * (nodeH + gapY + 24);
      pos.set(n.id, { x, y, w: nodeW, h: nodeH, cx: x + nodeW / 2, cy: y + nodeH / 2 });
    });
  } else if (block.kind === 'sequence') {
    const cols = Math.max(1, nodes.length);
    const colGap = 190;
    width = Math.max(680, padX * 2 + (cols - 1) * colGap + nodeW);
    const edges = block.edges || [];
    const rowH = 56;
    height = Math.max(280, padY + nodeH + 40 + Math.max(2, edges.length) * rowH + 36);
    nodes.forEach((n, idx) => {
      const x = padX + idx * colGap;
      const y = 26;
      pos.set(n.id, { x, y, w: nodeW, h: 48, cx: x + nodeW / 2, cy: y + 24, lifelineBottom: height - 22 });
    });
  } else if (block.kind === 'state-machine' || block.kind === 'mindmap') {
    const count = Math.max(1, nodes.length);
    width = 860;
    height = count <= 4 ? 340 : 420;
    const cx0 = width / 2;
    const cy0 = height / 2;
    const rx = Math.min(310, width * 0.36);
    const ry = Math.min(135, height * 0.34);
    nodes.forEach((n, idx) => {
      let cx, cy;
      if (block.kind === 'mindmap' && idx === 0) {
        cx = cx0;
        cy = cy0;
      } else {
        const total = block.kind === 'mindmap' ? Math.max(1, count - 1) : count;
        const i = block.kind === 'mindmap' ? idx - 1 : idx;
        const ang = -Math.PI / 2 + (2 * Math.PI * i) / total;
        cx = cx0 + Math.cos(ang) * rx;
        cy = cy0 + Math.sin(ang) * ry;
      }
      pos.set(n.id, { x: cx - nodeW / 2, y: cy - nodeH / 2, w: nodeW, h: nodeH, cx, cy });
    });
  } else {
    // Grouped layered architecture / layered / erd / matrix
    const maxPerGroup = Math.max(1, ...groups.map((g) => groupMap.get(g).length));
    const laneH = nodeH + 62;
    const laneGap = 54;
    const maxRowW = padX * 2 + maxPerGroup * nodeW + (maxPerGroup - 1) * gapX;
    width = Math.max(820, maxRowW + 40);
    height = padY + groups.length * laneH + (groups.length - 1) * laneGap + 28;

    groups.forEach((g, gi) => {
      const items = groupMap.get(g);
      const laneY = padY - 12 + gi * (laneH + laneGap);
      lanes.push({ label: g, x: 18, y: laneY, w: width - 36, h: laneH });
      const rowTotalW = items.length * nodeW + (items.length - 1) * gapX;
      const startX = (width - rowTotalW) / 2;
      const ny = laneY + 34;
      items.forEach((n, ni) => {
        const x = startX + ni * (nodeW + gapX);
        pos.set(n.id, { x, y: ny, w: nodeW, h: nodeH, cx: x + nodeW / 2, cy: ny + nodeH / 2 });
      });
    });
  }

  return { width, height, pos, lanes };
}

function buildEdgePath(block, edge, idx, pos, pairCounts) {
  const a = pos.get(edge.from);
  const b = pos.get(edge.to);
  if (!a || !b) return null;

  if (block.kind === 'sequence') {
    const y = 104 + idx * 54;
    const dir = b.cx >= a.cx ? 1 : -1;
    const x1 = a.cx + dir * 4;
    const x2 = b.cx - dir * 8;
    return { d: `M ${x1} ${y} L ${x2} ${y}`, mx: (x1 + x2) / 2, my: y - 10 };
  }

  // Self-loop
  if (edge.from === edge.to) {
    const x = a.x + a.w;
    const y = a.cy;
    return {
      d: `M ${x} ${y - 10} C ${x + 48} ${y - 38}, ${x + 48} ${y + 38}, ${x} ${y + 10}`,
      mx: x + 44,
      my: y,
    };
  }

  const pairKey = [edge.from, edge.to].sort().join('::');
  const seen = pairCounts.get(pairKey) || 0;
  pairCounts.set(pairKey, seen + 1);
  const curveOffset = seen === 0 ? 0 : (seen % 2 === 1 ? 26 : -26);

  const dx = b.cx - a.cx;
  const dy = b.cy - a.cy;

  if (Math.abs(dy) > 28) {
    // Vertical connection between layers — place verb pill cleanly in inter-lane corridor
    const down = dy > 0;
    const x1 = a.cx + curveOffset * 0.45;
    const y1 = down ? a.y + a.h : a.y;
    const x2 = b.cx + curveOffset * 0.45;
    const y2 = down ? b.y - 4 : b.y + b.h + 4;
    const midY = (y1 + y2) / 2;
    // Keep pill strictly in open gap right below source box or above target box to avoid crossing middle lanes
    const spanLayers = Math.abs(y2 - y1);
    const pillY = spanLayers > 130 ? (down ? y1 + 22 : y1 - 22) : midY;
    const pillX = spanLayers > 130 ? (x1 * 0.72 + x2 * 0.28) : ((x1 + x2) / 2 + curveOffset);
    const d = `M ${x1} ${y1} C ${x1} ${midY}, ${x2} ${midY}, ${x2} ${y2}`;
    return { d, mx: pillX, my: pillY };
  } else {
    // Same-row horizontal connection: keep pill in clear gap or clean top arch
    const right = dx >= 0;
    const x1 = right ? a.x + a.w : a.x;
    const y1 = a.cy;
    const x2 = right ? b.x - 4 : b.x + b.w + 4;
    const y2 = b.cy;
    const span = Math.abs(x2 - x1);
    const mx = (x1 + x2) / 2;
    if (span > 160) {
      // Jumps across intermediate nodes: arc cleanly above the lane nodes
      const archY = Math.min(a.y, b.y) - 20;
      const d = `M ${a.cx} ${a.y} Q ${mx} ${archY - 14} ${b.cx} ${b.y - 4}`;
      return { d, mx, my: archY - 2 };
    }
    const d = `M ${x1} ${y1} L ${x2} ${y2}`;
    return { d, mx, my: y1 - 14 };
  }
}

export function renderTopology(block) {
  const { width, height, pos, lanes } = layoutLayered(block);
  const markerId = `arrow_${escHtml(block.id)}`;
  const markerActiveId = `arrow_act_${escHtml(block.id)}`;

  const lanesSvg = lanes
    .map(
      (l) => `<g class="sky-lane">
      <rect x="${l.x}" y="${l.y}" width="${l.w}" height="${l.h}" rx="4" fill="var(--surface)" fill-opacity="0.55" stroke="var(--line)" stroke-width="0.8"/>
      <text x="${l.x + 12}" y="${l.y + 18}" font-size="11" font-weight="600" fill="var(--muted)">${escHtml(l.label)}</text>
    </g>`
    )
    .join('\n');

  const lifelinesSvg =
    block.kind === 'sequence'
      ? (block.nodes || [])
          .map((n) => {
            const p = pos.get(n.id);
            return `<line x1="${p.cx}" y1="${p.y + p.h}" x2="${p.cx}" y2="${p.lifelineBottom}" stroke="var(--line-strong)" stroke-dasharray="4 4" stroke-width="1"/>`;
          })
          .join('\n')
      : '';

  const pairCounts = new Map();
  const edgesSvg = (block.edges || [])
    .map((e, idx) => {
      const geom = buildEdgePath(block, e, idx, pos, pairCounts);
      if (!geom) return '';
      const verb = truncLabel(e.verb || '', 16);
      let visW = 0;
      for (const ch of verb) visW += /[\u3000-\u9fff\uff00-\uffef]/.test(ch) ? 11.5 : 6.4;
      const pillW = Math.max(38, Math.round(visW + 12));
      const pill = verb
        ? `<rect class="sky-edge-pill" x="${(geom.mx - pillW / 2).toFixed(1)}" y="${(geom.my - 10).toFixed(1)}" width="${pillW.toFixed(1)}" height="19" rx="3"/>
           <text class="sky-edge-text" x="${geom.mx.toFixed(1)}" y="${(geom.my + 3).toFixed(1)}" text-anchor="middle">${escHtml(verb)}</text>`
        : '';
      return `<g class="sky-edge" data-edge="${escHtml(e.from)}->${escHtml(e.to)}" data-from="${escHtml(e.from)}" data-to="${escHtml(e.to)}" data-kind="${escHtml(e.kind || 'sync')}">
        <path d="${geom.d}" marker-end="url(#${markerId})"/>
        ${pill}
      </g>`;
    })
    .join('\n');

  const nodesSvg = (block.nodes || [])
    .map((n) => {
      const p = pos.get(n.id);
      if (!p) return '';
      const title = truncLabel(n.label, 20);
      const sub = truncLabel(n.badge || n.detail || '', 24);
      return `<g class="sky-node" data-node-id="${escHtml(n.id)}" data-role="${escHtml(n.role || 'core')}" tabindex="0" role="button" aria-label="${escHtml(n.label)}">
        <rect class="sky-node-box" x="${p.x}" y="${p.y}" width="${p.w}" height="${p.h}" rx="5"/>
        <text x="${p.cx}" y="${p.y + (sub ? 25 : 33)}" text-anchor="middle" font-size="13" font-weight="600" fill="var(--ink)">${escHtml(title)}</text>
        ${sub ? `<text x="${p.cx}" y="${p.y + 44}" text-anchor="middle" font-size="10.5" fill="var(--muted)">${escHtml(sub)}</text>` : ''}
      </g>`;
    })
    .join('\n');

  const steps = block.steps || [];
  const stepBar = steps.length
    ? `<div class="sky-topo-bar">
        <div class="sky-step-strip">
          <button type="button" class="sky-btn" data-topo-prev aria-label="上一步" title="上一步">‹</button>
          <button type="button" class="sky-btn sky-btn-primary" data-topo-play>回放</button>
          <button type="button" class="sky-btn" data-topo-next aria-label="下一步" title="下一步">›</button>
          <button type="button" class="sky-btn sky-btn-ghost is-hidden" data-topo-reset>显示全景</button>
        </div>
        <div class="sky-step-strip">
          ${steps
            .map(
              (s, idx) =>
                `<button type="button" class="sky-step-dot" data-topo-step="${idx}">${idx + 1}. ${escHtml(s.title)}</button>`
            )
            .join('')}
        </div>
      </div>`
    : `<div class="sky-topo-bar">
        <span style="font-size:12.5px;color:var(--muted);">轻点节点聚焦上下游链路</span>
        <button type="button" class="sky-btn sky-btn-ghost is-hidden" data-topo-reset>显示全景</button>
      </div>`;

  const diagHtml = (block.diagnosis || []).length
    ? `<div class="sky-diag-list">
        ${block.diagnosis
          .map(
            (d) => `<div class="sky-diag" data-level="${escHtml(d.level || 'info')}">
          <strong>${escHtml(d.title)}</strong>
          <span>${renderInlineMd(d.detail)}</span>
        </div>`
          )
          .join('')}
      </div>`
    : '';

  const payload = escHtml(
    JSON.stringify({
      id: block.id,
      nodes: block.nodes || [],
      edges: block.edges || [],
      steps,
    })
  );

  return `<div class="sky-sec-head">
      <div>
        <h2 class="sky-sec-title">${escHtml(block.title || '结构拓扑')}</h2>
        ${block.caption ? `<p class="sky-sec-caption">${renderInlineMd(block.caption)}</p>` : ''}
      </div>
      <button type="button" class="sky-comment-trigger" data-comment-target="${escHtml(block.title || block.id)}">批注此图</button>
    </div>
    <div class="sky-topo-wrap" data-topology="${escHtml(block.id)}" data-topo-json="${payload}">
      <div class="sky-topo-stage">
        <svg class="sky-topo-svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" role="img" aria-label="${escHtml(block.title || '结构图')}">
          <defs>
            <marker id="${markerId}" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
              <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--muted)"/>
            </marker>
            <marker id="${markerActiveId}" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
              <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--accent)"/>
            </marker>
          </defs>
          ${lanesSvg}
          ${lifelinesSvg}
          ${edgesSvg}
          ${nodesSvg}
        </svg>
      </div>
      ${stepBar}
      <div class="sky-collapse is-closed" data-topo-inspector-wrap>
        <div class="sky-collapse-inner">
          <div class="sky-topo-inspector-inner" data-topo-inspector></div>
        </div>
      </div>
      ${diagHtml}
    </div>`;
}
