/**
 * SkyShow Compiled Stylesheet — De-boxed Editorial × Swiss Precision × Rams Instrument.
 * Zero card-inside-card clutter, zero transition:all, full 390px mobile & 16:9 Deck parity.
 */
import { emitTokenCss } from './tokens.mjs';

export function buildStylesheet() {
  return `${emitTokenCss()}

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
  font-size: 15px;
  line-height: 1.72;
  font-variant-numeric: tabular-nums;
  transition: background-color 180ms ease, color 180ms ease;
}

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
}
.sky-seg {
  display: inline-flex;
  background: var(--surface);
  padding: 2px;
  border-radius: var(--radius-sm);
  border: 1px solid var(--line);
}
.sky-seg button {
  appearance: none;
  border: 0;
  background: transparent;
  color: var(--muted);
  font-family: inherit;
  font-size: 12px;
  font-weight: 500;
  padding: 4px 10px;
  border-radius: calc(var(--radius-sm) - 1px);
  cursor: pointer;
  white-space: nowrap;
  transition: background-color 150ms ease, color 150ms ease;
}
.sky-seg button[aria-pressed="true"],
.sky-seg button.active {
  background: var(--canvas);
  color: var(--ink);
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.06);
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
  transition: border-color 150ms ease, background-color 150ms ease, color 150ms ease;
}
.sky-btn:hover { border-color: var(--line-strong); color: var(--ink); }
.sky-btn-primary {
  background: var(--accent);
  border-color: var(--accent);
  color: var(--accent-ink);
}
.sky-btn-primary:hover { opacity: 0.92; color: var(--accent-ink); border-color: var(--accent); }
.sky-select {
  appearance: none;
  border: 1px solid var(--line);
  background: var(--canvas);
  color: var(--ink-soft);
  font-family: inherit;
  font-size: 12px;
  padding: 5px 10px;
  border-radius: var(--radius-sm);
  cursor: pointer;
}
.sky-badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 18px;
  height: 18px;
  padding: 0 5px;
  border-radius: 99px;
  background: var(--accent);
  color: var(--accent-ink);
  font-size: 11px;
  font-weight: 600;
}

/* --- Main Editorial Container --- */
.sky-main {
  max-width: 1060px;
  margin: 0 auto;
  padding: clamp(20px, 3vw, 36px) clamp(16px, 3.2vw, 36px) 110px;
}
.sky-masthead {
  padding-bottom: clamp(16px, 2.2vw, 24px);
  border-bottom: 1px solid var(--line);
  margin-bottom: clamp(18px, 2.4vw, 28px);
}
.sky-title {
  margin: 0;
  font-family: var(--font-display);
  font-size: clamp(26px, 3.4vw, 38px);
  font-weight: 600;
  line-height: 1.22;
  letter-spacing: -0.02em;
  color: var(--ink);
  text-wrap: balance;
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
  gap: 12px;
  font-size: 12.5px;
  color: var(--muted);
}
.sky-meta-sep { opacity: 0.4; }

/* --- Section Rhythm --- */
.sky-section {
  margin-bottom: clamp(24px, 3.4vw, 42px);
  scroll-margin-top: 64px;
}
.sky-sec-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
  margin-bottom: 16px;
}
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

/* --- Conclusion-First Verdict --- */
.sky-verdict {
  background: var(--surface);
  border-left: 3px solid var(--accent);
  border-radius: 0 var(--radius) var(--radius) 0;
  padding: clamp(14px, 2vw, 20px) clamp(16px, 2.4vw, 24px);
}
.sky-verdict-lead {
  margin: 0;
  font-family: var(--font-display);
  font-size: clamp(18px, 2.1vw, 22px);
  line-height: 1.5;
  color: var(--ink);
}
.sky-verdict-highlight {
  margin-top: 12px;
  display: inline-block;
  font-size: 13px;
  font-weight: 500;
  color: var(--accent);
  background: var(--accent-soft);
  padding: 4px 10px;
  border-radius: var(--radius-sm);
}
.sky-takeaways {
  margin: 14px 0 0;
  padding: 14px 0 0;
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

/* --- Optical Metric Strip (De-boxed, hairline dividers) --- */
.sky-metrics {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(170px, 1fr));
  border-top: 1px solid var(--line);
  border-bottom: 1px solid var(--line);
}
.sky-metric {
  padding: 18px 20px 18px 0;
  border-right: 1px solid var(--line);
}
.sky-metric:last-child { border-right: 0; }
.sky-metric:not(:first-child) { padding-left: 20px; }
.sky-metric-label { font-size: 12.5px; color: var(--muted); }
.sky-metric-val {
  margin-top: 4px;
  font-family: var(--font-display);
  font-size: clamp(24px, 3vw, 32px);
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
  margin: 28px 0 10px;
  letter-spacing: -0.015em;
}
.sky-prose h3 { font-size: 16px; font-weight: 600; margin: 20px 0 8px; }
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
}
.sky-topo-stage {
  position: relative;
  overflow-x: auto;
  padding: 20px 16px;
  background-image: radial-gradient(var(--grid-dot) 1px, transparent 1px);
  background-size: 20px 20px;
}
.sky-topo-svg {
  display: block;
  margin: 0 auto;
  max-width: 100%;
  height: auto;
  user-select: none;
}
.sky-node { cursor: pointer; transition: opacity 180ms ease; }
.sky-node rect.sky-node-box {
  fill: var(--canvas);
  stroke: var(--line-strong);
  stroke-width: 1.25;
  transition: stroke 160ms ease, fill 160ms ease;
}
.sky-node[data-role="entry"] rect.sky-node-box { stroke: var(--accent); stroke-width: 1.6; }
.sky-node[data-role="store"] rect.sky-node-box { fill: var(--surface); }
.sky-node.is-active rect.sky-node-box {
  stroke: var(--accent);
  stroke-width: 2.2;
  fill: var(--accent-soft);
}
.sky-node.is-dim { opacity: 0.28; }
.sky-edge path {
  fill: none;
  stroke: var(--muted);
  stroke-width: 1.4;
  transition: stroke 180ms ease, stroke-width 180ms ease, opacity 180ms ease;
}
.sky-edge[data-kind="async"] path { stroke-dasharray: 5 4; }
.sky-edge[data-kind="fallback"] path { stroke-dasharray: 2 3; stroke: var(--warn); }
.sky-edge.is-active path { stroke: var(--accent); stroke-width: 2.4; }
.sky-edge.is-dim { opacity: 0.2; }
.sky-edge-pill {
  fill: var(--canvas);
  stroke: var(--line);
  stroke-width: 0.8;
}
.sky-edge-text {
  font-family: var(--font-sans);
  font-size: 11px;
  fill: var(--muted);
}
.sky-edge.is-active .sky-edge-text { fill: var(--accent); font-weight: 600; }
.sky-topo-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 12px 16px;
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
}
.sky-step-dot.is-current {
  background: var(--accent);
  border-color: var(--accent);
  color: var(--accent-ink);
}
.sky-topo-inspector {
  padding: 12px 16px;
  border-top: 1px solid var(--line);
  font-size: 13.5px;
  color: var(--ink-soft);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  min-height: 44px;
}
.sky-ref-chip {
  font-family: var(--font-mono);
  font-size: 11.5px;
  color: var(--muted);
  background: var(--surface);
  padding: 2px 7px;
  border-radius: 3px;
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
  gap: 10px;
  font-size: 13px;
  padding: 6px 10px;
  border-left: 2px solid var(--muted);
  background: var(--surface);
}
.sky-diag[data-level="warn"] { border-left-color: var(--warn); }
.sky-diag[data-level="danger"] { border-left-color: var(--danger); }
.sky-diag[data-level="ok"] { border-left-color: var(--ok); }

/* --- Plan Decision Tree (Why > What > How > Where) --- */
.sky-plan-why {
  margin-bottom: 14px;
  padding: 10px 14px;
  background: var(--surface);
  border-radius: var(--radius-sm);
  font-size: 13.5px;
  color: var(--ink-soft);
}
.sky-plan-why summary { cursor: pointer; font-weight: 500; color: var(--ink); }
.sky-claim {
  border-left: 1.5px solid var(--line);
  margin: 10px 0 10px 4px;
  padding-left: 16px;
}
.sky-claim[data-depth="0"] {
  border-left: 2px solid var(--line-strong);
  margin-left: 0;
  padding-left: 18px;
  padding-top: 4px;
  padding-bottom: 6px;
}
.sky-claim-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
}
.sky-claim-toggle {
  appearance: none;
  border: 0;
  background: transparent;
  padding: 0;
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
}
.sky-claim-caret {
  display: inline-block;
  width: 12px;
  font-size: 11px;
  color: var(--muted);
  transition: transform 160ms ease;
}
.sky-claim.is-collapsed > .sky-claim-body { display: none; }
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
  background: var(--canvas);
  border: 1px solid var(--line);
  border-radius: var(--radius-sm);
  overflow: hidden;
}
.sky-exhibit-bar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 6px 12px;
  background: var(--surface);
  border-bottom: 1px solid var(--line);
  font-size: 12px;
  color: var(--muted);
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
  min-height: 74px;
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

/* --- Contextual Ask / Decision Node --- */
.sky-ask {
  margin: 12px 0;
  padding: 14px 16px;
  background: var(--surface);
  border-left: 3px solid var(--accent);
  border-radius: 0 var(--radius-sm) var(--radius-sm) 0;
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
.sky-ask-opts {
  display: grid;
  gap: 6px;
}
.sky-opt {
  display: flex;
  align-items: flex-start;
  gap: 9px;
  padding: 8px 11px;
  border-radius: var(--radius-sm);
  border: 1px solid var(--line);
  background: var(--canvas);
  cursor: pointer;
  font-size: 13.5px;
  color: var(--ink-soft);
  transition: border-color 140ms ease, background-color 140ms ease;
}
.sky-opt:hover { border-color: var(--line-strong); color: var(--ink); }
.sky-opt.is-selected {
  border-color: var(--accent);
  background: var(--accent-soft);
  color: var(--ink);
  font-weight: 500;
}
.sky-opt input { margin-top: 3px; accent-color: var(--accent); }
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
}

/* --- Causal Sandbox & 3D Cutaway Lab --- */
.sky-sandbox {
  background: var(--canvas);
  border: 1px solid var(--line);
  border-radius: var(--radius);
  overflow: hidden;
}
.sky-chapters {
  display: flex;
  gap: 6px;
  padding: 12px 16px;
  background: var(--surface);
  border-bottom: 1px solid var(--line);
  overflow-x: auto;
}
.sky-chap-btn {
  appearance: none;
  border: 1px solid var(--line);
  background: var(--canvas);
  color: var(--ink-soft);
  font-family: inherit;
  font-size: 12.5px;
  padding: 6px 12px;
  border-radius: var(--radius-sm);
  cursor: pointer;
  white-space: nowrap;
  transition: background-color 150ms ease, border-color 150ms ease, color 150ms ease;
}
.sky-chap-btn.is-active {
  background: var(--accent);
  border-color: var(--accent);
  color: var(--accent-ink);
}
.sky-chap-note {
  padding: 10px 16px;
  font-size: 13px;
  color: var(--muted);
  border-bottom: 1px solid var(--line);
  background: var(--bg);
}
.sky-sb-grid {
  display: grid;
  grid-template-columns: minmax(260px, 1fr) minmax(280px, 1.15fr);
  gap: 0;
}
.sky-sb-left {
  padding: 20px;
  border-right: 1px solid var(--line);
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.sky-sb-right {
  padding: 20px;
  display: flex;
  flex-direction: column;
  gap: 16px;
  background: var(--bg);
}
.sky-slider-row { display: grid; gap: 6px; }
.sky-slider-top {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  font-size: 13.5px;
}
.sky-slider-val {
  font-family: var(--font-mono);
  font-weight: 600;
  color: var(--ink);
}
.sky-slider-note { font-size: 12px; color: var(--muted); }
.sky-range {
  width: 100%;
  accent-color: var(--accent);
  cursor: pointer;
  height: 22px;
}
.sky-readouts {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(120px, 1fr));
  gap: 12px;
}
.sky-readout {
  padding: 12px;
  background: var(--canvas);
  border: 1px solid var(--line);
  border-radius: var(--radius-sm);
}
.sky-readout-lbl { font-size: 12px; color: var(--muted); }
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
  height: 5px;
  background: var(--surface-strong);
  border-radius: 3px;
  position: relative;
  overflow: hidden;
}
.sky-readout-fill {
  height: 100%;
  background: var(--accent);
  border-radius: 3px;
  transition: width 120ms ease, background-color 150ms ease;
}
.sky-readout[data-state="ok"] .sky-readout-fill { background: var(--ok); }
.sky-readout[data-state="warn"] .sky-readout-fill { background: var(--warn); }
.sky-readout[data-state="danger"] .sky-readout-fill { background: var(--danger); }
.sky-verdict-live {
  padding: 14px 16px;
  border-radius: var(--radius-sm);
  border-left: 3px solid var(--ok);
  background: var(--ok-soft);
}
.sky-verdict-live[data-tone="warn"] { border-left-color: var(--warn); background: var(--warn-soft); }
.sky-verdict-live[data-tone="danger"] { border-left-color: var(--danger); background: var(--danger-soft); }
.sky-verdict-live-title { font-size: 14.5px; font-weight: 600; color: var(--ink); }
.sky-verdict-live-detail { margin-top: 4px; font-size: 13px; color: var(--ink-soft); }
.sky-3d-stage {
  position: relative;
  border: 1px solid var(--line);
  border-radius: var(--radius-sm);
  background: var(--canvas);
  overflow: hidden;
}
.sky-3d-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 8px 12px;
  border-bottom: 1px solid var(--line);
  font-size: 12px;
  color: var(--muted);
  background: var(--surface);
}
.sky-3d-canvas {
  display: block;
  width: 100%;
  height: 250px;
  cursor: grab;
  touch-action: pan-y;
}
.sky-3d-canvas:active { cursor: grabbing; }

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
.sky-step-item {
  padding: 16px 0 0;
  border-top: 2px solid var(--line-strong);
}
.sky-step-idx { font-family: var(--font-mono); font-size: 12px; color: var(--accent); font-weight: 600; }
.sky-step-title { margin-top: 6px; font-size: 15px; font-weight: 600; color: var(--ink); }
.sky-step-detail { margin-top: 5px; font-size: 13.5px; color: var(--muted); }

/* --- Commenting & Floating Respond Bar --- */
.sky-comment-trigger {
  appearance: none;
  border: 0;
  background: transparent;
  color: var(--muted);
  font-size: 12px;
  cursor: pointer;
  padding: 2px 6px;
  border-radius: 3px;
  opacity: 0.72;
}
.sky-comment-trigger:hover { opacity: 1; background: var(--surface); color: var(--ink); }
.sky-float-bar {
  position: fixed;
  left: 50%;
  bottom: 18px;
  transform: translateX(-50%);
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
}
.sky-float-status { font-size: 13px; color: var(--ink-soft); white-space: nowrap; }
.sky-drawer-mask {
  position: fixed;
  inset: 0;
  z-index: 80;
  background: rgba(0, 0, 0, 0.38);
  display: none;
  align-items: center;
  justify-content: center;
  padding: 16px;
}
.sky-drawer-mask.is-open { display: flex; }
.sky-drawer {
  width: min(560px, 100%);
  max-height: 85vh;
  overflow-y: auto;
  background: var(--canvas);
  border: 1px solid var(--line-strong);
  border-radius: var(--radius);
  padding: 22px;
  box-shadow: 0 20px 50px rgba(0, 0, 0, 0.22);
}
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
.sky-toast {
  position: fixed;
  top: 62px;
  right: 20px;
  z-index: 90;
  padding: 9px 14px;
  border-radius: var(--radius-sm);
  background: var(--ink);
  color: var(--bg);
  font-size: 13px;
  opacity: 0;
  pointer-events: none;
  transition: opacity 180ms ease;
}
.sky-toast.is-show { opacity: 1; }

/* --- 16:9 Presentation Deck Mode (Single Source!) --- */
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
body[data-view="deck"] .sky-slide.is-current-slide {
  display: block;
  animation: skySlideIn 200ms ease;
}
@keyframes skySlideIn {
  from { opacity: 0; transform: translateY(8px); }
  to { opacity: 1; transform: translateY(0); }
}
body[data-view="deck"] .sky-deck-nav {
  display: flex;
  position: fixed;
  left: 50%;
  bottom: 18px;
  transform: translateX(-50%);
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
.sky-deck-progress {
  position: fixed;
  top: 50px;
  left: 0;
  height: 2px;
  background: var(--accent);
  z-index: 45;
  transition: width 200ms ease;
  display: none;
}
body[data-view="deck"] .sky-deck-progress { display: block; }

/* --- Responsive Mobile (390px verified) --- */
@media (max-width: 760px) {
  .sky-bar { height: auto; padding: 8px 12px; flex-wrap: wrap; }
  .sky-mode-hint { display: none; }
  .sky-sb-grid { grid-template-columns: 1fr; }
  .sky-sb-left { border-right: 0; border-bottom: 1px solid var(--line); }
  .sky-metric { border-right: 0; border-bottom: 1px solid var(--line); padding: 14px 0 !important; }
  .sky-metric:last-child { border-bottom: 0; }
  .sky-float-bar { width: calc(100vw - 20px); justify-content: space-between; border-radius: var(--radius); }
}

@media print {
  .sky-bar, .sky-float-bar, .sky-deck-nav, .sky-comment-trigger { display: none !important; }
  body { background: #fff; color: #000; }
  .sky-main { padding: 0; max-width: 100%; }
}
`;
}
