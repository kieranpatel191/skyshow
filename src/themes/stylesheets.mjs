/**
 * SkyShow Compiled Stylesheet — De-boxed Editorial × Swiss Precision × Rams Instrument.
 * Unified Apple-grade state-transition motion, GPU-composited transforms, zero reflow jank.
 */
import { emitTokenCss } from './tokens.mjs';
import { emitMotionCss } from './motion.mjs';

export function buildStylesheet() {
  return `${emitTokenCss()}

${emitMotionCss()}

*, *::before, *::after { box-sizing: border-box; }
html {
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
  text-rendering: optimizeLegibility;
  scroll-behavior: smooth;
}
body {
  margin: 0;
  background: var(--bg);
  color: var(--ink);
  font-family: var(--font-sans);
  font-size: var(--sky-body-size, 15px);
  line-height: 1.72;
  font-variant-numeric: tabular-nums;
  transition: background-color var(--dur-base) var(--ease-out), color var(--dur-base) var(--ease-out);
}
:root[data-font-scale="lg"] { --sky-body-size: 16.5px; }
:root[data-font-scale="xl"] { --sky-body-size: 18px; }
:root[data-density="compact"] .sky-section { margin-bottom: clamp(16px, 2.2vw, 26px); }
:root[data-density="compact"] .sky-main { padding-top: 16px; }
.sky-figure {
  margin: 16px 0;
  background: var(--canvas);
  border: 1px solid var(--line);
  border-radius: var(--radius);
  overflow: hidden;
}
.sky-figure img { display: block; width: 100%; height: auto; max-height: 520px; object-fit: contain; }
.sky-figure figcaption { padding: 8px 14px; font-size: 12.5px; color: var(--muted); border-top: 1px solid var(--line); }
.sky-figure-missing { border-style: dashed; border-color: var(--warn); }

/* --- Embedded inside SkyShow Studio: hide duplicate top bar so first interactive hero lands above the fold --- */
:root[data-embed="studio"] .sky-bar { display: none; }
:root[data-embed="studio"] .sky-read-progress,
:root[data-embed="studio"] .sky-deck-progress { top: 0; }
:root[data-embed="studio"] .sky-main { padding-top: clamp(14px, 1.8vw, 22px); }
:root[data-embed="studio"] .sky-broadsheet-rail { top: 16px; }

/* --- Minimal Instrument Top Bar --- */
.sky-bar {
  position: sticky;
  top: 0;
  z-index: 40;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 0 clamp(16px, 3vw, 32px);
  height: 50px;
  background: var(--bg);
  border-bottom: 1px solid var(--line);
  transition: background-color var(--dur-base) var(--ease-out), border-color var(--dur-base) var(--ease-out);
}
.sky-brand {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}
.sky-mark {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  font-size: 13px;
  font-weight: 600;
  letter-spacing: -0.01em;
  color: var(--ink);
  white-space: nowrap;
}
.sky-mark-dot {
  width: 8px;
  height: 8px;
  border-radius: 2px;
  background: var(--accent);
  display: inline-block;
  transition: background-color var(--dur-base) var(--ease-out);
}
.sky-mode-hint {
  font-size: 12px;
  color: var(--muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.sky-controls {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
  position: relative;
}
.sky-seg button {
  appearance: none;
  border: 0;
  background: transparent;
  color: var(--muted);
  font-family: inherit;
  font-size: 12px;
  font-weight: 500;
  padding: 4px 11px;
  border-radius: calc(var(--radius-sm) - 1px);
  cursor: pointer;
  white-space: nowrap;
  transition: color var(--dur-fast) var(--ease-out);
}
.sky-seg button[aria-pressed="true"],
.sky-seg button.active {
  color: var(--ink);
}
.sky-btn {
  appearance: none;
  border: 1px solid var(--line);
  background: var(--canvas);
  color: var(--ink-soft);
  font-family: inherit;
  font-size: 12px;
  font-weight: 500;
  padding: 5px 11px;
  border-radius: var(--radius-sm);
  cursor: pointer;
  white-space: nowrap;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  transition: border-color var(--dur-micro) var(--ease-out), background-color var(--dur-fast) var(--ease-out), color var(--dur-micro) var(--ease-out), transform var(--dur-micro) var(--ease-press), opacity var(--dur-fast) var(--ease-out);
}
.sky-btn:hover { border-color: var(--line-strong); color: var(--ink); }
.sky-btn[aria-expanded="true"] { border-color: var(--accent); color: var(--ink); background: var(--accent-soft); }
.sky-btn-ghost {
  border-color: transparent;
  background: transparent;
  color: var(--muted);
}
.sky-btn-ghost:hover { background: var(--surface); border-color: transparent; color: var(--ink); }
.sky-btn-primary {
  background: var(--accent);
  border-color: var(--accent);
  color: var(--accent-ink);
}
.sky-btn-primary:hover { opacity: 0.92; color: var(--accent-ink); border-color: var(--accent); }
.sky-btn.is-done {
  background: var(--ok);
  border-color: var(--ok);
  color: #fff;
}
.sky-btn.is-hidden {
  opacity: 0;
  transform: scale(0.94);
  pointer-events: none;
  display: none;
}
.sky-badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 17px;
  height: 17px;
  padding: 0 5px;
  border-radius: 99px;
  background: rgba(255, 255, 255, 0.22);
  color: inherit;
  font-size: 11px;
  font-weight: 600;
  transition: transform var(--dur-fast) var(--ease-spring);
}
.sky-badge.is-bump { transform: scale(1.22); }

/* --- Apple-Style Appearance Popover (Visual Swatches + Dark/Light) --- */
.sky-popover {
  position: absolute;
  top: calc(100% + 8px);
  right: 0;
  z-index: 60;
  width: 268px;
  padding: 12px;
  background: var(--canvas);
  border: 1px solid var(--line-strong);
  border-radius: var(--radius);
  box-shadow: 0 14px 36px rgba(0, 0, 0, 0.14), 0 2px 6px rgba(0, 0, 0, 0.05);
  transform-origin: top right;
  opacity: 0;
  transform: translateY(-6px) scale(0.96);
  visibility: hidden;
  pointer-events: none;
  transition: opacity var(--dur-fast) var(--ease-out), transform var(--dur-fast) var(--ease-spring), visibility 0s linear var(--dur-fast);
}
.sky-popover.is-open {
  opacity: 1;
  transform: translateY(0) scale(1);
  visibility: visible;
  pointer-events: auto;
  transition: opacity var(--dur-fast) var(--ease-out), transform var(--dur-fast) var(--ease-spring), visibility 0s;
}
.sky-pop-label {
  font-size: 11.5px;
  color: var(--muted);
  margin: 0 0 8px;
  display: flex;
  justify-content: space-between;
  align-items: center;
}
.sky-swatch-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 6px;
  margin-bottom: 10px;
}
.sky-swatch {
  appearance: none;
  border: 1px solid var(--line);
  background: var(--bg);
  border-radius: var(--radius-sm);
  padding: 8px 9px;
  cursor: pointer;
  display: flex;
  align-items: center;
  gap: 8px;
  font-family: inherit;
  font-size: 12px;
  color: var(--ink-soft);
  text-align: left;
  transition: border-color var(--dur-micro) ease, background-color var(--dur-micro) ease, transform var(--dur-micro) var(--ease-press);
}
.sky-swatch:active { transform: scale(0.97); }
.sky-swatch:hover { border-color: var(--line-strong); color: var(--ink); }
.sky-swatch.is-selected { border-color: var(--accent); background: var(--accent-soft); color: var(--ink); font-weight: 500; }
.sky-swatch-chip {
  width: 18px;
  height: 18px;
  border-radius: 4px;
  border: 1px solid rgba(128, 128, 128, 0.28);
  flex-shrink: 0;
  position: relative;
  overflow: hidden;
}
.sky-swatch-chip::after {
  content: "";
  position: absolute;
  right: 0;
  bottom: 0;
  width: 7px;
  height: 7px;
  background: var(--chip-accent);
}
.sky-pop-row {
  padding-top: 9px;
  border-top: 1px solid var(--line);
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 12.5px;
  color: var(--ink-soft);
}

/* --- Main Editorial Container & 12-Col Bento Grid (Container-Query Aware for Side Pane!) --- */
.sky-main {
  container-type: inline-size;
  container-name: sky-stage;
  max-width: 1060px;
  margin: 0 auto;
  padding: clamp(20px, 3vw, 36px) clamp(16px, 3.2vw, 36px) 110px;
}
.sky-main[data-has-bento="true"] {
  max-width: 1200px;
}
.sky-bento-grid {
  display: grid;
  grid-template-columns: repeat(12, minmax(0, 1fr));
  gap: clamp(16px, 2vw, 24px);
  align-items: stretch;
}
.sky-bento-grid > .sky-section { margin-bottom: 0; min-width: 0; }
.sky-span-12 { grid-column: span 12; }
.sky-span-9 { grid-column: span 9; }
.sky-span-8 { grid-column: span 8; }
.sky-span-7 { grid-column: span 7; }
.sky-span-6 { grid-column: span 6; }
.sky-span-5 { grid-column: span 5; }
.sky-span-4 { grid-column: span 4; }
.sky-span-3 { grid-column: span 3; }
.sky-is-panel {
  display: flex;
  flex-direction: column;
  background: var(--canvas);
  border: 1px solid var(--line);
  border-radius: var(--radius);
  padding: clamp(18px, 2.2vw, 26px);
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.024), 0 10px 28px -20px rgba(0, 0, 0, 0.12);
  transition: border-color var(--dur-fast) var(--ease-out), background-color var(--dur-base) var(--ease-out);
}
.sky-is-panel .sky-topo-wrap,
.sky-is-panel .sky-chart-wrap,
.sky-is-panel .sky-sandbox,
.sky-is-panel .sky-tree {
  border: 0;
  border-radius: var(--radius-sm);
  padding: 2px 0 0;
  background: transparent;
}
.sky-is-panel .sky-tree {
  background: var(--bg);
  padding: 6px 0;
}
.sky-panel-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding-bottom: 0;
  margin-bottom: 9px;
}
.sky-panel-label {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  font-size: 11.5px;
  font-weight: 600;
  letter-spacing: 0.04em;
  color: var(--accent);
}
.sky-panel-label::before {
  content: "";
  width: 6px;
  height: 6px;
  border-radius: 1.5px;
  background: var(--accent);
  opacity: 0.85;
  flex-shrink: 0;
}
.sky-panel-meta {
  font-family: var(--font-mono);
  font-size: 11px;
  color: var(--muted);
}
.sky-sec-head-compact { margin-bottom: 10px; }
.sky-sec-head-compact .sky-sec-title { font-size: clamp(16px, 1.5vw, 18.5px); }
.sky-masthead {
  padding-bottom: clamp(18px, 2.4vw, 28px);
  border-bottom: 1px solid var(--line);
  margin-bottom: clamp(20px, 2.6vw, 32px);
  animation: skyFirstPaint var(--dur-base) var(--ease-out) both;
}
@keyframes skyFirstPaint {
  from { opacity: 0; transform: translate3d(0, 6px, 0); }
  to { opacity: 1; transform: translate3d(0, 0, 0); }
}
.sky-title {
  margin: 0;
  font-family: var(--font-display);
  font-size: clamp(27px, 3.6vw, 40px);
  font-weight: 600;
  line-height: 1.22;
  letter-spacing: -0.022em;
  color: var(--ink);
  text-wrap: balance;
}
:root[data-register="editorial"] .sky-title,
:root[data-register="roastery"] .sky-title,
:root[data-register="press"] .sky-title {
  font-weight: 500;
  letter-spacing: -0.015em;
}
.sky-subtitle {
  margin: 10px 0 0;
  font-size: clamp(14.5px, 1.4vw, 16px);
  line-height: 1.62;
  color: var(--muted);
  max-width: 72ch;
}
.sky-meta-row {
  margin-top: 12px;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 5px 10px;
  font-size: 12.5px;
  color: var(--muted);
}
.sky-meta-item { white-space: nowrap; }
.sky-meta-sep { opacity: 0.4; }

/* --- Section Rhythm --- */
.sky-section {
  margin-bottom: clamp(24px, 3.4vw, 42px);
  scroll-margin-top: 64px;
}
.sky-sec-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 14px;
  flex-wrap: wrap;
  margin-bottom: 14px;
}
.sky-sec-head > div:first-child { flex: 1; min-width: 200px; }
.sky-sec-head > .sky-comment-trigger { flex-shrink: 0; margin-top: 2px; }
.sky-sec-title {
  margin: 0;
  font-family: var(--font-display);
  font-size: clamp(19px, 2.2vw, 24px);
  font-weight: 600;
  letter-spacing: -0.015em;
  color: var(--ink);
}
.sky-sec-caption {
  margin: 4px 0 0;
  font-size: 13.5px;
  color: var(--muted);
  max-width: 68ch;
}

/* --- Open-Air Editorial Verdict (Refined Hairline Thesis — Zero Heavy Prison Box) --- */
.sky-verdict {
  background: transparent;
  border-left: 2.5px solid var(--accent);
  padding: 4px 0 4px clamp(16px, 2.2vw, 22px);
  transition: border-color var(--dur-base) var(--ease-out);
}
.sky-verdict-lead {
  margin: 0;
  font-family: var(--font-display);
  font-size: clamp(17.5px, 2vw, 21px);
  line-height: 1.5;
  color: var(--ink);
}
.sky-verdict-highlight {
  margin-top: 9px;
  display: inline-flex;
  align-items: baseline;
  gap: 6px;
  font-size: 13px;
  font-weight: 500;
  color: var(--accent);
}
.sky-verdict-highlight::before {
  content: "↳";
  opacity: 0.7;
  font-weight: 400;
}
.sky-takeaways {
  margin: 13px 0 0;
  padding: 13px 0 0;
  border-top: 1px solid var(--line);
  list-style: none;
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 10px 24px;
}
.sky-takeaways li {
  position: relative;
  padding-left: 16px;
  font-size: 14px;
  color: var(--ink-soft);
}
.sky-takeaways li::before {
  content: "";
  position: absolute;
  left: 0;
  top: 0.68em;
  width: 6px;
  height: 1.5px;
  background: var(--accent);
}

/* --- Optical Metric Strip --- */
.sky-metrics {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(170px, 1fr));
  border-top: 1px solid var(--line);
  border-bottom: 1px solid var(--line);
}
.sky-metric {
  padding: 16px 20px 16px 0;
  border-right: 1px solid var(--line);
}
.sky-metric:last-child { border-right: 0; }
.sky-metric:not(:first-child) { padding-left: 20px; }
.sky-metric-label { font-size: 12.5px; color: var(--muted); }
.sky-metric-val {
  margin-top: 4px;
  font-family: var(--font-display);
  font-size: clamp(24px, 3vw, 31px);
  font-weight: 600;
  line-height: 1.15;
  letter-spacing: -0.02em;
  color: var(--ink);
}
.sky-metric[data-tone="accent"] .sky-metric-val { color: var(--accent); }
.sky-metric[data-tone="ok"] .sky-metric-val { color: var(--ok); }
.sky-metric[data-tone="warn"] .sky-metric-val { color: var(--warn); }
.sky-metric[data-tone="danger"] .sky-metric-val { color: var(--danger); }
.sky-metric-note { margin-top: 4px; font-size: 12.5px; color: var(--muted); }

/* --- Prose Typography --- */
.sky-prose { max-width: 68ch; }
.sky-prose h2 {
  font-family: var(--font-display);
  font-size: 21px;
  font-weight: 600;
  margin: 26px 0 10px;
  letter-spacing: -0.015em;
}
.sky-prose h3 { font-size: 16px; font-weight: 600; margin: 18px 0 8px; }
.sky-prose p { margin: 0 0 12px; color: var(--ink-soft); }
.sky-prose ul, .sky-prose ol { margin: 8px 0 14px; padding-left: 20px; color: var(--ink-soft); }
.sky-prose li { margin-bottom: 5px; }
.sky-prose code, .sky-inline-code {
  font-family: var(--font-mono);
  font-size: 0.88em;
  padding: 1px 5px;
  border-radius: 3px;
  background: var(--surface);
  color: var(--ink);
}
.sky-prose blockquote {
  margin: 14px 0;
  padding: 8px 16px;
  border-left: 2px solid var(--line-strong);
  color: var(--muted);
}

/* --- Topology Interactive Figure --- */
.sky-topo-wrap {
  background: var(--canvas);
  border: 1px solid var(--line);
  border-radius: var(--radius);
  overflow: hidden;
  transition: background-color var(--dur-base) var(--ease-out), border-color var(--dur-base) var(--ease-out);
}
.sky-topo-stage {
  position: relative;
  overflow: hidden;
  padding: 18px 14px;
  background-image: radial-gradient(var(--grid-dot) 1px, transparent 1px);
  background-size: 20px 20px;
}
.sky-topo-camera {
  transform-origin: center center;
  transition: transform var(--dur-fast) var(--ease-out);
  will-change: transform;
}
.sky-topo-camera.is-panning { transition: none; cursor: grabbing; }
.sky-topo-svg {
  display: block;
  margin: 0 auto;
  max-width: 100%;
  height: auto;
  user-select: none;
}
.sky-node { cursor: pointer; transition: opacity var(--dur-fast) var(--ease-out); }
.sky-node .sky-node-box {
  fill: var(--canvas);
  stroke: var(--line-strong);
  stroke-width: 1.25;
  transition: stroke var(--dur-fast) var(--ease-out), fill var(--dur-fast) var(--ease-out), stroke-width var(--dur-fast) var(--ease-out);
}
.sky-node .sky-node-lid {
  fill: var(--surface-strong);
  stroke: var(--line-strong);
  stroke-width: 1.1;
  transition: stroke var(--dur-fast) var(--ease-out), fill var(--dur-fast) var(--ease-out);
}
.sky-node:hover .sky-node-box,
.sky-node:hover .sky-node-lid { stroke: var(--accent); }
.sky-node[data-role="entry"] .sky-node-box { stroke: var(--accent); stroke-width: 1.6; }
.sky-node[data-role="store"] .sky-node-box,
.sky-node[data-role="db"] .sky-node-box { fill: var(--surface); }
.sky-node[data-role="security"] .sky-node-box,
.sky-node[data-role="fsm"] .sky-node-box { stroke: var(--warn); fill: var(--canvas); }
.sky-node.is-active .sky-node-box {
  stroke: var(--accent);
  stroke-width: 2.2;
  fill: var(--accent-soft);
}
.sky-node.is-active .sky-node-lid { stroke: var(--accent); fill: var(--accent-soft); }
.sky-node.is-fault .sky-node-box {
  stroke: var(--danger);
  stroke-width: 2.2;
  stroke-dasharray: 5 3;
  fill: var(--danger-soft);
}
.sky-node.is-fault .sky-node-lid { stroke: var(--danger); fill: var(--danger-soft); }
.sky-node.is-degraded .sky-node-box {
  stroke: var(--warn);
  stroke-width: 2;
  stroke-dasharray: 4 3;
  fill: var(--warn-soft);
}
.sky-node.is-degraded .sky-node-lid { stroke: var(--warn); fill: var(--warn-soft); }
.sky-node.is-dim { opacity: 0.24; }
.sky-chaos-btn[aria-pressed="true"] {
  background: var(--danger-soft);
  border-color: var(--danger);
  color: var(--danger);
  font-weight: 600;
}
.sky-chaos-ripple {
  fill: none;
  stroke: var(--danger);
  stroke-width: 2.2;
  opacity: 0.85;
  transform-box: fill-box;
  transform-origin: center;
  animation: skyChaosRipple 820ms var(--ease-out) forwards;
}
.sky-chaos-ripple[data-tone="ok"] { stroke: var(--ok); }
@keyframes skyChaosRipple {
  0% { transform: scale(0.7); opacity: 0.88; stroke-width: 2.6; }
  100% { transform: scale(3.4); opacity: 0; stroke-width: 0.5; }
}
.sky-topo-scenarios {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 7px;
  padding: 10px 14px;
  border-bottom: 1px solid var(--line);
  background: var(--surface);
}
.sky-scen-label {
  font-size: 12px;
  color: var(--muted);
  margin-right: 4px;
  font-weight: 500;
}
.sky-scen-btn {
  appearance: none;
  border: 1px solid var(--line);
  background: var(--canvas);
  color: var(--ink-soft);
  font-family: inherit;
  font-size: 12px;
  font-weight: 500;
  padding: 4px 11px;
  border-radius: 99px;
  cursor: pointer;
  transition: border-color var(--dur-fast) var(--ease-out), background-color var(--dur-fast) var(--ease-out), color var(--dur-fast) var(--ease-out), transform var(--dur-micro) var(--ease-press);
}
.sky-scen-btn:hover { border-color: var(--line-strong); color: var(--ink); }
.sky-scen-btn:active { transform: scale(0.97); }
.sky-scen-btn[aria-pressed="true"] {
  background: var(--accent);
  border-color: var(--accent);
  color: var(--accent-ink);
}
.sky-scen-btn[data-tone="danger"][aria-pressed="true"],
.sky-scen-btn[data-tone="warn"][aria-pressed="true"] {
  background: var(--danger);
  border-color: var(--danger);
  color: #fff;
}
.sky-flow-dot {
  fill: var(--accent);
  pointer-events: none;
  transition: opacity 180ms ease;
}
.sky-flow-dot.is-head {
  stroke: var(--canvas);
  stroke-width: 1.4;
}
.sky-flow-dot.is-reroute { fill: var(--ok); }
.sky-edge { transition: opacity var(--dur-fast) var(--ease-out); }
.sky-edge path {
  fill: none;
  stroke: var(--muted);
  stroke-width: 1.4;
  transition: stroke var(--dur-fast) var(--ease-out), stroke-width var(--dur-fast) var(--ease-out);
}
.sky-edge[data-kind="async"] path { stroke-dasharray: 5 4; }
.sky-edge[data-kind="fallback"] path { stroke-dasharray: 2 3; stroke: var(--warn); }
.sky-edge.is-active path {
  stroke: var(--accent);
  stroke-width: 2.3;
  stroke-dasharray: 7 5;
  animation: skyEdgeFlow 950ms linear infinite;
}
.sky-edge.is-reroute path,
.sky-edge.is-active.is-reroute path {
  stroke: var(--ok);
  stroke-width: 2.6;
  stroke-dasharray: 8 4;
  animation: skyEdgeFlow 720ms linear infinite;
}
@keyframes skyEdgeFlow {
  from { stroke-dashoffset: 24; }
  to { stroke-dashoffset: 0; }
}
.sky-edge.is-dim { opacity: 0.16; }
.sky-edge-pill {
  fill: var(--canvas);
  stroke: var(--line);
  stroke-width: 0.8;
  transition: stroke var(--dur-fast) ease, fill var(--dur-fast) ease;
}
.sky-edge.is-active .sky-edge-pill { stroke: var(--accent); fill: var(--canvas); }
.sky-edge.is-reroute .sky-edge-pill,
.sky-edge.is-active.is-reroute .sky-edge-pill {
  fill: var(--canvas);
  stroke: var(--ok);
  stroke-width: 1.45;
}
.sky-edge-text {
  font-family: var(--font-sans);
  font-size: 11px;
  fill: var(--muted);
  transition: fill var(--dur-fast) ease;
}
.sky-edge.is-active .sky-edge-text { fill: var(--accent); font-weight: 600; }
.sky-edge.is-reroute .sky-edge-text,
.sky-edge.is-active.is-reroute .sky-edge-text { fill: var(--ok); font-weight: 700; }
.sky-topo-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 11px 16px;
  background: var(--surface);
  border-top: 1px solid var(--line);
}
.sky-step-strip {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}
.sky-step-dot {
  appearance: none;
  border: 1px solid var(--line);
  background: var(--canvas);
  color: var(--muted);
  font-family: inherit;
  font-size: 12px;
  padding: 4px 10px;
  border-radius: var(--radius-sm);
  cursor: pointer;
  transition: background-color var(--dur-fast) var(--ease-out), border-color var(--dur-fast) var(--ease-out), color var(--dur-fast) var(--ease-out), transform var(--dur-micro) var(--ease-press);
}
.sky-step-dot:hover { border-color: var(--line-strong); color: var(--ink); }
.sky-step-dot.is-current {
  background: var(--accent);
  border-color: var(--accent);
  color: var(--accent-ink);
}
.sky-topo-inspector-inner {
  padding: 11px 16px;
  border-top: 1px solid var(--line);
  font-size: 13.5px;
  color: var(--ink-soft);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}
.sky-ref-chip {
  font-family: var(--font-mono);
  font-size: 11.5px;
  color: var(--muted);
  background: var(--surface);
  padding: 2px 7px;
  border-radius: 3px;
  white-space: nowrap;
  flex-shrink: 0;
}
.sky-diag-list {
  display: grid;
  gap: 8px;
  padding: 12px 16px;
  border-top: 1px solid var(--line);
  background: var(--bg);
}
.sky-diag {
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 4px 10px;
  font-size: 13px;
  padding: 6px 10px;
  border-left: 2px solid var(--muted);
  background: var(--surface);
}
.sky-diag strong { flex-shrink: 0; white-space: nowrap; }
.sky-diag[data-level="warn"] { border-left-color: var(--warn); }
.sky-diag[data-level="danger"] { border-left-color: var(--danger); }
.sky-diag[data-level="ok"] { border-left-color: var(--ok); }

/* --- Plan Decision Tree (Smooth Grid Collapse) --- */
.sky-plan-why {
  margin-bottom: 12px;
  padding: 10px 14px;
  background: var(--bg);
  border-radius: var(--radius-sm);
  font-size: 13.5px;
  color: var(--ink-soft);
}
.sky-plan-why summary { cursor: pointer; font-weight: 500; color: var(--ink); }
.sky-plan-asks-bar {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px 10px;
  margin-bottom: 16px;
  padding: 9px 13px;
  background: var(--bg);
  border-left: 2.5px solid var(--accent);
  border-radius: 0 var(--radius-sm) var(--radius-sm) 0;
}
.sky-plan-asks-lbl {
  font-size: 12px;
  font-weight: 600;
  color: var(--accent);
  white-space: nowrap;
}
.sky-plan-asks-pills {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.sky-plan-ask-pill {
  text-decoration: none;
  font-size: 12px;
  color: var(--ink-soft);
  background: var(--canvas);
  padding: 3px 9px;
  border-radius: 99px;
  box-shadow: 0 0 0 1px var(--line);
  transition: color var(--dur-micro) ease, box-shadow var(--dur-micro) ease, background-color var(--dur-micro) ease;
}
.sky-plan-ask-pill:hover { color: var(--accent); box-shadow: 0 0 0 1px var(--accent); }
.sky-plan-ask-pill.is-done { background: var(--ok-soft); color: var(--ok); box-shadow: 0 0 0 1px var(--ok); }
.sky-claim {
  border-left: 1.5px solid var(--line);
  margin: 12px 0 12px 4px;
  padding-left: 16px;
  transition: border-color var(--dur-fast) ease;
}
.sky-claim[data-depth="0"] {
  border-left: 2px solid var(--line-strong);
  margin-left: 0;
  padding-left: 18px;
  padding-top: 4px;
  padding-bottom: 8px;
}
.sky-claim-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 6px 10px;
}
.sky-claim-head .sky-comment-trigger { opacity: 0; }
.sky-claim-head:hover .sky-comment-trigger,
.sky-claim-head:focus-within .sky-comment-trigger { opacity: 0.92; }
.sky-claim-toggle {
  appearance: none;
  border: 0;
  background: transparent;
  padding: 2px 0;
  text-align: left;
  font-family: inherit;
  font-size: 15px;
  font-weight: 500;
  color: var(--ink);
  cursor: pointer;
  display: flex;
  align-items: baseline;
  gap: 8px;
  line-height: 1.55;
  flex: 1 1 200px;
  min-width: 0;
  overflow-wrap: anywhere;
}
.sky-claim-head .sky-ref-chip {
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
}
.sky-claim-caret {
  display: inline-block;
  width: 12px;
  font-size: 11px;
  color: var(--muted);
  transition: transform var(--dur-fast) var(--ease-spring);
}
.sky-claim.is-collapsed > .sky-claim-head .sky-claim-caret { transform: rotate(-90deg); }
.sky-level-tag {
  font-size: 11px;
  font-weight: 600;
  color: var(--muted);
  background: var(--surface);
  padding: 1px 6px;
  border-radius: 3px;
  flex-shrink: 0;
}
.sky-claim[data-level="what"] > .sky-claim-head .sky-level-tag {
  color: var(--accent);
  background: var(--accent-soft);
}
.sky-exhibit {
  margin: 10px 0;
  background: var(--bg);
  border: 0;
  box-shadow: inset 0 0 0 0.5px var(--line);
  border-radius: var(--radius-sm);
  overflow: hidden;
  transition: box-shadow var(--dur-fast) ease;
}
.sky-exhibit.is-dirty { box-shadow: inset 0 0 0 1px var(--accent); }
.sky-exhibit-bar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 4px 10px;
  padding: 6px 12px;
  background: var(--surface);
  border-bottom: 1px solid var(--line);
  font-size: 12px;
  color: var(--muted);
}
.sky-exhibit-bar > span:first-child {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.sky-exhibit-bar .sky-ref-chip {
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
}
.sky-exhibit pre, .sky-schema-edit {
  margin: 0;
  padding: 12px 14px;
  font-family: var(--font-mono);
  font-size: 12.5px;
  line-height: 1.6;
  color: var(--ink);
  background: transparent;
  overflow-x: auto;
}
.sky-schema-edit {
  width: 100%;
  min-height: 84px;
  height: auto;
  overflow-y: hidden;
  border: 0;
  resize: vertical;
  outline: none;
}
.sky-mock-box {
  padding: 14px 16px;
  font-size: 13.5px;
  color: var(--ink-soft);
  background: var(--canvas);
}

/* --- Interactive Call-Stack Tree & Syntax-Highlighted Diff Code --- */
.sky-calls { padding: 6px 0; font-family: var(--font-mono); font-size: 12.5px; max-width: 760px; }
.sky-call-row {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 5px 12px;
  border-bottom: 1px solid var(--line);
  transition: background-color var(--dur-micro) ease;
}
.sky-call-row:last-child { border-bottom: 0; }
.sky-call-row:hover { background: var(--surface); }
.sky-call-op {
  width: 18px;
  height: 18px;
  border-radius: 3px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-weight: 700;
  font-size: 12px;
  flex-shrink: 0;
  background: var(--surface);
  color: var(--muted);
}
.sky-call-row[data-op="add"] .sky-call-op { background: var(--ok-soft); color: var(--ok); }
.sky-call-row[data-op="mod"] .sky-call-op { background: var(--warn-soft); color: var(--warn); }
.sky-call-row[data-op="del"] .sky-call-op { background: var(--danger-soft); color: var(--danger); }
.sky-call-name { color: var(--ink); flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.sky-call-ref {
  appearance: none;
  border: 1px solid var(--line);
  background: var(--bg);
  color: var(--accent);
  font-family: var(--font-mono);
  font-size: 11px;
  padding: 2px 7px;
  border-radius: 3px;
  cursor: pointer;
  flex-shrink: 0;
  transition: border-color var(--dur-micro) ease, background-color var(--dur-micro) ease;
}
.sky-call-ref:hover { border-color: var(--accent); background: var(--accent-soft); }

.sky-code-block {
  font-family: var(--font-mono);
  font-size: 12.5px;
  line-height: 1.62;
  overflow-x: auto;
  padding: 6px 0;
}
.sky-code-line {
  display: grid;
  grid-template-columns: 38px 18px minmax(0, 1fr) 26px;
  align-items: baseline;
  padding: 1px 8px 1px 0;
  white-space: pre;
}
.sky-code-line:hover { background: var(--surface); }
.sky-code-line[data-diff="add"] { background: var(--ok-soft); }
.sky-code-line[data-diff="del"] { background: var(--danger-soft); }
.sky-code-line[data-diff="mod"] { background: var(--warn-soft); }
.sky-code-ln { text-align: right; padding-right: 10px; color: var(--muted); font-size: 11px; user-select: none; opacity: 0.72; }
.sky-code-gut { text-align: center; font-weight: 700; user-select: none; }
.sky-code-line[data-diff="add"] .sky-code-gut { color: var(--ok); }
.sky-code-line[data-diff="del"] .sky-code-gut { color: var(--danger); }
.sky-code-line[data-diff="mod"] .sky-code-gut { color: var(--warn); }
.sky-code-src { color: var(--ink); }
.sky-hl-kw { color: var(--accent); font-weight: 600; }
.sky-hl-str { color: var(--ok); }
.sky-hl-cmt { color: var(--muted); font-style: italic; }
.sky-hl-num { color: var(--warn); }
.sky-line-cmt {
  appearance: none;
  border: 0;
  background: transparent;
  color: var(--muted);
  font-size: 13px;
  line-height: 1;
  cursor: pointer;
  opacity: 0;
  border-radius: 3px;
  transition: opacity var(--dur-micro) ease, background-color var(--dur-micro) ease, color var(--dur-micro) ease;
}
.sky-code-line:hover .sky-line-cmt, .sky-line-cmt:focus { opacity: 0.9; }
.sky-line-cmt:hover { background: var(--accent-soft); color: var(--accent); }
.is-jump-flash { animation: skyJumpFlash 1.35s var(--ease-out); }
@keyframes skyJumpFlash {
  0% { box-shadow: 0 0 0 3px var(--accent); }
  100% { box-shadow: 0 0 0 0 transparent; }
}

/* --- High-Density Editorial Micro-Blocks: KV, Callout, Tree --- */
.sky-kv {
  margin: 0;
  display: grid;
  grid-template-columns: 1fr;
  border-top: 1px solid var(--line);
}
.sky-kv[data-cols="2"] {
  grid-template-columns: repeat(auto-fit, minmax(230px, 1fr));
  gap: 0 22px;
}
.sky-kv-row {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  gap: 12px;
  padding: 8px 0;
  border-bottom: 1px solid var(--line);
  font-size: 13px;
}
.sky-kv-key { color: var(--muted); flex-shrink: 0; }
.sky-kv-val {
  margin: 0;
  text-align: right;
  font-family: var(--font-mono);
  font-weight: 500;
  color: var(--ink);
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 2px;
}
.sky-kv-row[data-tone="accent"] .sky-kv-val { color: var(--accent); }
.sky-kv-row[data-tone="ok"] .sky-kv-val { color: var(--ok); }
.sky-kv-row[data-tone="warn"] .sky-kv-val { color: var(--warn); }
.sky-kv-row[data-tone="danger"] .sky-kv-val { color: var(--danger); }
.sky-kv-note { font-family: var(--font-sans); font-weight: 400; font-size: 11.5px; color: var(--muted); }

.sky-callout {
  padding: 13px 15px;
  border-radius: 0 var(--radius-sm) var(--radius-sm) 0;
  border-left: 3px solid var(--accent);
  background: var(--surface);
  font-size: 13.5px;
}
.sky-callout[data-tone="ok"] { border-left-color: var(--ok); background: var(--ok-soft); }
.sky-callout[data-tone="warn"] { border-left-color: var(--warn); background: var(--warn-soft); }
.sky-callout[data-tone="danger"] { border-left-color: var(--danger); background: var(--danger-soft); }
.sky-callout-head { display: flex; align-items: center; gap: 8px; margin-bottom: 6px; font-size: 13.5px; color: var(--ink); }
.sky-callout-tag {
  font-size: 10.5px;
  font-weight: 600;
  padding: 1px 6px;
  border-radius: 3px;
  background: var(--canvas);
  color: var(--accent);
  border: 1px solid var(--line);
}
.sky-callout[data-tone="ok"] .sky-callout-tag { color: var(--ok); }
.sky-callout[data-tone="warn"] .sky-callout-tag { color: var(--warn); }
.sky-callout[data-tone="danger"] .sky-callout-tag { color: var(--danger); }
.sky-callout-body .sky-prose { max-width: none; }
.sky-callout-body .sky-prose p:last-child { margin-bottom: 0; }

.sky-tree {
  border: 1px solid var(--line);
  border-radius: var(--radius-sm);
  background: var(--bg);
  padding: 6px 0;
  font-family: var(--font-mono);
  font-size: 12.5px;
}
.sky-tree-row {
  display: flex;
  align-items: baseline;
  gap: 8px;
  padding: 4px 12px;
  border-bottom: 1px solid var(--line);
}
.sky-tree-row:last-child { border-bottom: 0; }
.sky-tree-row.is-dir .sky-tree-name { font-weight: 600; color: var(--ink); }
.sky-tree-icon { color: var(--accent); width: 10px; flex-shrink: 0; }
.sky-tree-name { color: var(--ink-soft); white-space: nowrap; }
.sky-tree-badge {
  font-size: 10.5px;
  padding: 1px 6px;
  border-radius: 3px;
  background: var(--accent-soft);
  color: var(--accent);
  flex-shrink: 0;
}
.sky-tree-note {
  margin-left: auto;
  font-family: var(--font-sans);
  font-size: 12px;
  color: var(--muted);
  text-align: right;
}

/* --- Contextual Ask / Decision Node --- */
.sky-ask {
  margin: 12px 0;
  padding: 13px 16px;
  max-width: 760px;
  background: var(--bg);
  border-left: 2.5px solid var(--accent);
  border-radius: 0 var(--radius-sm) var(--radius-sm) 0;
  scroll-margin-top: 72px;
  transition: border-color var(--dur-base) var(--ease-out), background-color var(--dur-base) var(--ease-out);
}
.sky-ask.is-answered { border-left-color: var(--ok); }
.sky-ask-title {
  font-size: 14px;
  font-weight: 600;
  color: var(--ink);
  margin-bottom: 10px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.sky-ask-opts { display: grid; gap: 6px; }
.sky-opt {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 9px 12px;
  border-radius: var(--radius-sm);
  border: 1px solid var(--line);
  background: var(--canvas);
  cursor: pointer;
  font-size: 13.5px;
  color: var(--ink-soft);
  transition: border-color var(--dur-fast) var(--ease-out), background-color var(--dur-fast) var(--ease-out), color var(--dur-fast) var(--ease-out), transform var(--dur-micro) var(--ease-press);
}
.sky-opt:active { transform: scale(0.99); }
.sky-opt:hover { border-color: var(--line-strong); color: var(--ink); }
.sky-opt.is-selected {
  border-color: var(--accent);
  background: var(--accent-soft);
  color: var(--ink);
  font-weight: 500;
}
.sky-opt input {
  position: absolute;
  opacity: 0;
  pointer-events: none;
}
.sky-opt-box {
  width: 17px;
  height: 17px;
  border-radius: 50%;
  border: 1.5px solid var(--line-strong);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  background: var(--canvas);
  transition: border-color var(--dur-fast) var(--ease-out), background-color var(--dur-fast) var(--ease-out);
}
.sky-opt[data-multi="true"] .sky-opt-box { border-radius: 4px; }
.sky-opt.is-selected .sky-opt-box {
  border-color: var(--accent);
  background: var(--accent);
  color: var(--accent-ink);
}
.sky-ask-note {
  margin-top: 8px;
  width: 100%;
  border: 1px solid var(--line);
  background: var(--canvas);
  color: var(--ink);
  font-family: inherit;
  font-size: 13px;
  padding: 7px 10px;
  border-radius: var(--radius-sm);
  transition: border-color var(--dur-micro) ease;
}
.sky-ask-note:focus { outline: none; border-color: var(--accent); }

/* --- Causal Sandbox & 3D Cutaway Lab --- */
.sky-sandbox {
  background: var(--canvas);
  border: 1px solid var(--line);
  border-radius: var(--radius);
  overflow: hidden;
}
.sky-chapters {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
  padding: 9px 14px;
  background: var(--bg);
  border-bottom: 1px solid var(--line);
}
.sky-chap-btn {
  appearance: none;
  border: 1px solid transparent;
  background: transparent;
  color: var(--ink-soft);
  font-family: inherit;
  font-size: 12.5px;
  font-weight: 500;
  padding: 5px 11px;
  border-radius: var(--radius-sm);
  cursor: pointer;
  white-space: nowrap;
  transition: background-color var(--dur-fast) var(--ease-out), border-color var(--dur-fast) var(--ease-out), color var(--dur-fast) var(--ease-out), transform var(--dur-micro) var(--ease-press);
}
.sky-chap-btn:hover { background: var(--surface); color: var(--ink); }
.sky-chap-btn.is-active {
  background: var(--accent);
  border-color: var(--accent);
  color: var(--accent-ink);
  box-shadow: 0 2px 8px -3px rgba(0, 0, 0, 0.22);
}
.sky-chap-note {
  padding: 9px 16px;
  font-size: 13px;
  color: var(--muted);
  border-bottom: 1px solid var(--line);
  background: var(--canvas);
  transition: opacity var(--dur-fast) ease;
}
.sky-sb-grid {
  display: grid;
  grid-template-columns: minmax(260px, 1fr) minmax(290px, 1.18fr);
}
.sky-sb-left {
  padding: 20px;
  border-right: 1px solid var(--line);
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.sky-sb-right {
  padding: 18px 20px;
  display: flex;
  flex-direction: column;
  gap: 14px;
  background: var(--bg);
}
.sky-slider-row { display: grid; gap: 5px; }
.sky-slider-top { display: flex; justify-content: space-between; align-items: baseline; font-size: 13.5px; }
.sky-slider-val { font-family: var(--font-mono); font-weight: 600; color: var(--ink); min-width: 56px; text-align: right; }
.sky-slider-note { font-size: 12px; color: var(--muted); }
.sky-range {
  -webkit-appearance: none;
  appearance: none;
  width: 100%;
  height: 24px;
  background: transparent;
  cursor: pointer;
}
.sky-range::-webkit-slider-runnable-track {
  height: 4px;
  border-radius: 99px;
  background: linear-gradient(
    to right,
    var(--accent) 0%,
    var(--accent) var(--pct, 50%),
    var(--surface-strong) var(--pct, 50%),
    var(--surface-strong) 100%
  );
}
.sky-range::-webkit-slider-thumb {
  -webkit-appearance: none;
  appearance: none;
  width: 16px;
  height: 16px;
  margin-top: -6px;
  border-radius: 50%;
  background: var(--canvas);
  border: 2px solid var(--accent);
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.18);
  transition: transform var(--dur-micro) var(--ease-spring), box-shadow var(--dur-micro) ease, background-color var(--dur-micro) ease;
}
.sky-range:hover::-webkit-slider-thumb {
  transform: scale(1.14);
  box-shadow: 0 0 0 4px var(--accent-soft), 0 2px 6px rgba(0, 0, 0, 0.18);
}
.sky-range:active::-webkit-slider-thumb {
  transform: scale(1.04);
  background: var(--accent);
}
.sky-range.is-sweet-spot::-webkit-slider-thumb {
  border-color: var(--ok);
  background: var(--ok);
  box-shadow: 0 0 0 6px var(--ok-soft), 0 2px 6px rgba(0, 0, 0, 0.16);
  transform: scale(1.16);
}
.sky-range::-moz-range-track {
  height: 4px;
  border-radius: 99px;
  background: var(--surface-strong);
}
.sky-range::-moz-range-progress {
  height: 4px;
  border-radius: 99px;
  background: var(--accent);
}
.sky-range::-moz-range-thumb {
  width: 16px;
  height: 16px;
  border-radius: 50%;
  background: var(--canvas);
  border: 2px solid var(--accent);
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.18);
}
.sky-readouts {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(120px, 1fr));
  gap: 10px;
}
.sky-readout {
  padding: 12px 13px;
  background: var(--canvas);
  border: 0;
  border-radius: var(--radius-sm);
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.03);
}
.sky-readout-lbl { font-size: 11.5px; color: var(--muted); letter-spacing: 0.01em; }
.sky-readout-num {
  margin-top: 4px;
  font-family: var(--font-display);
  font-size: 24px;
  font-weight: 600;
  line-height: 1.1;
  color: var(--ink);
}
.sky-readout-bar {
  margin-top: 8px;
  height: 4px;
  background: var(--surface-strong);
  border-radius: 99px;
  overflow: hidden;
}
/* GPU-composited scaleX bar (zero layout reflow!) */
.sky-readout-fill {
  width: 100%;
  height: 100%;
  background: var(--accent);
  border-radius: 99px;
  transform-origin: left center;
  transform: scaleX(0.5);
  transition: transform var(--dur-micro) var(--ease-out), background-color var(--dur-fast) ease;
}
.sky-readout[data-state="ok"] .sky-readout-fill { background: var(--ok); }
.sky-readout[data-state="warn"] .sky-readout-fill { background: var(--warn); }
.sky-readout[data-state="danger"] .sky-readout-fill { background: var(--danger); }
.sky-verdict-live {
  margin-top: auto;
  padding: 13px 15px;
  border-radius: 0 var(--radius-sm) var(--radius-sm) 0;
  border-left: 3px solid var(--ok);
  background: var(--ok-soft);
  transition: border-color var(--dur-base) var(--ease-out), background-color var(--dur-base) var(--ease-out);
}
.sky-verdict-live[data-tone="warn"] { border-left-color: var(--warn); background: var(--warn-soft); }
.sky-verdict-live[data-tone="danger"] { border-left-color: var(--danger); background: var(--danger-soft); }
.sky-verdict-live-title { font-size: 14.5px; font-weight: 600; color: var(--ink); }
.sky-verdict-live-detail { margin-top: 4px; font-size: 13px; color: var(--ink-soft); }
.sky-3d-stage {
  position: relative;
  border: 0;
  border-radius: var(--radius-sm);
  background: var(--canvas);
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.03), inset 0 0 0 1px var(--line);
  overflow: hidden;
}
.sky-3d-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 8px 12px;
  border-bottom: 1px solid var(--line);
  font-size: 12px;
  color: var(--muted);
  background: var(--surface);
}
.sky-3d-canvas-wrap {
  position: relative;
}
.sky-3d-canvas {
  display: block;
  width: 100%;
  height: 300px;
  cursor: grab;
  touch-action: pan-y;
  background-image: radial-gradient(var(--grid-dot) 1px, transparent 1px);
  background-size: 18px 18px;
}
.sky-3d-canvas:active { cursor: grabbing; }
.sky-3d-inspect {
  position: absolute;
  top: 10px;
  right: 10px;
  max-width: calc(100% - 20px);
  padding: 4px 10px;
  border-radius: 99px;
  background: var(--canvas);
  border: 1px solid var(--accent);
  color: var(--ink);
  font-size: 11.5px;
  font-weight: 500;
  box-shadow: 0 6px 18px rgba(0, 0, 0, 0.10);
  pointer-events: none;
  opacity: 0;
  transform: translateY(-4px);
  transition: opacity var(--dur-fast) var(--ease-out), transform var(--dur-fast) var(--ease-spring);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.sky-3d-inspect.is-show {
  opacity: 0.96;
  transform: translateY(0);
}
.sky-3d-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px 10px;
  padding: 7px 12px;
  border-top: 1px solid var(--line);
  background: var(--surface);
  font-size: 11.5px;
  color: var(--muted);
}
.sky-3d-views {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  background: var(--bg);
  padding: 2px;
  border-radius: var(--radius-sm);
  border: 1px solid var(--line);
}
.sky-3d-pill {
  appearance: none;
  border: 1px solid transparent;
  background: transparent;
  color: var(--muted);
  font-family: inherit;
  font-size: 11px;
  font-weight: 500;
  padding: 3px 8px;
  border-radius: calc(var(--radius-sm) - 1px);
  cursor: pointer;
  white-space: nowrap;
  transition: background-color var(--dur-micro) ease, color var(--dur-micro) ease, border-color var(--dur-micro) ease;
}
.sky-3d-pill:hover { color: var(--ink); background: var(--surface-strong); }
.sky-3d-pill.is-active,
.sky-3d-pill[aria-pressed="true"] {
  background: var(--canvas);
  border-color: var(--line-strong);
  color: var(--accent);
  font-weight: 600;
}
.sky-3d-pill[data-audio-toggle] {
  border-color: var(--line);
  background: var(--canvas);
  color: var(--ink-soft);
}
.sky-3d-pill[data-audio-toggle][aria-pressed="true"] {
  border-color: var(--accent);
  background: var(--accent-soft);
  color: var(--accent);
}
.sky-3d-xray-ctrl {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  flex: 1 1 130px;
  max-width: 210px;
  min-width: 112px;
  font-size: 11px;
  color: var(--ink-soft);
}
.sky-xray-range {
  -webkit-appearance: none;
  appearance: none;
  flex: 1;
  min-width: 56px;
  height: 18px;
  background: transparent;
  cursor: pointer;
}
.sky-xray-range::-webkit-slider-runnable-track {
  height: 3px;
  border-radius: 99px;
  background: linear-gradient(to right, var(--accent) 0%, var(--accent) var(--pct, 0%), var(--surface-strong) var(--pct, 0%), var(--surface-strong) 100%);
}
.sky-xray-range::-webkit-slider-thumb {
  -webkit-appearance: none;
  appearance: none;
  width: 12px;
  height: 12px;
  margin-top: -4.5px;
  border-radius: 50%;
  background: var(--canvas);
  border: 1.8px solid var(--accent);
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.16);
}
.sky-3d-xray-val {
  font-family: var(--font-mono);
  font-size: 10.5px;
  color: var(--muted);
  min-width: 28px;
  text-align: right;
}
.sky-3d-hint {
  position: absolute;
  right: 10px;
  bottom: 10px;
  padding: 3px 8px;
  border-radius: 99px;
  background: var(--surface);
  color: var(--muted);
  font-size: 11px;
  pointer-events: none;
  opacity: 0.88;
  transition: opacity var(--dur-base) var(--ease-out), transform var(--dur-base) var(--ease-out);
}
.sky-3d-hint.is-dismissed {
  opacity: 0;
  transform: translateY(4px);
}
.sky-tally-strip {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  padding: 0 12px;
  min-height: 0;
}
.sky-tally-strip:not(:empty) {
  padding: 8px 12px;
  border-top: 1px solid var(--line);
  background: var(--surface);
}
.sky-tally-chip {
  font-family: var(--font-mono);
  font-size: 11px;
  padding: 3px 8px;
  border-radius: 3px;
  background: var(--canvas);
  border: 1px solid var(--line);
  color: var(--ink-soft);
}
.sky-tally-chip[data-tone="ok"] { border-color: var(--ok); color: var(--ok); background: var(--ok-soft); }
.sky-tally-chip[data-tone="warn"] { border-color: var(--warn); color: var(--warn); background: var(--warn-soft); }
.sky-tally-chip[data-tone="danger"] { border-color: var(--danger); color: var(--danger); background: var(--danger-soft); }

/* --- High-Density Visual Charts, Small-Multiples Cases & Interactive UI Mockups --- */
.sky-chart-wrap {
  background: var(--canvas);
  border: 1px solid var(--line);
  border-radius: var(--radius);
  padding: 16px 18px;
}
.sky-chart-legend {
  display: flex;
  flex-wrap: wrap;
  gap: 14px;
  margin-bottom: 10px;
  font-size: 12.5px;
  color: var(--ink-soft);
}
.sky-legend-item { display: inline-flex; align-items: center; gap: 6px; }
.sky-legend-dot { width: 12px; height: 3px; border-radius: 2px; display: inline-block; }
.sky-legend-dot.is-dashed { height: 0; border-top: 2.5px dashed var(--danger); background: transparent !important; }
.sky-chart-svg { display: block; width: 100%; height: auto; }
.sky-chart-wrap[data-chart-bind] .sky-chart-svg {
  cursor: ew-resize;
  touch-action: pan-y;
  user-select: none;
}
.sky-chart-wrap[data-chart-bind].is-scrubbing [data-ph-line] {
  stroke-width: 2;
  stroke-dasharray: none;
}
.sky-chart-scrub-hint {
  margin-top: 6px;
  display: flex;
  justify-content: flex-end;
  font-size: 11.5px;
  color: var(--muted);
}
.sky-chart-live-bar {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
  color: var(--muted);
  background: var(--surface);
  padding: 3px 10px;
  border-radius: 99px;
}
.sky-chart-live-bar strong { font-family: var(--font-mono); color: var(--ink); font-weight: 600; }
.sky-chart-playhead { transition: opacity var(--dur-fast) ease; }
.sky-bars-wrap { display: grid; gap: 13px; }
.sky-bar-meta { display: flex; justify-content: space-between; align-items: baseline; gap: 12px; font-size: 13.5px; margin-bottom: 5px; }
.sky-bar-label { font-weight: 500; color: var(--ink); }
.sky-bar-val { font-family: var(--font-mono); font-size: 13px; font-weight: 600; color: var(--ink); }
.sky-bar-note { font-family: var(--font-sans); font-weight: 400; color: var(--muted); font-size: 12px; }
.sky-bar-track { height: 7px; border-radius: 4px; background: var(--surface-strong); overflow: hidden; }
.sky-bar-fill { width: 100%; height: 100%; border-radius: 4px; transform-origin: left center; background: var(--accent); transition: transform var(--dur-base) var(--ease-out); }
.sky-bar-row[data-tone="ok"] .sky-bar-fill { background: var(--ok); }
.sky-bar-row[data-tone="warn"] .sky-bar-fill { background: var(--warn); }
.sky-bar-row[data-tone="danger"] .sky-bar-fill { background: var(--danger); }
.sky-bar-row[data-tone="muted"] .sky-bar-fill { background: var(--muted); }
.sky-phase-track { display: flex; height: 28px; border-radius: var(--radius-sm); overflow: hidden; gap: 2px; }
.sky-phase-seg { display: flex; align-items: center; justify-content: center; font-size: 11px; font-weight: 500; color: #fff; background: var(--accent); padding: 0 4px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.sky-phase-seg[data-tone="ok"] { background: var(--ok); }
.sky-phase-seg[data-tone="warn"] { background: var(--warn); }
.sky-phase-seg[data-tone="danger"] { background: var(--danger); }
.sky-phase-seg[data-tone="muted"] { background: var(--muted); }
.sky-phase-grid { margin-top: 14px; display: grid; grid-template-columns: repeat(auto-fit, minmax(175px, 1fr)); gap: 12px; }
.sky-phase-title { font-size: 13px; font-weight: 600; color: var(--ink); display: flex; align-items: center; gap: 6px; }
.sky-phase-dot { width: 7px; height: 7px; border-radius: 50%; background: var(--accent); display: inline-block; }
.sky-phase-item[data-tone="ok"] .sky-phase-dot { background: var(--ok); }
.sky-phase-item[data-tone="warn"] .sky-phase-dot { background: var(--warn); }
.sky-phase-item[data-tone="danger"] .sky-phase-dot { background: var(--danger); }
.sky-phase-note { margin-top: 3px; font-size: 12.5px; color: var(--muted); }

.sky-cases-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(225px, 1fr));
  gap: 14px;
}
.sky-cases-grid[data-count="4"] {
  grid-template-columns: repeat(4, minmax(0, 1fr));
}
.sky-broadsheet-stage .sky-cases-grid[data-count="4"],
.sky-span-6 .sky-cases-grid,
.sky-span-7 .sky-cases-grid {
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}
@media (max-width: 960px) {
  .sky-cases-grid[data-count="4"] { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
@media (max-width: 540px) {
  .sky-cases-grid[data-count="4"],
  .sky-broadsheet-stage .sky-cases-grid[data-count="4"] { grid-template-columns: 1fr; }
}
.sky-case {
  padding: 15px 16px;
  background: var(--bg);
  border: 1px solid transparent;
  border-top: 2px solid var(--line-strong);
  border-radius: var(--radius-sm);
  display: flex;
  flex-direction: column;
  gap: 8px;
  transition: border-color var(--dur-fast) var(--ease-out), background-color var(--dur-fast) var(--ease-out), transform var(--dur-fast) var(--ease-spring), box-shadow var(--dur-fast) ease;
}
.sky-case.is-resonating {
  border-color: var(--accent);
  background: var(--accent-soft);
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.05);
}
.sky-case[data-tone="ok"] { border-top-color: var(--ok); }
.sky-case[data-tone="warn"] { border-top-color: var(--warn); }
.sky-case[data-tone="danger"] { border-top-color: var(--danger); }
.sky-case[data-tone="accent"] { border-top-color: var(--accent); }
.sky-case-head { display: flex; justify-content: space-between; align-items: baseline; gap: 8px; }
.sky-case-title { font-size: 14.5px; font-weight: 600; color: var(--ink); }
.sky-case-metric { font-family: var(--font-mono); font-size: 11.5px; color: var(--muted); background: var(--surface); padding: 2px 6px; border-radius: 3px; white-space: nowrap; }
.sky-case-body { font-size: 13.5px; color: var(--ink-soft); line-height: 1.58; }
.sky-case-action { margin-top: auto; padding-top: 8px; border-top: 1px solid var(--line); font-size: 12.5px; color: var(--accent); font-weight: 500; }
.sky-case-btns {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  padding-top: 4px;
}
.sky-resonate-btn {
  appearance: none;
  border: 1px solid var(--line-strong);
  background: var(--canvas);
  color: var(--ink);
  font-family: inherit;
  font-size: 12px;
  font-weight: 500;
  padding: 4px 10px;
  border-radius: 99px;
  cursor: pointer;
  transition: border-color var(--dur-fast) ease, background-color var(--dur-fast) ease, color var(--dur-fast) ease, transform var(--dur-micro) var(--ease-press);
}
.sky-resonate-btn:hover { border-color: var(--accent); color: var(--accent); }
.sky-resonate-btn:active { transform: scale(0.97); }
.sky-resonate-btn.is-fix {
  background: var(--accent-soft);
  border-color: transparent;
  color: var(--accent);
}
.sky-resonate-btn.is-fix:hover { background: var(--accent); color: var(--accent-ink); }
.sky-pin-jump {
  appearance: none;
  border: 0;
  background: transparent;
  color: var(--accent);
  font-family: inherit;
  font-size: 12px;
  font-weight: 600;
  padding: 1px 4px;
  cursor: pointer;
  text-decoration: underline;
  text-underline-offset: 2px;
}
.sky-pin-jump:hover { opacity: 0.78; }

.sky-mock-device {
  background: var(--canvas);
  border: 1px solid var(--line-strong);
  border-radius: var(--radius);
  overflow: hidden;
  max-width: 760px;
}
.sky-mock-device[data-device="mobile"] { max-width: 375px; border-radius: 22px; border-width: 2px; }
.sky-mock-chrome {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 9px 14px;
  background: var(--surface);
  border-bottom: 1px solid var(--line);
  font-size: 12px;
  color: var(--muted);
}
.sky-mock-dots { display: inline-flex; gap: 5px; }
.sky-mock-dots i { width: 8px; height: 8px; border-radius: 50%; background: var(--line-strong); display: inline-block; }
.sky-mock-bar-title { font-weight: 500; color: var(--ink-soft); }
.sky-mock-live-tag { font-size: 11.5px; color: var(--accent); }
.sky-mock-stage { padding: 18px 20px; }
.sky-mock-pane { display: none; }
.sky-mock-pane.is-active { display: block; animation: skyPopIn var(--dur-fast) var(--ease-spring); }
.sky-mock-headline { font-size: 16px; font-weight: 600; color: var(--ink); margin-bottom: 6px; }
.sky-mock-desc { margin: 0 0 14px; font-size: 13.5px; color: var(--muted); }
.sky-mock-list { display: grid; gap: 7px; margin-bottom: 14px; }
.sky-mock-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 10px;
  padding: 8px 11px;
  border-radius: var(--radius-sm);
  background: var(--bg);
  border: 1px solid var(--line);
  font-size: 13px;
}
.sky-mock-pill { font-family: var(--font-mono); font-size: 11.5px; padding: 2px 7px; border-radius: 3px; background: var(--surface); color: var(--ink-soft); }
.sky-mock-pill[data-tone="ok"] { background: var(--ok-soft); color: var(--ok); }
.sky-mock-pill[data-tone="warn"] { background: var(--warn-soft); color: var(--warn); }
.sky-mock-pill[data-tone="accent"] { background: var(--accent-soft); color: var(--accent); }
.sky-mock-actions { display: flex; gap: 8px; flex-wrap: wrap; }
.sky-comp-field {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 7px 0;
  border-bottom: 1px solid var(--line);
  font-size: 13px;
}
.sky-comp-lbl { color: var(--muted); width: 48px; flex-shrink: 0; font-size: 12px; }
.sky-comp-chip {
  background: var(--surface);
  border: 1px solid var(--line);
  padding: 2px 8px;
  border-radius: 99px;
  font-size: 12px;
  color: var(--ink);
}
.sky-comp-footer {
  margin-top: 14px;
  padding-top: 12px;
  border-top: 1px solid var(--line);
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.sky-mock-popover {
  position: relative;
  max-width: 316px;
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-sm);
  background: var(--canvas);
  box-shadow: 0 10px 26px rgba(0, 0, 0, 0.1);
  overflow: visible;
  display: grid;
}
.sky-pin-inline {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 17px;
  height: 17px;
  border-radius: 99px;
  background: var(--accent);
  color: var(--accent-ink);
  font-family: var(--font-mono);
  font-size: 10px;
  font-weight: 700;
  line-height: 1;
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.18);
}
.sky-mock-popover > .sky-pin-inline {
  position: absolute;
  top: -8px;
  right: -8px;
  z-index: 2;
}
.sky-btn-primary .sky-pin-inline {
  background: var(--canvas);
  color: var(--accent);
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.22);
}
.sky-mock-menu-item {
  appearance: none;
  border: 0;
  border-bottom: 1px solid var(--line);
  background: transparent;
  padding: 8px 12px;
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  font-family: inherit;
  font-size: 12.5px;
  color: var(--ink-soft);
  cursor: pointer;
  text-align: left;
}
.sky-mock-menu-item:last-child { border-bottom: 0; }
.sky-mock-menu-item:hover { background: var(--surface); color: var(--ink); }
.sky-mock-menu-item.is-active { background: var(--accent-soft); color: var(--accent); font-weight: 600; }
.sky-mock-menu-hint { font-family: var(--font-mono); font-size: 11px; color: var(--muted); }
.sky-mock-device[data-frame="terminal"] .sky-mock-stage {
  background: #14171D;
  color: #E5E8EE;
  font-family: var(--font-mono);
  font-size: 12.5px;
}
.sky-term-head { color: #8F96A4; font-size: 11.5px; margin-bottom: 8px; }
.sky-term-line { display: flex; gap: 8px; padding: 3px 0; align-items: baseline; }
.sky-term-prompt { color: #E08A2E; font-weight: 700; width: 12px; flex-shrink: 0; }
.sky-term-line[data-tone="ok"] .sky-term-prompt { color: #48A87E; }
.sky-term-val { margin-left: auto; color: #8F96A4; font-size: 11.5px; }
.sky-pin-list {
  margin-top: 14px;
  padding-top: 12px;
  border-top: 1px dashed var(--line-strong);
  display: grid;
  gap: 7px;
}
.sky-pin-item {
  display: flex;
  align-items: baseline;
  gap: 9px;
  font-size: 12.5px;
  color: var(--ink-soft);
}
.sky-pin-badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 20px;
  height: 20px;
  padding: 0 5px;
  border-radius: 99px;
  background: var(--accent);
  color: var(--accent-ink);
  font-family: var(--font-mono);
  font-size: 11px;
  font-weight: 700;
  flex-shrink: 0;
}

/* --- Comparison Table & Steps --- */
.sky-table-wrap { overflow-x: auto; border-top: 1px solid var(--line-strong); border-bottom: 1px solid var(--line-strong); }
.sky-table { width: 100%; border-collapse: collapse; font-size: 14px; text-align: left; }
.sky-table th {
  padding: 11px 14px;
  font-weight: 600;
  color: var(--ink);
  border-bottom: 1px solid var(--line-strong);
  background: var(--surface);
}
.sky-table td {
  padding: 11px 14px;
  color: var(--ink-soft);
  border-bottom: 1px solid var(--line);
  vertical-align: top;
}
.sky-table tr:last-child td { border-bottom: 0; }
.sky-steps-list {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 18px;
}
.sky-step-item { padding: 16px 0 0; border-top: 2px solid var(--line-strong); transition: border-color var(--dur-fast) ease, background-color var(--dur-fast) ease; }
.sky-step-item.is-scrolly-step {
  padding: 14px 14px 14px 14px;
  border-radius: var(--radius-sm);
  cursor: pointer;
}
.sky-step-item.is-scrolly-step:hover { background: var(--surface); }
.sky-step-item.is-scrolly-active {
  border-top-color: var(--accent);
  background: var(--accent-soft);
}
.sky-step-cam-tag {
  display: inline-block;
  margin-left: 6px;
  padding: 1px 6px;
  border-radius: 99px;
  background: var(--accent-soft);
  color: var(--accent);
  font-family: var(--font-sans);
  font-size: 10px;
  font-weight: 600;
}
.sky-step-idx { font-family: var(--font-mono); font-size: 12px; color: var(--accent); font-weight: 600; }
.sky-step-title { margin-top: 6px; font-size: 15px; font-weight: 600; color: var(--ink); }
.sky-step-detail { margin-top: 5px; font-size: 13.5px; color: var(--muted); }

/* --- Procedural Tactile Materiality (Zero External Assets, 95-4-1 Restrained Craft) --- */
:root[data-register="roastery"] body::after,
:root[data-register="editorial"] body::after {
  content: "";
  position: fixed;
  inset: 0;
  pointer-events: none;
  z-index: 999;
  opacity: 0.026;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.82' numOctaves='2' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E");
}
:root[data-register="rams"] .sky-3d-stage,
:root[data-register="rams"] .sky-sandbox,
:root[data-register="rams"] .sky-topo-wrap {
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.04), inset 0 1px 0 rgba(255, 255, 255, 0.55);
}
:root[data-register="rams"][data-theme="dark"] .sky-3d-stage,
:root[data-register="rams"][data-theme="dark"] .sky-sandbox,
:root[data-register="rams"][data-theme="dark"] .sky-topo-wrap {
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.28), inset 0 1px 0 rgba(255, 255, 255, 0.09);
}
:root[data-register="swiss"] .sky-3d-stage::before {
  content: "+";
  position: absolute;
  top: 4px;
  left: 6px;
  font-family: var(--font-mono);
  font-size: 10px;
  line-height: 1;
  color: var(--accent);
  opacity: 0.42;
  pointer-events: none;
  z-index: 2;
}

/* --- Inline Comments (Reversible & Non-Blocking) --- */
.sky-comment-trigger {
  appearance: none;
  border: 0;
  background: transparent;
  color: var(--muted);
  font-size: 12px;
  cursor: pointer;
  padding: 3px 7px;
  border-radius: 4px;
  opacity: 0.65;
  transition: opacity var(--dur-micro) ease, background-color var(--dur-micro) ease, color var(--dur-micro) ease;
}
.sky-comment-trigger:hover { opacity: 1; background: var(--surface); color: var(--ink); }
.sky-comment-pill {
  margin-top: 8px;
  padding: 8px 12px;
  background: var(--surface);
  border-left: 2px solid var(--accent);
  border-radius: 0 var(--radius-sm) var(--radius-sm) 0;
  font-size: 13px;
  color: var(--ink-soft);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  animation: skyPopIn var(--dur-fast) var(--ease-spring);
}
@keyframes skyPopIn {
  from { opacity: 0; transform: translateY(-4px); }
  to { opacity: 1; transform: translateY(0); }
}

/* --- Floating Respond Bar (Docked Bottom-Right, Reveals on Scroll or Interaction — Never Covers Above-the-Fold!) --- */
.sky-float-bar {
  position: fixed;
  right: 20px;
  bottom: 18px;
  z-index: 50;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 12px 8px 16px;
  background: var(--canvas);
  border: 1px solid var(--line-strong);
  border-radius: 999px;
  box-shadow: 0 10px 30px rgba(0, 0, 0, 0.12);
  max-width: calc(100vw - 24px);
  transform: translate3d(0, 0, 0);
  opacity: 1;
  transition: transform var(--dur-base) var(--ease-spring), opacity var(--dur-fast) var(--ease-out);
}
.sky-float-bar.is-hidden {
  transform: translate3d(0, 24px, 0);
  opacity: 0;
  pointer-events: none;
}
.sky-float-status { font-size: 13px; color: var(--ink-soft); white-space: nowrap; }

/* --- Respond Modal (Smooth Origin Fade+Scale) --- */
.sky-drawer-mask {
  position: fixed;
  inset: 0;
  z-index: 80;
  background: rgba(0, 0, 0, 0.36);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
  opacity: 0;
  visibility: hidden;
  pointer-events: none;
  transition: opacity var(--dur-fast) var(--ease-out), visibility 0s linear var(--dur-fast);
}
.sky-drawer-mask.is-open {
  opacity: 1;
  visibility: visible;
  pointer-events: auto;
  transition: opacity var(--dur-fast) var(--ease-out), visibility 0s;
}
.sky-drawer {
  width: min(560px, 100%);
  max-height: 85vh;
  overflow-y: auto;
  background: var(--canvas);
  border: 1px solid var(--line-strong);
  border-radius: var(--radius);
  padding: 22px;
  box-shadow: 0 22px 54px rgba(0, 0, 0, 0.22);
  transform: translateY(10px) scale(0.97);
  transition: transform var(--dur-base) var(--ease-spring);
}
.sky-drawer-mask.is-open .sky-drawer { transform: translateY(0) scale(1); }
.sky-drawer h3 { margin: 0 0 6px; font-family: var(--font-display); font-size: 20px; }
.sky-drawer pre {
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: var(--radius-sm);
  padding: 12px;
  font-family: var(--font-mono);
  font-size: 12px;
  white-space: pre-wrap;
  max-height: 260px;
  overflow-y: auto;
}
.sky-drawer-actions {
  margin-top: 14px;
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  justify-content: flex-end;
}

/* --- Calm Toast (Supports Undo action!) --- */
.sky-toast {
  position: fixed;
  top: 60px;
  right: 20px;
  z-index: 90;
  padding: 8px 14px;
  border-radius: var(--radius-sm);
  background: var(--ink);
  color: var(--bg);
  font-size: 13px;
  display: inline-flex;
  align-items: center;
  gap: 10px;
  opacity: 0;
  transform: translateY(-6px) scale(0.98);
  pointer-events: none;
  transition: opacity var(--dur-fast) var(--ease-out), transform var(--dur-fast) var(--ease-spring);
}
.sky-toast.is-show { opacity: 1; transform: translateY(0) scale(1); pointer-events: auto; }
.sky-toast-undo {
  appearance: none;
  border: 0;
  background: rgba(255, 255, 255, 0.18);
  color: inherit;
  font-family: inherit;
  font-size: 12px;
  padding: 2px 8px;
  border-radius: 3px;
  cursor: pointer;
}

/* --- 16:9 Presentation Deck Mode (Directional Fluid Travel) --- */
.sky-deck-nav { display: none; }
body[data-view="deck"] .sky-main {
  max-width: 1120px;
  min-height: calc(100vh - 110px);
  display: flex;
  flex-direction: column;
  justify-content: center;
  padding-bottom: 92px;
}
body[data-view="deck"] .sky-slide { display: none; }
body[data-view="deck"] .sky-slide.is-current-slide { display: block; }
body[data-view="deck"] .sky-slide.is-enter-next {
  animation: skySlideNext var(--dur-base) var(--ease-spring);
}
body[data-view="deck"] .sky-slide.is-enter-prev {
  animation: skySlidePrev var(--dur-base) var(--ease-spring);
}
@keyframes skySlideNext {
  from { opacity: 0; transform: translate3d(24px, 0, 0); }
  to { opacity: 1; transform: translate3d(0, 0, 0); }
}
@keyframes skySlidePrev {
  from { opacity: 0; transform: translate3d(-24px, 0, 0); }
  to { opacity: 1; transform: translate3d(0, 0, 0); }
}
body[data-view="deck"] .sky-deck-nav {
  display: flex;
  position: fixed;
  left: 50%;
  bottom: 18px;
  transform: translate3d(-50%, 0, 0);
  z-index: 55;
  align-items: center;
  gap: 10px;
  padding: 7px 14px;
  background: var(--canvas);
  border: 1px solid var(--line-strong);
  border-radius: 999px;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.12);
}
body[data-view="deck"] .sky-float-bar { display: none; }
/* GPU-composited scaleX Reading + Deck progress hairline */
.sky-read-progress,
.sky-deck-progress {
  position: fixed;
  top: 50px;
  left: 0;
  width: 100%;
  height: 2px;
  background: var(--accent);
  z-index: 45;
  transform-origin: left center;
  transform: scaleX(0);
  pointer-events: none;
}
.sky-read-progress {
  opacity: 0;
  transition: opacity var(--dur-fast) ease;
}
.sky-read-progress.is-visible { opacity: 0.72; }
body[data-view="deck"] .sky-read-progress { display: none; }
.sky-deck-progress {
  transition: transform var(--dur-base) var(--ease-spring);
  display: none;
}
body[data-view="deck"] .sky-deck-progress { display: block; }

/* --- Structural Layout B: Swiss Broadsheet (Left Sticky Thesis + Right Wide Stage) --- */
:root[data-layout="broadsheet"] .sky-main {
  max-width: 1360px;
}
.sky-broadsheet-grid {
  display: grid;
  grid-template-columns: 328px minmax(0, 1fr);
  gap: clamp(24px, 3vw, 44px);
  align-items: start;
}
.sky-broadsheet-rail {
  position: sticky;
  top: 66px;
  padding-right: clamp(18px, 2vw, 28px);
  border-right: 1px solid var(--line);
}
.sky-broadsheet-rail .sky-masthead {
  padding-bottom: 16px;
  margin-bottom: 16px;
}
.sky-broadsheet-rail .sky-title {
  font-size: clamp(22px, 2.2vw, 28px);
  line-height: 1.24;
}
.sky-broadsheet-rail .sky-subtitle {
  font-size: 13.5px;
  line-height: 1.58;
}
.sky-broadsheet-rail .sky-section {
  margin-bottom: 16px;
}
.sky-broadsheet-rail .sky-verdict {
  padding: 13px 14px;
}
.sky-broadsheet-rail .sky-verdict-lead {
  font-size: 15px;
  line-height: 1.52;
}
.sky-broadsheet-rail .sky-takeaways {
  grid-template-columns: 1fr;
  gap: 8px;
}
.sky-broadsheet-rail .sky-metrics {
  grid-template-columns: 1fr 1fr;
  border-top: 1px solid var(--line);
  border-bottom: 1px solid var(--line);
}
.sky-broadsheet-rail .sky-metric {
  padding: 10px 8px 10px 0 !important;
  border-right: 0;
  border-bottom: 1px solid var(--line);
}
.sky-broadsheet-rail .sky-metric:nth-last-child(-n+2) { border-bottom: 0; }
.sky-broadsheet-rail .sky-metric-val { font-size: 21px; }
.sky-broadsheet-rail .sky-metric:first-child .sky-metric-val { font-size: 24px; letter-spacing: -0.025em; }
.sky-broadsheet-toc {
  margin-top: 16px;
  padding-top: 14px;
  border-top: 1px solid var(--line);
  display: grid;
  gap: 4px;
}
.sky-broadsheet-toc a {
  display: flex;
  align-items: baseline;
  gap: 9px;
  padding: 5px 8px;
  border-radius: var(--radius-sm);
  text-decoration: none;
  font-size: 12.5px;
  color: var(--ink-soft);
  transition: background-color var(--dur-micro) ease, color var(--dur-micro) ease;
}
.sky-broadsheet-toc a:hover { background: var(--surface); color: var(--ink); }
.sky-toc-dot { width: 5px; height: 5px; border-radius: 50%; background: var(--accent); opacity: 0.55; flex-shrink: 0; margin-top: 6px; }
.sky-broadsheet-toc a:hover .sky-toc-dot { opacity: 1; }
.sky-broadsheet-stage { min-width: 0; }
.sky-broadsheet-stage > .sky-section:first-child { padding-top: 2px; }

/* --- Structural Layout C: Precision Cockpit (Compact Header+KPI Strip -> Hero Interactive Stage First) --- */
:root[data-layout="cockpit"] .sky-main {
  max-width: 1240px;
  padding-top: 18px;
}
.sky-cockpit-header {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 20px;
  flex-wrap: wrap;
  padding-bottom: 16px;
  border-bottom: 1px solid var(--line);
  margin-bottom: 20px;
}
.sky-cockpit-title-col { min-width: 260px; flex: 1; }
.sky-cockpit-title-col .sky-title { font-size: clamp(22px, 2.5vw, 30px); }
.sky-cockpit-title-col .sky-subtitle { margin-top: 5px; font-size: 13.5px; }
.sky-cockpit-kpis {
  display: flex;
  flex-wrap: wrap;
  gap: 0;
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: var(--radius-sm);
  overflow: hidden;
}
.sky-ck-kpi {
  padding: 8px 14px;
  border-right: 1px solid var(--line);
  display: flex;
  flex-direction: column;
  min-width: 96px;
}
.sky-ck-kpi:last-child { border-right: 0; }
.sky-ck-val { font-family: var(--font-mono); font-size: 17px; font-weight: 600; line-height: 1.2; color: var(--ink); }
.sky-ck-kpi[data-tone="accent"] .sky-ck-val { color: var(--accent); }
.sky-ck-kpi[data-tone="ok"] .sky-ck-val { color: var(--ok); }
.sky-ck-kpi[data-tone="warn"] .sky-ck-val { color: var(--warn); }
.sky-ck-kpi[data-tone="danger"] .sky-ck-val { color: var(--danger); }
.sky-ck-lbl { font-size: 11px; color: var(--muted); margin-top: 2px; }
.sky-cockpit-hero {
  margin-bottom: 28px;
}
.sky-cockpit-hero .sky-section { margin-bottom: 0; }
.sky-cockpit-lower {
  display: grid;
  grid-template-columns: repeat(12, minmax(0, 1fr));
  gap: 20px 22px;
  padding-top: 22px;
  border-top: 1px solid var(--line);
  align-items: start;
}
.sky-cockpit-lower > .sky-section { margin-bottom: 0; min-width: 0; }

/* Deck mode cleanly flattens structural wrappers into 16:9 single slides */
body[data-view="deck"] .sky-bento-grid,
body[data-view="deck"] .sky-broadsheet-grid,
body[data-view="deck"] .sky-broadsheet-rail,
body[data-view="deck"] .sky-broadsheet-stage,
body[data-view="deck"] .sky-cockpit-wrap,
body[data-view="deck"] .sky-cockpit-hero,
body[data-view="deck"] .sky-cockpit-lower {
  display: contents;
}
body[data-view="deck"] .sky-broadsheet-toc { display: none; }

/* --- Container-Query Native Side-Pane Ergonomics (420px-720px Antigravity aux_pane!) --- */
@container sky-stage (max-width: 780px) {
  .sky-broadsheet-grid { grid-template-columns: 1fr; gap: 20px; }
  .sky-broadsheet-rail { position: static; padding-right: 0; border-right: 0; border-bottom: 1px solid var(--line); padding-bottom: 16px; }
  .sky-broadsheet-toc { display: none; }
  .sky-bento-grid,
  .sky-cockpit-lower { grid-template-columns: 1fr; gap: 16px; }
  .sky-bento-grid > *,
  .sky-cockpit-lower > * { grid-column: 1 / -1 !important; }
  .sky-cases-grid[data-count="4"] { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
@container sky-stage (max-width: 680px) {
  .sky-title { font-size: clamp(21px, 5cqi, 28px); line-height: 1.24; }
  .sky-subtitle { font-size: 13.5px; }
  .sky-is-panel { padding: 15px 16px; }
  .sky-sb-grid { grid-template-columns: 1fr; }
  /* Side-pane hand-eye ergonomics: 3D machine + KPI readouts sit ABOVE sliders! */
  .sky-sb-right { order: -1; border-bottom: 1px solid var(--line); padding: 14px 16px; }
  .sky-sb-left { border-right: 0; padding: 16px; }
  .sky-3d-canvas { height: 256px; }
  .sky-metrics { grid-template-columns: 1fr 1fr; gap: 0 18px; }
  .sky-metric { border-right: 0; border-bottom: 1px solid var(--line); padding: 11px 0 !important; }
  .sky-metric:nth-last-child(-n+2) { border-bottom: 0; }
  .sky-metric-val { font-size: 22px; }
  .sky-cockpit-header { gap: 12px; }
  .sky-cockpit-kpis { width: 100%; display: grid; grid-template-columns: 1fr 1fr; }
  .sky-ck-kpi { border-bottom: 1px solid var(--line); }
  .sky-kv[data-cols="2"] { grid-template-columns: 1fr; }
}
@container sky-stage (max-width: 480px) {
  .sky-cases-grid,
  .sky-cases-grid[data-count="4"],
  .sky-broadsheet-stage .sky-cases-grid[data-count="4"] { grid-template-columns: 1fr; }
  .sky-readouts { grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 7px; }
  .sky-readout { padding: 9px 10px; }
  .sky-readout-num { font-size: 19px; }
  .sky-takeaways { grid-template-columns: 1fr; }
  .sky-topo-bar { padding: 9px 12px; gap: 8px; }
  .sky-chart-wrap { padding: 12px 10px; }
  .sky-3d-foot { padding: 6px 9px; gap: 6px; }
  .sky-3d-pill { padding: 3px 6px; font-size: 10.5px; }
  .sky-3d-xray-ctrl { flex: 1 1 100px; min-width: 96px; }
}

/* --- Responsive Mobile (390px verified) --- */
@media (max-width: 960px) {
  .sky-broadsheet-grid { grid-template-columns: 1fr; gap: 22px; }
  .sky-broadsheet-rail { position: static; padding-right: 0; border-right: 0; border-bottom: 1px solid var(--line); padding-bottom: 16px; }
  .sky-broadsheet-toc { display: none; }
  .sky-cockpit-lower { grid-template-columns: 1fr; }
}
@media (max-width: 860px) {
  .sky-bento-grid,
  .sky-cockpit-lower { grid-template-columns: 1fr; }
  .sky-bento-grid > *,
  .sky-cockpit-lower > * { grid-column: 1 / -1 !important; }
}
@media (max-width: 760px) {
  .sky-bar { height: auto; padding: 8px 12px; flex-wrap: wrap; }
  .sky-mode-hint { display: none; }
  .sky-sb-grid { grid-template-columns: 1fr; }
  .sky-sb-left { border-right: 0; border-bottom: 1px solid var(--line); }
  .sky-metrics { grid-template-columns: 1fr 1fr; gap: 0 20px; }
  .sky-metric { border-right: 0; border-bottom: 1px solid var(--line); padding: 13px 0 !important; }
  .sky-metric:nth-last-child(-n+2) { border-bottom: 0; }
  .sky-float-bar { width: calc(100vw - 20px); justify-content: space-between; border-radius: var(--radius); }
}
/* Mobile Touch-Comfort Split (Desktop stays crisp 28-34px; Mobile <=480px aligns topbar cleanly & lifts tap targets!) */
@media (max-width: 480px) {
  .sky-meta-row { gap: 5px 12px; }
  .sky-meta-sep { display: none; }
  .sky-meta-item {
    position: relative;
  }
  .sky-bar .sky-controls { gap: 6px; align-items: center; }
  .sky-bar .sky-seg { padding: 2px; height: 36px; align-items: center; }
  .sky-bar .sky-seg button { height: 30px; padding: 0 10px; display: inline-flex; align-items: center; justify-content: center; }
  .sky-bar .sky-btn { height: 36px; min-height: 36px; padding: 0 11px; }
  .sky-bar .sky-btn-ghost { border-color: var(--line); background: var(--canvas); color: var(--ink-soft); }
  .sky-claim-head .sky-comment-trigger { opacity: 0.65; }
  .sky-chap-btn, .sky-scen-btn, .sky-step-dot, .sky-resonate-btn {
    min-height: 44px;
    padding-top: 9px;
    padding-bottom: 9px;
  }
  .sky-opt { min-height: 46px; }
  .sky-range { height: 44px; }
  .sky-range::-webkit-slider-thumb { width: 22px; height: 22px; margin-top: -9px; }
}

@media print {
  .sky-bar, .sky-float-bar, .sky-deck-nav, .sky-comment-trigger, .sky-popover { display: none !important; }
  body { background: var(--bg); color: var(--ink); -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  .sky-main { padding: 12mm 10mm; max-width: 100%; }
  body[data-print-deck="true"] .sky-slide {
    display: block !important;
    page-break-after: always;
    break-after: page;
    min-height: 92vh;
    padding-top: 12mm;
  }
  body[data-print-deck="true"] .sky-slide:last-child { page-break-after: auto; break-after: auto; }
}
`;
}
