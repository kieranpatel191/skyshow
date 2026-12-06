/**
 * SkyShow Unified Motion Grammar (Single Source for Generated Artifacts & Studio Workbench).
 * Apple-grade fluid curves, restrained rhythm, GPU-composited only, full reduced-motion respect.
 */

export function emitMotionCss() {
  return `:root {
  /* Unified timing & spring-like curves */
  --ease-out: cubic-bezier(0.22, 1, 0.36, 1);
  --ease-spring: cubic-bezier(0.32, 0.72, 0, 1);
  --ease-press: cubic-bezier(0.2, 0, 0, 1);
  --dur-micro: 110ms;
  --dur-fast: 180ms;
  --dur-base: 260ms;
  --dur-slow: 360ms;
}

/* Tactile press feedback shared across every clickable button/card */
.sky-btn, .sky-chap-btn, .sky-step-dot, .sky-opt, .mode-card, .btn {
  transform: translateZ(0);
  will-change: transform;
}
.sky-btn:active, .sky-chap-btn:active, .sky-step-dot:active, .btn:active {
  transform: scale(0.972);
  transition-duration: var(--dur-micro);
  transition-timing-function: var(--ease-press);
}

/* Sliding segmented pill control (used in both Artifact & Studio) */
.sky-seg {
  position: relative;
  display: inline-flex;
  background: var(--surface);
  padding: 2px;
  border-radius: var(--radius-sm, 5px);
  border: 1px solid var(--line);
}
.sky-seg-thumb {
  position: absolute;
  top: 2px;
  left: 0;
  height: calc(100% - 4px);
  border-radius: calc(var(--radius-sm, 5px) - 1px);
  background: var(--canvas);
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.08), 0 0 0 0.5px var(--line);
  transform: translate3d(0, 0, 0);
  transition: transform var(--dur-fast) var(--ease-spring), width var(--dur-fast) var(--ease-spring), opacity var(--dur-micro) ease;
  pointer-events: none;
  z-index: 0;
}
.sky-seg button {
  position: relative;
  z-index: 1;
}

/* Smooth Grid-row disclosure (100% interruptible height transition, zero JS height measurement) */
.sky-collapse {
  display: grid;
  grid-template-rows: 1fr;
  opacity: 1;
  transition: grid-template-rows var(--dur-base) var(--ease-out), opacity var(--dur-fast) ease;
}
.sky-collapse > .sky-collapse-inner {
  overflow: hidden;
  min-height: 0;
}
.is-collapsed > .sky-collapse,
.sky-collapse.is-closed {
  grid-template-rows: 0fr;
  opacity: 0;
  pointer-events: none;
}

/* Subtle SVG checkmark draw */
.sky-check-svg {
  width: 15px;
  height: 15px;
  flex-shrink: 0;
}
.sky-check-svg path {
  stroke-dasharray: 22;
  stroke-dashoffset: 22;
  transition: stroke-dashoffset var(--dur-fast) var(--ease-out);
}
.is-selected .sky-check-svg path,
.is-done .sky-check-svg path {
  stroke-dashoffset: 0;
}

/* Respect macOS / OS Reduce Motion everywhere */
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
    scroll-behavior: auto !important;
  }
}
`;
}
