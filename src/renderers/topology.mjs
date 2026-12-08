/**
 * Semantic SVG Topology & Numbered Sequence Engine (Archify × visual-explainer × answer-me-with-html).
 * - Shape = Meaning: Cylinder for DB/Store, Slotted Queue for WAL/Buffer, Chamfered Hex for FSM/Security, Pill for Entry
 * - Architectural 45° Dimension Rails (ve-dim style)
 * - Numbered Sequence Diagram with inline State Note boxes
 * - Interactive Zoom / Pan / Fit + A→B Route Probe + Live Moving Flow Particles along exact SVG paths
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

function layoutTopology(block) {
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

  const isHorizontal = ['flow', 'pipeline'].includes(block.kind);
  const nodeW = 168;
  const nodeH = 60;
  const gapX = 118;
  const gapY = 66;
  const padX = 44;
  const padY = 48;

  const pos = new Map();
  const lanes = [];
  const extras = { rulerTicks: [], matrixAxes: null };
  let width = 820;
  let height = 340;

  if (block.kind === 'sequence') {
    const cols = Math.max(1, nodes.length);
    const seqNodeW = cols >= 4 ? 148 : 168;
    const colGap = cols === 2 ? 360 : cols === 3 ? 250 : 196;
    const contentW = (cols - 1) * colGap + seqNodeW;
    width = Math.max(cols === 2 ? 720 : 760, padX * 2 + contentW + 48);
    const startX = Math.round((width - contentW) / 2);
    const edges = block.edges || [];
    const rowH = 54;
    height = Math.max(220, 24 + 46 + 26 + Math.max(2, edges.length) * rowH + 20);
    nodes.forEach((n, idx) => {
      const x = startX + idx * colGap;
      const y = 24;
      pos.set(n.id, { x, y, w: seqNodeW, h: 46, cx: x + seqNodeW / 2, cy: y + 23, lifelineBottom: height - 16 });
    });
  } else if (block.kind === 'erd') {
    // Tight auto-fit Entity-Relationship Table Cards (scales crisply inside 6-col Bento half-cards!)
    const cols = Math.min(3, Math.max(1, nodes.length));
    const erdW = 210;
    const erdGapX = 96;
    const erdGapY = 54;
    const erdPadX = 28;
    const erdPadY = 28;
    const rowsCount = Math.ceil(nodes.length / cols);
    width = Math.max(480, erdPadX * 2 + cols * erdW + (cols - 1) * erdGapX);
    const rowHeights = Array.from({ length: rowsCount }, () => 92);
    nodes.forEach((n, idx) => {
      const r = Math.floor(idx / cols);
      const fCount = Math.min(6, (n.fields || []).length);
      const cardH = Math.max(82, 42 + fCount * 24 + 12);
      rowHeights[r] = Math.max(rowHeights[r], cardH);
    });
    let curY = erdPadY;
    for (let r = 0; r < rowsCount; r++) {
      const slice = nodes.slice(r * cols, (r + 1) * cols);
      const rowW = slice.length * erdW + (slice.length - 1) * erdGapX;
      const startX = Math.round((width - rowW) / 2);
      slice.forEach((n, ci) => {
        const fCount = Math.min(6, (n.fields || []).length);
        const h = Math.max(82, 42 + fCount * 24 + 12);
        const x = startX + ci * (erdW + erdGapX);
        pos.set(n.id, { x, y: curY, w: erdW, h, cx: x + erdW / 2, cy: curY + h / 2, isErd: true });
      });
      curY += rowHeights[r] + erdGapY;
    }
    height = Math.max(190, curY - erdGapY + erdPadY);
  } else if (block.kind === 'matrix') {
    // True 2x2 / NxM Quadrant Grid Matrix!
    const maxCol = Math.max(2, ...nodes.map((n) => (Number.isFinite(n.col) ? n.col : 2)));
    const maxRow = Math.max(2, ...nodes.map((n) => (Number.isFinite(n.row) ? n.row : 2)));
    const cellW = 240;
    const cellH = 128;
    width = Math.max(580, padX * 2 + maxCol * cellW + 24);
    height = Math.max(300, padY * 2 + maxRow * cellH + 24);
    extras.matrixAxes = { x0: padX + 12, y0: padY + 8, w: maxCol * cellW, h: maxRow * cellH, cols: maxCol, rows: maxRow };
    const buckets = new Map();
    nodes.forEach((n, idx) => {
      const c = Number.isFinite(n.col) ? Math.max(1, n.col) - 1 : idx % maxCol;
      const r = Number.isFinite(n.row) ? Math.max(1, n.row) - 1 : Math.floor(idx / maxCol) % maxRow;
      const key = `${c}:${r}`;
      const list = buckets.get(key) || [];
      list.push(n);
      buckets.set(key, list);
    });
    for (const [key, list] of buckets.entries()) {
      const [c, r] = key.split(':').map(Number);
      const cellX = extras.matrixAxes.x0 + c * cellW;
      const cellY = extras.matrixAxes.y0 + r * cellH;
      const itemW = Math.min(184, cellW - 28);
      const itemH = list.length > 1 ? 48 : 58;
      list.forEach((n, bi) => {
        const x = cellX + Math.round((cellW - itemW) / 2);
        const y = cellY + 18 + bi * (itemH + 10);
        pos.set(n.id, { x, y, w: itemW, h: itemH, cx: x + itemW / 2, cy: y + itemH / 2 });
      });
    }
  } else if (block.kind === 'timeline') {
    // Tight auto-fit Horizontal Gantt / Roadmap Timeline with Clean Integer Ticks & Tinted Bars!
    const items = nodes.map((n, idx) => {
      const st = Number.isFinite(n.start) ? n.start : idx * 2;
      const dur = Number.isFinite(n.duration) && n.duration > 0 ? n.duration : 2.5;
      return { n, st, dur };
    });
    const minT = Math.min(0, ...items.map((x) => x.st));
    const maxT = Math.max(4, ...items.map((x) => x.st + x.dur));
    const tlPadX = 24;
    const labelColW = 136;
    width = 600;
    const trackX = tlPadX + labelColW;
    const trackW = width - trackX - tlPadX;
    const rowH = 56;
    height = Math.max(195, 58 + items.length * rowH + 16);
    const span = Math.max(1, maxT - minT);
    // Clean integer / nice-step ruler ticks (no ugly T1.6 / T3.2!)
    const rawStep = span / 4;
    const mag = Math.pow(10, Math.floor(Math.log10(rawStep)));
    const norm = rawStep / mag;
    const niceStep = (norm <= 1.2 ? 1 : norm <= 2.5 ? 2 : norm <= 5.5 ? 5 : 10) * mag;
    const ticks = [minT];
    for (let v = Math.ceil(minT / niceStep) * niceStep; v < maxT - niceStep * 0.2; v += niceStep) {
      const r = Math.round(v * 100) / 100;
      if (r > minT) ticks.push(r);
    }
    ticks.push(maxT);
    for (const v of ticks) {
      const tx = trackX + ((v - minT) / span) * trackW;
      extras.rulerTicks.push({ x: tx, label: `T${v}` });
    }
    const barTones = ['accent', 'ok', 'warn', 'accent', 'ok'];
    items.forEach(({ n, st, dur }, idx) => {
      const bx = trackX + ((st - minT) / span) * trackW;
      const bw = Math.max(76, (dur / span) * trackW);
      const by = 54 + idx * rowH;
      const finalW = Math.min(bw, width - tlPadX - bx);
      pos.set(n.id, {
        x: bx, y: by, w: finalW, h: 36,
        cx: bx + finalW / 2, cy: by + 18,
        isTimeline: true, rowLabelX: tlPadX,
        barTone: barTones[idx % barTones.length],
      });
    });
  } else if (isHorizontal && groups.length <= 1) {
    const cols = Math.min(4, Math.max(1, nodes.length));
    const rows = Math.ceil(nodes.length / cols);
    width = Math.max(720, padX * 2 + cols * nodeW + (cols - 1) * gapX);
    height = Math.max(240, padY * 2 + rows * nodeH + (rows - 1) * (gapY + 26));
    nodes.forEach((n, idx) => {
      const r = Math.floor(idx / cols);
      const c = r % 2 === 0 ? idx % cols : cols - 1 - (idx % cols);
      const x = padX + c * (nodeW + gapX);
      const y = padY + r * (nodeH + gapY + 26);
      pos.set(n.id, { x, y, w: nodeW, h: nodeH, cx: x + nodeW / 2, cy: y + nodeH / 2 });
    });
  } else if (block.kind === 'state-machine') {
    // Planar BFS topological layering (eliminates 3-way circular chord crossings!)
    const rankMap = new Map();
    const adj = new Map();
    for (const n of nodes) adj.set(n.id, []);
    for (const e of block.edges || []) {
      if (adj.has(e.from)) adj.get(e.from).push(e.to);
    }
    const startId = nodes[0]?.id;
    if (startId) {
      rankMap.set(startId, 0);
      const q = [startId];
      while (q.length) {
        const u = q.shift();
        const r = rankMap.get(u);
        for (const v of adj.get(u) || []) {
          if (!rankMap.has(v)) {
            rankMap.set(v, r + 1);
            q.push(v);
          }
        }
      }
    }
    for (const n of nodes) {
      if (!rankMap.has(n.id)) rankMap.set(n.id, 1);
    }
    const maxRank = Math.max(0, ...rankMap.values());
    const layers = Array.from({ length: maxRank + 1 }, () => []);
    for (const n of nodes) layers[rankMap.get(n.id)].push(n);
    const maxCols = Math.max(1, ...layers.map((l) => l.length));
    const smGapX = 160;
    const smGapY = 74;
    width = Math.max(920, 140 + maxCols * nodeW + (maxCols - 1) * smGapX + 160);
    height = 38 + layers.length * nodeH + (layers.length - 1) * smGapY + 38;
    layers.forEach((layer, ri) => {
      const rowW = layer.length * nodeW + (layer.length - 1) * smGapX;
      const sx = Math.round((width - rowW) / 2);
      const y = 32 + ri * (nodeH + smGapY);
      layer.forEach((n, ci) => {
        const x = sx + ci * (nodeW + smGapX);
        pos.set(n.id, { x, y, w: nodeW, h: nodeH, cx: x + nodeW / 2, cy: y + nodeH / 2, rank: ri });
      });
    });
  } else if (block.kind === 'mindmap') {
    // Hierarchical BFS multi-ring radial tree (zero flat-ring collision!)
    const rootId = nodes[0]?.id;
    const depthMap = new Map();
    const childrenMap = new Map();
    for (const n of nodes) childrenMap.set(n.id, []);
    for (const e of block.edges || []) {
      if (childrenMap.has(e.from) && e.to !== rootId) childrenMap.get(e.from).push(e.to);
    }
    if (rootId) {
      depthMap.set(rootId, 0);
      const q = [rootId];
      while (q.length) {
        const u = q.shift();
        const d = depthMap.get(u);
        for (const v of childrenMap.get(u) || []) {
          if (!depthMap.has(v)) { depthMap.set(v, d + 1); q.push(v); }
        }
      }
    }
    for (const n of nodes) if (!depthMap.has(n.id)) depthMap.set(n.id, 1);
    const maxDepth = Math.max(1, ...depthMap.values());
    width = maxDepth >= 2 ? 1040 : 880;
    height = maxDepth >= 2 ? 560 : 420;
    const cx0 = width / 2;
    const cy0 = height / 2;
    const rings = Array.from({ length: maxDepth + 1 }, () => []);
    for (const n of nodes) rings[depthMap.get(n.id)].push(n);
    rings.forEach((ringNodes, d) => {
      if (d === 0) {
        const n = ringNodes[0];
        if (n) pos.set(n.id, { x: cx0 - nodeW / 2, y: cy0 - nodeH / 2, w: nodeW, h: nodeH, cx: cx0, cy: cy0 });
        return;
      }
      const rx = Math.min(width * 0.41, 210 * d);
      const ry = Math.min(height * 0.40, 128 * d);
      const total = Math.max(1, ringNodes.length);
      ringNodes.forEach((n, idx) => {
        const ang = -Math.PI / 2 + (2 * Math.PI * idx) / total + (d % 2 === 0 ? Math.PI / total : 0);
        const cx = cx0 + Math.cos(ang) * rx;
        const cy = cy0 + Math.sin(ang) * ry;
        pos.set(n.id, { x: cx - nodeW / 2, y: cy - nodeH / 2, w: nodeW, h: nodeH, cx, cy });
      });
    });
  } else {
    const maxPerGroup = Math.max(1, ...groups.map((g) => groupMap.get(g).length));
    const laneH = nodeH + 64;
    const laneGap = 56;
    const maxRowW = padX * 2 + maxPerGroup * nodeW + (maxPerGroup - 1) * gapX;
    width = Math.max(840, maxRowW + 44);
    height = padY + groups.length * laneH + (groups.length - 1) * laneGap + 44;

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

  return { width, height, pos, lanes, extras };
}

function buildEdgePath(block, edge, idx, pos, pairCounts, canvasWidth = 840, backEdgeTracker = { count: 0 }) {
  const a = pos.get(edge.from);
  const b = pos.get(edge.to);
  if (!a || !b) return null;

  if (block.kind === 'sequence') {
    const y = 104 + idx * 54;
    // Proper self-call loop arrow when from === to!
    if (edge.from === edge.to) {
      const x = a.cx + 4;
      const d = `M ${x} ${y - 8} L ${x + 44} ${y - 8} L ${x + 44} ${y + 14} L ${x + 4} ${y + 14}`;
      return { d, mx: x + 48, my: y - 16, seqNum: idx + 1, seqY: y + 6 };
    }
    const dir = b.cx >= a.cx ? 1 : -1;
    const x1 = a.cx + dir * 4;
    const x2 = b.cx - dir * 8;
    return { d: `M ${x1} ${y} L ${x2} ${y}`, mx: (x1 + x2) / 2, my: y - 12, seqNum: idx + 1, seqY: y };
  }

  if (edge.from === edge.to) {
    const x = a.x + a.w;
    const y = a.cy;
    return {
      d: `M ${x} ${y - 10} C ${x + 52} ${y - 38}, ${x + 52} ${y + 38}, ${x} ${y + 10}`,
      mx: x + 48,
      my: y,
    };
  }

  // Independent staggered right-side gutters for state-machine back-edges so 2+ back-edges NEVER collide!
  if (block.kind === 'state-machine' && a.rank !== undefined && b.rank !== undefined && a.rank > b.rank + 1) {
    const slot = backEdgeTracker.count++;
    const gutterX = canvasWidth - 36 - slot * 22;
    const x1 = a.x + a.w;
    const y1 = a.cy;
    const x2 = b.x + b.w + 4;
    const y2 = b.cy;
    const d = `M ${x1} ${y1} C ${gutterX + 10} ${y1}, ${gutterX + 10} ${y2}, ${x2} ${y2}`;
    return { d, mx: gutterX - 24, my: (y1 + y2) / 2 + (slot % 2 === 0 ? -12 : 12) };
  }

  if (block.kind === 'timeline') {
    // Crisp orthogonal Gantt dependency step from end of bar A down to start of bar B
    const x1 = a.x + a.w;
    const y1 = a.cy;
    const x2 = b.x - 4;
    const y2 = b.cy;
    const dropX = Math.max(x1 - 14, Math.min(x1 + 10, x2 - 8));
    const d = `M ${x1} ${y1} L ${dropX + 12} ${y1} L ${dropX + 12} ${y2} L ${x2} ${y2}`;
    return { d, mx: dropX - 18, my: (y1 + y2) / 2 };
  }

  if (block.kind === 'erd' && Math.abs(a.y - b.y) < 20) {
    // Clean horizontal ERD relationship line between side-by-side entity cards
    const right = b.cx >= a.cx;
    const x1 = right ? a.x + a.w : a.x;
    const x2 = right ? b.x - 4 : b.x + b.w + 4;
    const y = Math.min(a.y + a.h, b.y + b.h) - 34;
    return { d: `M ${x1} ${y} L ${x2} ${y}`, mx: (x1 + x2) / 2, my: y - 14 };
  }

  const pairKey = [edge.from, edge.to].sort().join('::');
  const seen = pairCounts.get(pairKey) || 0;
  pairCounts.set(pairKey, seen + 1);
  const curveOffset = seen === 0 ? 0 : (seen % 2 === 1 ? 26 : -26);
  const dx = b.cx - a.cx;
  const dy = b.cy - a.cy;

  if (Math.abs(dy) > 28) {
    const down = dy > 0;
    const x1 = a.cx + curveOffset * 0.45;
    const y1 = down ? a.y + a.h : a.y;
    const x2 = b.cx + curveOffset * 0.45;
    const y2 = down ? b.y - 4 : b.y + b.h + 4;
    const midY = (y1 + y2) / 2;
    const spanLayers = Math.abs(y2 - y1);
    const pillY = spanLayers > 130 ? (down ? y1 + 22 : y1 - 22) : midY;
    const pillX = spanLayers > 130 ? (x1 * 0.72 + x2 * 0.28) : ((x1 + x2) / 2 + curveOffset);
    const d = `M ${x1} ${y1} C ${x1} ${midY}, ${x2} ${midY}, ${x2} ${y2}`;
    const isStraightVertical = block.kind === 'state-machine' && Math.abs(x1 - x2) < 12;
    return {
      d,
      mx: pillX,
      my: pillY,
      verticalShaftX: isStraightVertical ? x1 : null,
      sideDir: isStraightVertical ? (x1 < canvasWidth / 2 ? -1 : 1) : 0,
    };
  } else {
    const right = dx >= 0;
    const x1 = right ? a.x + a.w : a.x;
    const y1 = a.cy;
    const x2 = right ? b.x - 4 : b.x + b.w + 4;
    const y2 = b.cy;
    const span = Math.abs(x2 - x1);
    const mx = (x1 + x2) / 2;
    if (span > 160) {
      // Route bypass arch UNDERNEATH the row so it never crosses vertical incoming arrows!
      const archY = Math.max(a.y + a.h, b.y + b.h) + 34;
      const d = `M ${a.cx} ${a.y + a.h} Q ${mx} ${archY + 14} ${b.cx} ${b.y + b.h + 4}`;
      return { d, mx, my: archY + 4 };
    }
    const d = `M ${x1} ${y1} L ${x2} ${y2}`;
    return { d, mx, my: y1 - 14 };
  }
}

/**
 * Semantic Shape Renderer (visual-explainer: "Shape says what a thing is")
 */
function renderSemanticNodeShape(n, p) {
  const role = n.role || 'core';
  if (role === 'store' || role === 'db') {
    // True 3D Cylinder shape for Datastore / Database!
    const ry = 7;
    const bodyD = `M ${p.x} ${p.y + ry} L ${p.x} ${p.y + p.h - ry} A ${p.w / 2} ${ry} 0 0 0 ${p.x + p.w} ${p.y + p.h - ry} L ${p.x + p.w} ${p.y + ry}`;
    return `<rect class="sky-node-box sky-hit-rect" x="${p.x}" y="${p.y}" width="${p.w}" height="${p.h}" rx="8" fill-opacity="0" stroke="none"/>
      <path class="sky-node-box" d="${bodyD}"/>
      <ellipse class="sky-node-lid" cx="${p.cx}" cy="${p.y + ry}" rx="${p.w / 2}" ry="${ry}"/>`;
  }
  if (role === 'queue' || role === 'wal') {
    // Slotted Queue Chamber (compact top-right buffer strip — zero text collision!)
    const slotW = 12;
    const sx = p.x + p.w - 42;
    const sy = p.y + 5;
    return `<rect class="sky-node-box" x="${p.x}" y="${p.y}" width="${p.w}" height="${p.h}" rx="4"/>
      <g class="sky-queue-slots" opacity="0.68">
        <rect x="${sx}" y="${sy}" width="${slotW - 2.5}" height="6.5" rx="1.2" fill="var(--accent-soft)" stroke="var(--accent)" stroke-width="0.85"/>
        <rect x="${sx + slotW}" y="${sy}" width="${slotW - 2.5}" height="6.5" rx="1.2" fill="var(--accent-soft)" stroke="var(--accent)" stroke-width="0.85"/>
        <rect x="${sx + slotW * 2}" y="${sy}" width="${slotW - 2.5}" height="6.5" rx="1.2" fill="none" stroke="var(--line-strong)" stroke-dasharray="2 1.5" stroke-width="0.85"/>
      </g>`;
  }
  if (role === 'entry') {
    // Crisp pill-cornered entry actor
    return `<rect class="sky-node-box" x="${p.x}" y="${p.y}" width="${p.w}" height="${p.h}" rx="20"/>`;
  }
  if (role === 'security' || role === 'fsm') {
    // Unmistakable architectural 45° chamfered octagon control/circuit node
    const c = 16;
    const pts = [
      `${p.x + c},${p.y}`, `${p.x + p.w - c},${p.y}`,
      `${p.x + p.w},${p.y + c}`, `${p.x + p.w},${p.y + p.h - c}`,
      `${p.x + p.w - c},${p.y + p.h}`, `${p.x + c},${p.y + p.h}`,
      `${p.x},${p.y + p.h - c}`, `${p.x},${p.y + c}`,
    ].join(' ');
    return `<rect class="sky-hit-rect" x="${p.x}" y="${p.y}" width="${p.w}" height="${p.h}" fill="none" stroke="none"/>
      <polygon class="sky-node-box" points="${pts}"/>`;
  }
  if (role === 'external') {
    return `<rect class="sky-node-box" x="${p.x}" y="${p.y}" width="${p.w}" height="${p.h}" rx="6" stroke-dasharray="5 3"/>`;
  }
  return `<rect class="sky-node-box" x="${p.x}" y="${p.y}" width="${p.w}" height="${p.h}" rx="5"/>`;
}

export function renderTopology(block) {
  const { width, height, pos, lanes, extras } = layoutTopology(block);
  const markerId = `arrow_${escHtml(block.id)}`;

  const lanesSvg = lanes
    .map(
      (l) => `<g class="sky-lane">
      <rect x="${l.x}" y="${l.y}" width="${l.w}" height="${l.h}" rx="5" fill="var(--surface)" fill-opacity="0.48" stroke="var(--line)" stroke-dasharray="4 3" stroke-width="0.9"/>
      <text x="${l.x + 12}" y="${l.y + 18}" font-size="11" font-weight="600" fill="var(--muted)">${escHtml(l.label)}</text>
    </g>`
    )
    .join('\n');

  // Optional Timeline ruler or Matrix coordinate axes
  const timelineRulerSvg = (extras?.rulerTicks || []).length
    ? `<g class="sky-timeline-ruler">
        <line x1="${extras.rulerTicks[0].x}" y1="42" x2="${extras.rulerTicks[extras.rulerTicks.length - 1].x}" y2="42" stroke="var(--line-strong)" stroke-width="1"/>
        ${extras.rulerTicks.map((tk) => `<line x1="${tk.x.toFixed(1)}" y1="42" x2="${tk.x.toFixed(1)}" y2="${height - 16}" stroke="var(--line)" stroke-dasharray="3 3" stroke-width="0.8"/>
          <text x="${tk.x.toFixed(1)}" y="34" text-anchor="middle" font-size="10.5" font-weight="600" fill="var(--muted)">${escHtml(tk.label)}</text>`).join('')}
      </g>`
    : '';
  const matrixAxesSvg = extras?.matrixAxes
    ? (() => {
        const mx = extras.matrixAxes;
        const lines = [];
        for (let c = 0; c <= mx.cols; c++) {
          const x = mx.x0 + (mx.w * c) / mx.cols;
          lines.push(`<line x1="${x}" y1="${mx.y0}" x2="${x}" y2="${mx.y0 + mx.h}" stroke="${c === 1 ? 'var(--line-strong)' : 'var(--line)'}" stroke-width="${c === 1 ? 1.2 : 0.8}" stroke-dasharray="${c === 0 || c === mx.cols ? '0' : '4 3'}"/>`);
        }
        for (let r = 0; r <= mx.rows; r++) {
          const y = mx.y0 + (mx.h * r) / mx.rows;
          lines.push(`<line x1="${mx.x0}" y1="${y}" x2="${mx.x0 + mx.w}" y2="${y}" stroke="${r === 1 ? 'var(--line-strong)' : 'var(--line)'}" stroke-width="${r === 1 ? 1.2 : 0.8}" stroke-dasharray="${r === 0 || r === mx.rows ? '0' : '4 3'}"/>`);
        }
        return `<g class="sky-matrix-grid">${lines.join('')}</g>`;
      })()
    : '';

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
  const backEdgeTracker = { count: 0 };
  const maxVerbVisual = block.kind === 'sequence' ? 38 : block.kind === 'state-machine' ? 30 : 22;
  const edgesSvg = (block.edges || [])
    .map((e, idx) => {
      const geom = buildEdgePath(block, e, idx, pos, pairCounts, width, backEdgeTracker);
      if (!geom) return '';
      const rawVerb = geom.seqNum ? `${geom.seqNum}. ${e.verb || ''}` : (e.verb || '');
      const verb = truncLabel(rawVerb, maxVerbVisual);
      let visW = 0;
      for (const ch of verb) visW += /[\u3000-\u9fff\uff00-\uffef]/.test(ch) ? 11.2 : 6.4;
      const pillW = Math.max(40, Math.round(visW + 14));
      const pillCx = geom.sideDir
        ? Math.max(pillW / 2 + 10, Math.min(width - pillW / 2 - 10, geom.verticalShaftX + geom.sideDir * (pillW / 2 + 12)))
        : geom.mx;
      const pill = verb
        ? `<rect class="sky-edge-pill" x="${(pillCx - pillW / 2).toFixed(1)}" y="${(geom.my - 10).toFixed(1)}" width="${pillW.toFixed(1)}" height="19" rx="3"/>
           <text class="sky-edge-text" x="${pillCx.toFixed(1)}" y="${(geom.my + 3).toFixed(1)}" text-anchor="middle">${escHtml(verb)}</text>`
        : '';
      // Optional architectural note chip on sequence diagram (supports noteOn: from|to|<actorId> + true CJK width!)
      const seqNote =
        block.kind === 'sequence' && e.note
          ? (() => {
              const targetId = e.noteOn === 'from' ? e.from : (!e.noteOn || e.noteOn === 'to' ? e.to : e.noteOn);
              const targetP = pos.get(targetId) || pos.get(e.to);
              if (!targetP) return '';
              let nVis = 0;
              for (const ch of e.note) nVis += /[\u3000-\u9fff\uff00-\uffef]/.test(ch) ? 10.6 : 6.4;
              const nw = Math.max(74, Math.round(nVis + 18));
              const nx = Math.max(10, Math.min(width - nw - 10, targetP.cx - nw / 2));
              return `<rect x="${nx.toFixed(1)}" y="${(geom.seqY + 7).toFixed(1)}" width="${nw.toFixed(1)}" height="19" rx="3" fill="var(--accent-soft)" stroke="var(--accent)" stroke-width="0.7"/>
                <text x="${(nx + nw / 2).toFixed(1)}" y="${(geom.seqY + 20).toFixed(1)}" text-anchor="middle" font-size="10" font-weight="600" fill="var(--accent)">${escHtml(e.note)}</text>`;
            })()
          : '';
      return `<g class="sky-edge" data-edge="${escHtml(e.from)}->${escHtml(e.to)}" data-from="${escHtml(e.from)}" data-to="${escHtml(e.to)}" data-kind="${escHtml(e.kind || 'sync')}">
        <path class="sky-edge-path" d="${geom.d}" marker-end="url(#${markerId})"/>
        ${pill}
        ${seqNote}
      </g>`;
    })
    .join('\n');

  const nodesSvg = (block.nodes || [])
    .map((n) => {
      const p = pos.get(n.id);
      if (!p) return '';
      if (p.isErd) {
        const fList = (n.fields || []).slice(0, 6);
        const rowsSvg = fList
          .map((raw, fi) => {
            const isPk = /\bPK\b/i.test(raw);
            const isFk = /\bFK\b/i.test(raw);
            const clean = raw.replace(/\b(PK|FK)\b/gi, '').trim();
            const ry = p.y + 52 + fi * 22;
            const badge = isPk
              ? `<rect x="${p.x + p.w - 34}" y="${ry - 11}" width="24" height="15" rx="3" fill="var(--accent-soft)"/><text x="${p.x + p.w - 22}" y="${ry}" text-anchor="middle" font-size="9.5" font-weight="700" fill="var(--accent)">PK</text>`
              : isFk
                ? `<rect x="${p.x + p.w - 34}" y="${ry - 11}" width="24" height="15" rx="3" fill="var(--warn-soft)"/><text x="${p.x + p.w - 22}" y="${ry}" text-anchor="middle" font-size="9.5" font-weight="700" fill="var(--warn)">FK</text>`
                : '';
            return `<line x1="${p.x + 8}" y1="${ry - 15}" x2="${p.x + p.w - 8}" y2="${ry - 15}" stroke="var(--line)" stroke-width="0.6"/>
              <text x="${p.x + 12}" y="${ry}" font-size="11" font-family="var(--font-mono)" fill="var(--ink-soft)">${escHtml(truncLabel(clean, 22))}</text>${badge}`;
          })
          .join('');
        return `<g class="sky-node" data-node-id="${escHtml(n.id)}" data-role="store" tabindex="0" role="button" aria-label="${escHtml(n.label)}">
          <rect class="sky-node-box" x="${p.x}" y="${p.y}" width="${p.w}" height="${p.h}" rx="6"/>
          <rect x="${p.x + 1}" y="${p.y + 1}" width="${p.w - 2}" height="32" rx="5" fill="var(--accent-soft)"/>
          <text x="${p.x + 12}" y="${p.y + 21}" font-size="12.5" font-weight="700" fill="var(--ink)">${escHtml(truncLabel(n.label, 22))}</text>
          ${rowsSvg}
        </g>`;
      }
      if (p.isTimeline) {
        const tone = p.barTone || 'accent';
        const fillVar = tone === 'ok' ? 'var(--ok-soft)' : tone === 'warn' ? 'var(--warn-soft)' : 'var(--accent-soft)';
        const strokeVar = tone === 'ok' ? 'var(--ok)' : tone === 'warn' ? 'var(--warn)' : 'var(--accent)';
        return `<g class="sky-node" data-node-id="${escHtml(n.id)}" data-role="${escHtml(n.role || 'core')}" tabindex="0" role="button" aria-label="${escHtml(n.label)}">
          <text x="${p.rowLabelX}" y="${p.cy + 4.5}" font-size="12.5" font-weight="600" fill="var(--ink)">${escHtml(truncLabel(n.label, 16))}</text>
          <rect class="sky-node-box" x="${p.x}" y="${p.y}" width="${p.w}" height="${p.h}" rx="6" style="fill:${fillVar};stroke:${strokeVar};stroke-width:1.5;"/>
          <text x="${p.cx}" y="${p.cy + 4.5}" text-anchor="middle" font-size="12" font-weight="700" fill="${strokeVar}">${escHtml(truncLabel(n.badge || n.detail || n.label, 18))}</text>
        </g>`;
      }
      const title = truncLabel(n.label, 20);
      const sub = truncLabel(n.badge || n.detail || '', 24);
      const needsTopPad = n.role === 'store' || n.role === 'db' || n.role === 'wal' || n.role === 'queue';
      const ty1 = p.y + (needsTopPad ? 32 : (sub ? 26 : 34));
      const ty2 = p.y + (needsTopPad ? 49 : 45);
      return `<g class="sky-node" data-node-id="${escHtml(n.id)}" data-role="${escHtml(n.role || 'core')}" tabindex="0" role="button" aria-label="${escHtml(n.label)}">
        ${renderSemanticNodeShape(n, p)}
        <text x="${p.cx}" y="${ty1}" text-anchor="middle" font-size="13" font-weight="600" fill="var(--ink)">${escHtml(title)}</text>
        ${sub ? `<text x="${p.cx}" y="${ty2}" text-anchor="middle" font-size="10.5" fill="var(--muted)">${escHtml(sub)}</text>` : ''}
      </g>`;
    })
    .join('\n');

  // Optional 45° Architectural Dimension Rail at bottom of figure (visual-explainer signature!)
  const dims = block.dimensions || [];
  let dimSvg = '';
  const dimExtraH = dims.length && block.kind !== 'sequence' ? 32 : 0;
  if (dimExtraH) {
    const dy = height + 14;
    const segW = (width - 120) / dims.length;
    dimSvg = `<g class="sky-dim-rail">${dims
      .map((d, i) => {
        const x1 = 60 + i * segW + 8;
        const x2 = 60 + (i + 1) * segW - 8;
        const mid = (x1 + x2) / 2;
        return `<path d="M ${x1} ${dy - 6} V ${dy + 4} M ${x2} ${dy - 6} V ${dy + 4} M ${x1} ${dy} H ${x2} M ${x1 - 3} ${dy + 3} l 6 -6 M ${x2 - 3} ${dy + 3} l 6 -6" stroke="${d.key ? 'var(--accent)' : 'var(--muted)'}" stroke-width="1" fill="none"/>
          <text x="${mid.toFixed(1)}" y="${dy - 6}" text-anchor="middle" font-size="10.5" font-weight="${d.key ? '600' : '500'}" fill="${d.key ? 'var(--accent)' : 'var(--muted)'}">${escHtml(d.label)}</text>`;
      })
      .join('')}</g>`;
  }

  const steps = block.steps || [];
  const isSequence = block.kind === 'sequence';
  const supportsChaos = !isSequence && !['timeline', 'erd', 'matrix'].includes(block.kind) && (block.edges || []).length > 0;
  const camTools = `<div style="display:flex;align-items:center;gap:4px;flex-wrap:wrap;">
    <button type="button" class="sky-btn sky-btn-ghost" data-topo-zoom="-1" title="缩小" style="padding:3px 7px;">−</button>
    <button type="button" class="sky-btn sky-btn-ghost" data-topo-zoom="0" title="适应画布" style="padding:3px 7px;font-size:11px;" data-topo-zoom-lbl>100%</button>
    <button type="button" class="sky-btn sky-btn-ghost" data-topo-zoom="1" title="放大" style="padding:3px 7px;">+</button>
    ${isSequence ? '' : '<button type="button" class="sky-btn sky-btn-ghost" data-topo-probe aria-pressed="false" title="点两个节点追踪最短路径" style="padding:3px 8px;font-size:11.5px;">路径探针</button>'}
    ${supportsChaos ? '<button type="button" class="sky-btn sky-btn-ghost sky-chaos-btn" data-topo-chaos aria-pressed="false" title="点击任意节点实时注入断网故障并推演级联降级与兜底路由" style="padding:3px 8px;font-size:11.5px;">⚡ 注入故障</button>' : ''}
  </div>`;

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
        ${camTools}
      </div>`
    : `<div class="sky-topo-bar">
        <span style="font-size:12px;color:var(--muted);">${isSequence ? '点击参与方可高亮对应收发消息' : '轻点节点聚焦上下游链路'}</span>
        <div style="display:flex;align-items:center;gap:8px;">
          <button type="button" class="sky-btn sky-btn-ghost is-hidden" data-topo-reset>显示全景</button>
          ${camTools}
        </div>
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

  const scenarios = block.scenarios || [];
  const scenarioBar = scenarios.length
    ? `<div class="sky-topo-scenarios" role="group" aria-label="情景推演">
        <span class="sky-scen-label">试试如果</span>
        ${scenarios
          .map(
            (sc, idx) =>
              `<button type="button" class="sky-scen-btn" data-topo-scenario="${idx}" data-tone="${escHtml(sc.tone || 'accent')}" aria-pressed="false">${escHtml(sc.title)}</button>`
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
      scenarios,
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
      ${scenarioBar}
      <div class="sky-topo-stage" data-topo-stage>
        <div class="sky-topo-camera" data-topo-camera>
          <svg class="sky-topo-svg" viewBox="0 0 ${width} ${height + dimExtraH}" width="${width}" height="${height + dimExtraH}" role="img" aria-label="${escHtml(block.title || '结构图')}">
            <defs>
              <marker id="${markerId}" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--muted)"/>
              </marker>
            </defs>
            ${lanesSvg}
            ${timelineRulerSvg}
            ${matrixAxesSvg}
            ${lifelinesSvg}
            ${edgesSvg}
            ${nodesSvg}
            ${dimSvg}
            <g class="sky-topo-ripples" data-topo-ripples aria-hidden="true"></g>
            <g class="sky-flow-particles" data-flow-particles aria-hidden="true"></g>
          </svg>
        </div>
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
