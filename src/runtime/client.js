/* SkyShow Zero-Dependency Fluid Interactive Client Runtime (Standalone + MCP App Host Bridge) */
const reduceMotionMQ = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
const prefersReducedMotion = () => Boolean(reduceMotionMQ?.matches);

function escClientHtml(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function bootSkyShowRuntime(inputMeta, HOST = null) {
  if (typeof window.__SKYSHOW_CLEANUP__ === 'function') {
    try { window.__SKYSHOW_CLEANUP__(); } catch {}
  }
  const META = inputMeta || window.__SKYSHOW__ || {};
  const ac = new AbortController();
  const sig = ac.signal;
  const cleanups = [];
  window.__SKYSHOW_CLEANUP__ = () => {
    ac.abort();
    for (const fn of cleanups) { try { fn(); } catch {} }
    cleanups.length = 0;
  };

/* --- Pure-Code Web Audio Mechanical Tactility (Muted by Default, 0 MP3s) --- */
const tactileAudio = (() => {
  let ctx = null;
  let enabled = false;
  let lastTickAt = 0;
  function getCtx() {
    if (!enabled || prefersReducedMotion()) return null;
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      try { ctx = new AC(); } catch { return null; }
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  }
  function tone(freq0, freq1, dur, vol, type = 'triangle') {
    const c = getCtx();
    if (!c) return;
    try {
      const now = c.currentTime;
      const osc = c.createOscillator();
      const gain = c.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq0, now);
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, freq1), now + dur);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(vol, now + 0.004);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      osc.connect(gain);
      gain.connect(c.destination);
      osc.start(now);
      osc.stop(now + dur + 0.01);
    } catch {}
  }
  return {
    isEnabled: () => enabled,
    setEnabled: (on) => {
      enabled = Boolean(on);
      document.querySelectorAll('[data-audio-toggle]').forEach((b) => {
        b.setAttribute('aria-pressed', enabled ? 'true' : 'false');
        b.classList.toggle('is-active', enabled);
      });
      if (enabled) tone(680, 320, 0.028, 0.04, 'sine');
    },
    tick: (pitch = 1) => {
      const now = performance.now();
      if (now - lastTickAt < 45) return;
      lastTickAt = now;
      tone(640 * pitch, 240 * pitch, 0.022, 0.035, 'triangle');
    },
    sweetSpot: () => {
      tone(587.3, 587.3, 0.11, 0.042, 'sine');
      setTimeout(() => tone(880, 880, 0.14, 0.038, 'sine'), 48);
    },
    faultZap: () => {
      tone(220, 72, 0.105, 0.055, 'sawtooth');
    },
    pullShot: () => {
      tone(92, 152, 0.24, 0.036, 'triangle');
    },
  };
})();
window.__SKYSHOW_AUDIO__ = tactileAudio;
document.querySelectorAll('[data-audio-toggle]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const next = !tactileAudio.isEnabled();
    tactileAudio.setEnabled(next);
    showToast(next ? '已开启机械微声学手感' : '已切换为静音');
  }, { signal: sig });
});
const topoControllers = new Map();
const scene3dHandles = new Map();
const scene3dMounts = [];

const state = {
  view: document.body.dataset.view || 'read',
  slideIdx: 0,
  decisions: (HOST?.initialDraft?.decisions && typeof HOST.initialDraft.decisions === 'object') ? { ...HOST.initialDraft.decisions } : {},
  notes: (HOST?.initialDraft?.notes && typeof HOST.initialDraft.notes === 'object') ? { ...HOST.initialDraft.notes } : {},
  comments: Array.isArray(HOST?.initialDraft?.comments) ? [...HOST.initialDraft.comments] : [],
  lastRemovedComment: null,
  sandboxSnapshots: {},
  respondState: 'IDLE',
};
let draftTimer = null;
cleanups.push(() => { clearTimeout(draftTimer); draftTimer = null; });
function scheduleDraftPersist() {
  if (!HOST || typeof HOST.onDraftChange !== 'function') return;
  const activeWorkId = META.workId;
  clearTimeout(draftTimer);
  draftTimer = setTimeout(() => {
    if (sig.aborted) return;
    const schemaEdits = {};
    document.querySelectorAll('.sky-schema-edit').forEach((ta) => {
      if (ta.dataset.schemaId && ta.value.trim() !== (ta.dataset.schemaOrig || '').trim()) {
        schemaEdits[ta.dataset.schemaId] = ta.value;
      }
    });
    HOST.onDraftChange({
      workId: activeWorkId,
      decisions: state.decisions,
      notes: state.notes,
      comments: state.comments,
      schemaEdits,
      sandboxSnapshots: state.sandboxSnapshots,
    });
  }, 260);
}

const toastEl = document.querySelector('[data-toast]');
let toastTimer = null;
function showToast(msg, undoAction = null) {
  if (!toastEl) return;
  toastEl.innerHTML = '';
  const span = document.createElement('span');
  span.textContent = msg;
  toastEl.appendChild(span);
  if (undoAction) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'sky-toast-undo';
    btn.textContent = '撤销';
    btn.addEventListener('click', () => {
      clearTimeout(toastTimer);
      toastEl.classList.remove('is-show');
      undoAction();
    });
    toastEl.appendChild(btn);
  }
  toastEl.classList.add('is-show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove('is-show'), undoAction ? 4200 : 2600);
}

/* --- 0. Sliding Segmented Pill Controller --- */
function syncSegmented(seg, animate = true) {
  const thumb = seg.querySelector('[data-seg-thumb]');
  const active = seg.querySelector('button[aria-pressed="true"], button.active');
  if (!thumb || !active) return;
  if (!animate) thumb.style.transition = 'none';
  thumb.style.width = `${active.offsetWidth}px`;
  thumb.style.transform = `translate3d(${active.offsetLeft}px, 0, 0)`;
  if (!animate) {
    thumb.getBoundingClientRect();
    thumb.style.transition = '';
  }
}
document.querySelectorAll('[data-seg]').forEach((seg) => {
  requestAnimationFrame(() => syncSegmented(seg, false));
  window.addEventListener('resize', () => syncSegmented(seg, false), { passive: true, signal: sig });
});

/* --- 0.5 Quiet Reading Progress Hairline (Read Mode · supports both window & MCP App scroll container) --- */
const readProgressEl = document.querySelector('[data-read-progress]');
const scrollHost = document.getElementById('shellMainScroll') || null;
if (readProgressEl) {
  let rpRaf = null;
  cleanups.push(() => { if (rpRaf) cancelAnimationFrame(rpRaf); });
  const syncReadProgress = () => {
    rpRaf = null;
    const curY = scrollHost ? scrollHost.scrollTop : window.scrollY;
    const maxScroll = scrollHost
      ? Math.max(0, scrollHost.scrollHeight - scrollHost.clientHeight)
      : Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
    if (maxScroll < 160 || curY < 72) {
      readProgressEl.classList.remove('is-visible');
      readProgressEl.style.transform = 'scaleX(0)';
      return;
    }
    const ratio = Math.max(0, Math.min(1, curY / maxScroll));
    readProgressEl.classList.add('is-visible');
    readProgressEl.style.transform = `scaleX(${ratio.toFixed(4)})`;
  };
  const onScroll = () => { if (!rpRaf) rpRaf = requestAnimationFrame(syncReadProgress); };
  (scrollHost || window).addEventListener('scroll', onScroll, { passive: true, signal: sig });
  window.addEventListener('resize', onScroll, { passive: true, signal: sig });
}

/* --- 1. Appearance Popover (Visual Swatches + Dark/Light + Tweaks Lite Persistence) --- */
const TWEAKS_KEY = `skyshow_tweaks_${META.workId || 'default'}`;
const DEFAULT_TWEAKS = {
  register: document.documentElement.dataset.register || 'editorial',
  theme: document.documentElement.dataset.theme || 'light',
  fontScale: 'md',
  density: 'comfortable',
};
let activeTweaks = { ...DEFAULT_TWEAKS };

const appToggle = document.querySelector('[data-appearance-toggle]');
const appPopover = document.querySelector('[data-appearance-popover]');
const tweaksResetBtn = document.querySelector('[data-tweaks-reset]');
const themeBtn = document.querySelector('[data-theme-toggle]');

function applyTweaks(t, persist = false) {
  activeTweaks = { ...DEFAULT_TWEAKS, ...t };
  document.documentElement.dataset.register = activeTweaks.register;
  document.documentElement.dataset.theme = activeTweaks.theme;
  document.documentElement.dataset.fontScale = activeTweaks.fontScale;
  document.documentElement.dataset.density = activeTweaks.density;

  document.querySelectorAll('[data-pick-register]').forEach((b) =>
    b.classList.toggle('is-selected', b.dataset.pickRegister === activeTweaks.register)
  );
  if (themeBtn) {
    themeBtn.setAttribute('aria-pressed', activeTweaks.theme === 'dark' ? 'true' : 'false');
    themeBtn.textContent = activeTweaks.theme === 'dark' ? '已开启' : '浅色纸面';
  }
  document.querySelectorAll('[data-font-scale]').forEach((b) =>
    b.setAttribute('aria-pressed', b.dataset.fontScale === activeTweaks.fontScale ? 'true' : 'false')
  );
  document.querySelectorAll('[data-density]').forEach((b) =>
    b.setAttribute('aria-pressed', b.dataset.density === activeTweaks.density ? 'true' : 'false')
  );
  appPopover?.querySelectorAll('[data-seg]').forEach((seg) => syncSegmented(seg, true));

  const isModified =
    activeTweaks.register !== DEFAULT_TWEAKS.register ||
    activeTweaks.theme !== DEFAULT_TWEAKS.theme ||
    activeTweaks.fontScale !== DEFAULT_TWEAKS.fontScale ||
    activeTweaks.density !== DEFAULT_TWEAKS.density;
  tweaksResetBtn?.classList.toggle('is-hidden', !isModified);

  if (persist) {
    try {
      if (isModified) localStorage.setItem(TWEAKS_KEY, JSON.stringify(activeTweaks));
      else localStorage.removeItem(TWEAKS_KEY);
    } catch {}
  }
}

try {
  const saved = localStorage.getItem(TWEAKS_KEY);
  if (saved) applyTweaks(JSON.parse(saved), false);
} catch {}

function setPopoverOpen(open) {
  if (!appPopover || !appToggle) return;
  appPopover.classList.toggle('is-open', open);
  appToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
  if (open) requestAnimationFrame(() => appPopover.querySelectorAll('[data-seg]').forEach((seg) => syncSegmented(seg, false)));
}
appToggle?.addEventListener('click', (e) => {
  e.stopPropagation();
  setPopoverOpen(!appPopover.classList.contains('is-open'));
});
document.addEventListener('click', (e) => {
  if (appPopover?.classList.contains('is-open') && !appPopover.contains(e.target) && e.target !== appToggle) {
    setPopoverOpen(false);
  }
}, { signal: sig });

document.querySelectorAll('[data-pick-register]').forEach((btn) => {
  btn.addEventListener('click', () => applyTweaks({ ...activeTweaks, register: btn.dataset.pickRegister }, true));
});
themeBtn?.addEventListener('click', () => {
  const next = activeTweaks.theme === 'dark' ? 'light' : 'dark';
  applyTweaks({ ...activeTweaks, theme: next }, true);
});
document.querySelectorAll('[data-font-scale]').forEach((btn) => {
  btn.addEventListener('click', () => applyTweaks({ ...activeTweaks, fontScale: btn.dataset.fontScale }, true));
});
document.querySelectorAll('[data-density]').forEach((btn) => {
  btn.addEventListener('click', () => applyTweaks({ ...activeTweaks, density: btn.dataset.density }, true));
});
tweaksResetBtn?.addEventListener('click', () => {
  applyTweaks({ ...DEFAULT_TWEAKS }, true);
  showToast('外观已恢复默认');
});

/* --- 2. View Switch (Read <-> 16:9 Directional Deck) --- */
const slides = [...document.querySelectorAll('.sky-slide')];
const deckCounter = document.querySelector('[data-deck-counter]');
const deckProgress = document.querySelector('[data-deck-progress]');

function syncDeck(dir = 0) {
  if (!slides.length) return;
  const clamped = Math.max(0, Math.min(slides.length - 1, state.slideIdx));
  state.slideIdx = clamped;
  slides.forEach((el, i) => {
    el.classList.remove('is-enter-next', 'is-enter-prev');
    const isCur = i === state.slideIdx;
    el.classList.toggle('is-current-slide', isCur);
    if (isCur && dir !== 0 && !prefersReducedMotion()) {
      void el.offsetWidth;
      el.classList.add(dir > 0 ? 'is-enter-next' : 'is-enter-prev');
    }
  });
  if (deckCounter) deckCounter.textContent = `${state.slideIdx + 1} / ${slides.length}`;
  if (deckProgress) {
    const ratio = slides.length > 1 ? (state.slideIdx + 1) / slides.length : 1;
    deckProgress.style.transform = `scaleX(${ratio.toFixed(4)})`;
  }
}

function setView(v) {
  state.view = v === 'deck' ? 'deck' : 'read';
  document.body.dataset.view = state.view;
  document.querySelectorAll('[data-view-btn]').forEach((btn) => {
    btn.setAttribute('aria-pressed', btn.dataset.viewBtn === state.view ? 'true' : 'false');
  });
  document.querySelectorAll('[data-seg]').forEach((seg) => syncSegmented(seg, true));
  if (state.view === 'deck') {
    syncDeck(0);
    if (scrollHost) scrollHost.scrollTop = 0;
    else window.scrollTo({ top: 0, behavior: 'instant' });
  }
}

document.querySelectorAll('[data-view-btn]').forEach((btn) => {
  btn.addEventListener('click', () => setView(btn.dataset.viewBtn), { signal: sig });
});
document.querySelector('[data-deck-prev]')?.addEventListener('click', () => {
  if (state.slideIdx > 0) {
    state.slideIdx--;
    syncDeck(-1);
  }
}, { signal: sig });
document.querySelector('[data-deck-next]')?.addEventListener('click', () => {
  if (state.slideIdx < slides.length - 1) {
    state.slideIdx++;
    syncDeck(1);
  }
}, { signal: sig });

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    if (appPopover?.classList.contains('is-open')) { setPopoverOpen(false); return; }
    const modal = document.querySelector('[data-respond-modal]');
    if (modal?.classList.contains('is-open')) { modal.classList.remove('is-open'); return; }
    const openCmt = document.querySelector('.sky-inline-comment-box');
    if (openCmt) { openCmt.remove(); return; }
    if (state.view === 'deck') { setView('read'); return; }
  }
  if (state.view !== 'deck') return;
  const tag = (e.target && e.target.tagName) || '';
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
  if (e.key === 'ArrowRight' || e.key === 'PageDown' || e.key === ' ') {
    e.preventDefault();
    if (state.slideIdx < slides.length - 1) { state.slideIdx++; syncDeck(1); }
  } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
    e.preventDefault();
    if (state.slideIdx > 0) { state.slideIdx--; syncDeck(-1); }
  }
}, { signal: sig });

if (state.view === 'deck') syncDeck(0);

/* --- 3. Topology Graph + Toggle-Off Click + Smooth Collapsible Inspector --- */
document.querySelectorAll('[data-topology]').forEach((wrap) => {
  let data;
  try {
    data = JSON.parse(wrap.dataset.topoJson || '{}');
  } catch {
    return;
  }
  const nodesMap = new Map((data.nodes || []).map((n) => [n.id, n]));
  const edges = data.edges || [];
  const steps = data.steps || [];
  const inspectorWrap = wrap.querySelector('[data-topo-inspector-wrap]');
  const inspector = wrap.querySelector('[data-topo-inspector]');
  const resetBtn = wrap.querySelector('[data-topo-reset]');
  const nodeEls = [...wrap.querySelectorAll('.sky-node')];
  const edgeEls = [...wrap.querySelectorAll('.sky-edge')];
  const stepBtns = [...wrap.querySelectorAll('[data-topo-step]')];
  const scenBtns = [...wrap.querySelectorAll('[data-topo-scenario]')];
  const scenarios = data.scenarios || [];
  const playBtn = wrap.querySelector('[data-topo-play]');
  const stageEl = wrap.querySelector('[data-topo-stage]');
  const cameraEl = wrap.querySelector('[data-topo-camera]');
  const zoomLbl = wrap.querySelector('[data-topo-zoom-lbl]');
  const probeBtn = wrap.querySelector('[data-topo-probe]');
  const chaosBtn = wrap.querySelector('[data-topo-chaos]');
  const rippleLayer = wrap.querySelector('[data-topo-ripples]');
  const particleLayer = wrap.querySelector('[data-flow-particles]');
  let stepIdx = -1;
  let activeScenarioIdx = -1;
  let focusedNodeId = null;
  let playTimer = null;
  let probeMode = false;
  let probeStart = null;
  let chaosMode = false;
  const chaosFaults = new Set();
  let camScale = 1;
  let camX = 0;
  let camY = 0;

  function applyCamera() {
    if (!cameraEl) return;
    cameraEl.style.transform = `translate3d(${camX.toFixed(1)}px, ${camY.toFixed(1)}px, 0) scale(${camScale.toFixed(2)})`;
    if (zoomLbl) zoomLbl.textContent = `${Math.round(camScale * 100)}%`;
  }

  wrap.querySelectorAll('[data-topo-zoom]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const dir = Number(btn.dataset.topoZoom);
      if (dir === 0) { camScale = 1; camX = 0; camY = 0; }
      else camScale = Math.max(0.65, Math.min(2.2, Number((camScale + dir * 0.2).toFixed(2))));
      if (camScale <= 1) { camX = 0; camY = 0; }
      applyCamera();
    });
  });

  if (stageEl && cameraEl) {
    let panning = false, px0 = 0, py0 = 0;
    stageEl.addEventListener('pointerdown', (e) => {
      if (camScale <= 1.02) return;
      if (e.target.closest('.sky-node, button')) return;
      panning = true; px0 = e.clientX - camX; py0 = e.clientY - camY;
      cameraEl.classList.add('is-panning');
    });
    window.addEventListener('pointermove', (e) => {
      if (!panning) return;
      camX = e.clientX - px0; camY = e.clientY - py0;
      applyCamera();
    }, { signal: sig });
    window.addEventListener('pointerup', () => {
      if (panning) { panning = false; cameraEl.classList.remove('is-panning'); }
    }, { signal: sig });
  }

  function setProbeMode(on) {
    probeMode = on;
    probeStart = null;
    probeBtn?.setAttribute('aria-pressed', on ? 'true' : 'false');
    if (on) {
      chaosMode = false;
      chaosFaults.clear();
      chaosBtn?.setAttribute('aria-pressed', 'false');
      stopPlay();
      setInspector('<span><strong>路径探针已开启</strong> — 请依次点击「起点」与「终点」节点，自动追踪最短调用路径。</span>');
    } else {
      resetAll();
    }
  }

  probeBtn?.addEventListener('click', () => setProbeMode(!probeMode));

  function spawnRipple(nodeId, tone = 'danger') {
    if (!rippleLayer || prefersReducedMotion()) return;
    const nodeEl = nodeEls.find((el) => el.dataset.nodeId === nodeId);
    const box = nodeEl?.querySelector('.sky-node-box');
    if (!box || typeof box.getBBox !== 'function') return;
    try {
      const bb = box.getBBox();
      const svgNS = 'http://www.w3.org/2000/svg';
      const ring = document.createElementNS(svgNS, 'circle');
      ring.setAttribute('cx', (bb.x + bb.width / 2).toFixed(1));
      ring.setAttribute('cy', (bb.y + bb.height / 2).toFixed(1));
      ring.setAttribute('r', '18');
      ring.setAttribute('class', 'sky-chaos-ripple');
      ring.setAttribute('data-tone', tone);
      rippleLayer.appendChild(ring);
      setTimeout(() => ring.remove(), 880);
    } catch {}
  }

  function recomputeChaos() {
    nodeEls.forEach((el) => el.classList.remove('is-active', 'is-dim', 'is-fault', 'is-degraded'));
    edgeEls.forEach((el) => el.classList.remove('is-active', 'is-dim', 'is-reroute'));
    if (chaosFaults.size === 0) {
      setInspector('<span><strong>⚡ 故障演练已开启</strong> — 点击任意节点将其断开，实时观察下游级联降级与备用路由自动接管。</span>');
      return;
    }
    const normalEdges = edges.filter((e) => e.kind !== 'fallback');
    const fallbackEdges = edges.filter((e) => e.kind === 'fallback');
    const inDeg = new Map((data.nodes || []).map((n) => [n.id, 0]));
    for (const e of normalEdges) if (inDeg.has(e.to)) inDeg.set(e.to, inDeg.get(e.to) + 1);
    let roots = (data.nodes || []).filter((n) => n.role === 'entry' || inDeg.get(n.id) === 0).map((n) => n.id);
    if (!roots.length && data.nodes?.length) roots = [data.nodes[0].id];

    const bfsReach = (startIds, edgeList, blocked) => {
      const seen = new Set();
      const q = [];
      for (const s of startIds) {
        if (!blocked.has(s) && !seen.has(s)) { seen.add(s); q.push(s); }
      }
      while (q.length) {
        const u = q.shift();
        for (const e of edgeList) {
          if (e.from === u && !blocked.has(e.to) && !seen.has(e.to)) {
            seen.add(e.to);
            q.push(e.to);
          }
        }
      }
      return seen;
    };

    const baselineReach = bfsReach(roots, normalEdges, new Set());
    const healthyReach = bfsReach(roots, normalEdges, chaosFaults);
    const rerouteEdgeKeys = new Set();
    const rescuedReach = new Set(healthyReach);
    // Activate any fallback edge originating from a healthy/live node toward a non-faulted target!
    let changed = true;
    while (changed) {
      changed = false;
      for (const fe of fallbackEdges) {
        if (!chaosFaults.has(fe.from) && !chaosFaults.has(fe.to) && (rescuedReach.has(fe.from) || !baselineReach.has(fe.from))) {
          const k = `${fe.from}->${fe.to}`;
          if (!rerouteEdgeKeys.has(k)) {
            rerouteEdgeKeys.add(k);
            const sub = bfsReach([fe.to], normalEdges, chaosFaults);
            for (const id of sub) {
              if (!rescuedReach.has(id)) { rescuedReach.add(id); changed = true; }
            }
          }
        }
      }
    }
    const degradedSet = new Set();
    for (const id of baselineReach) {
      if (!chaosFaults.has(id) && !rescuedReach.has(id)) degradedSet.add(id);
    }

    nodeEls.forEach((el) => {
      const id = el.dataset.nodeId;
      if (chaosFaults.has(id)) el.classList.add('is-fault');
      else if (degradedSet.has(id)) el.classList.add('is-degraded');
      else if (rerouteEdgeKeys.size > 0 && rescuedReach.has(id)) el.classList.add('is-active');
    });
    edgeEls.forEach((el) => {
      const k = el.dataset.edge;
      const broken = chaosFaults.has(el.dataset.from) || chaosFaults.has(el.dataset.to) || degradedSet.has(el.dataset.from);
      if (rerouteEdgeKeys.has(k)) {
        el.classList.add('is-reroute', 'is-active');
      } else if (broken) {
        el.classList.add('is-dim');
      }
    });

    const faultNames = [...chaosFaults].map((id) => escClientHtml(nodesMap.get(id)?.label || id)).join('、');
    const degPart = degradedSet.size > 0 ? ` · 下游级联降级 <strong>${degradedSet.size}</strong> 个节点` : ' · 核心下游均保活';
    const fbPart = rerouteEdgeKeys.size > 0 ? ` · 自动切换 <strong>${rerouteEdgeKeys.size}</strong> 条兜底路由` : '';
    setInspector(
      `<span><strong>⚡ 故障注入中</strong>：已断开 <strong>${faultNames}</strong>${degPart}${fbPart}</span><button type="button" class="sky-btn sky-btn-ghost" data-chaos-clear style="padding:2px 9px;font-size:11.5px;">恢复全部节点</button>`
    );
    inspector?.querySelector('[data-chaos-clear]')?.addEventListener('click', () => {
      chaosFaults.clear();
      window.__SKYSHOW_AUDIO__?.tick?.(1.15);
      recomputeChaos();
    });
  }

  function setChaosMode(on) {
    chaosMode = on;
    chaosFaults.clear();
    chaosBtn?.setAttribute('aria-pressed', on ? 'true' : 'false');
    if (on) {
      stopPlay();
      probeMode = false;
      probeStart = null;
      probeBtn?.setAttribute('aria-pressed', 'false');
      activeScenarioIdx = -1;
      scenBtns.forEach((b) => b.setAttribute('aria-pressed', 'false'));
      stepBtns.forEach((b) => b.classList.remove('is-current'));
      window.__SKYSHOW_AUDIO__?.tick?.(1.12);
      recomputeChaos();
    } else {
      resetAll();
    }
  }
  chaosBtn?.addEventListener('click', () => setChaosMode(!chaosMode));

  function traceRoute(fromId, toId) {
    const bfs = (undirected = false) => {
      const q = [[fromId]];
      const seen = new Set([fromId]);
      while (q.length) {
        const path = q.shift();
        const cur = path[path.length - 1];
        if (cur === toId) return path;
        for (const e of edges) {
          if (e.from === cur && !seen.has(e.to)) {
            seen.add(e.to); q.push([...path, e.to]);
          } else if (undirected && e.to === cur && !seen.has(e.from)) {
            seen.add(e.from); q.push([...path, e.from]);
          }
        }
      }
      return null;
    };
    const path = bfs(false) || bfs(true);
    if (!path) {
      setInspector(`<span><strong>${escClientHtml(nodesMap.get(fromId)?.label || fromId)}</strong> 与 <strong>${escClientHtml(nodesMap.get(toId)?.label || toId)}</strong> 之间无连通路径。</span>`);
      probeStart = null;
      return;
    }
    const nodeSet = new Set(path);
    const edgeSet = new Set();
    for (let i = 0; i < path.length - 1; i++) {
      edgeSet.add(`${path[i]}->${path[i + 1]}`);
      edgeSet.add(`${path[i + 1]}->${path[i]}`);
    }
    nodeEls.forEach((el) => {
      const id = el.dataset.nodeId;
      el.classList.toggle('is-active', nodeSet.has(id));
      el.classList.toggle('is-dim', !nodeSet.has(id));
    });
    edgeEls.forEach((el) => {
      const hit = edgeSet.has(el.dataset.edge);
      el.classList.toggle('is-active', hit);
      el.classList.toggle('is-dim', !hit);
    });
    const chain = path.map((id) => escClientHtml(nodesMap.get(id)?.label || id)).join(' → ');
    setInspector(`<span><strong>最短路径（${path.length - 1} 跳）</strong>：${chain}</span><span class="sky-ref-chip">再点任意节点重测</span>`);
    probeStart = null;
  }

  function setInspector(html) {
    if (!inspector || !inspectorWrap) return;
    if (html) {
      inspector.innerHTML = html;
      inspectorWrap.classList.remove('is-closed');
      resetBtn?.classList.remove('is-hidden');
    } else {
      inspectorWrap.classList.add('is-closed');
      resetBtn?.classList.add('is-hidden');
    }
  }

  function stopPlay() {
    if (playTimer) {
      clearInterval(playTimer);
      playTimer = null;
      if (playBtn) playBtn.textContent = '回放';
    }
  }

  function resetAll() {
    stopPlay();
    stepIdx = -1;
    activeScenarioIdx = -1;
    focusedNodeId = null;
    probeMode = false;
    probeStart = null;
    probeBtn?.setAttribute('aria-pressed', 'false');
    chaosMode = false;
    chaosFaults.clear();
    chaosBtn?.setAttribute('aria-pressed', 'false');
    if (rippleLayer) rippleLayer.innerHTML = '';
    scenBtns.forEach((b) => b.setAttribute('aria-pressed', 'false'));
    nodeEls.forEach((el) => el.classList.remove('is-active', 'is-dim', 'is-fault', 'is-degraded'));
    edgeEls.forEach((el) => el.classList.remove('is-active', 'is-dim', 'is-reroute'));
    stepBtns.forEach((b) => b.classList.remove('is-current'));
    setInspector(null);
  }

  function applyScenario(idx) {
    if (activeScenarioIdx === idx) {
      resetAll();
      return;
    }
    const sc = scenarios[idx];
    if (!sc) return;
    stopPlay();
    stepIdx = -1;
    focusedNodeId = null;
    probeMode = false;
    probeBtn?.setAttribute('aria-pressed', 'false');
    stepBtns.forEach((b) => b.classList.remove('is-current'));
    activeScenarioIdx = idx;
    scenBtns.forEach((b, i) => b.setAttribute('aria-pressed', i === idx ? 'true' : 'false'));

    const faultSet = new Set(sc.fault || []);
    const activeSet = new Set(sc.active || []);
    const edgeSet = new Set(sc.edges || []);
    const anyFocus = activeSet.size > 0 || faultSet.size > 0;

    nodeEls.forEach((el) => {
      const id = el.dataset.nodeId;
      el.classList.toggle('is-fault', faultSet.has(id));
      el.classList.toggle('is-active', activeSet.has(id));
      el.classList.toggle('is-dim', anyFocus && !activeSet.has(id) && !faultSet.has(id));
    });
    edgeEls.forEach((el) => {
      const key = el.dataset.edge;
      const hit = edgeSet.size > 0 ? edgeSet.has(key) : (activeSet.has(el.dataset.from) && activeSet.has(el.dataset.to));
      el.classList.toggle('is-active', hit);
      el.classList.toggle('is-dim', edgeSet.size > 0 ? !hit : (anyFocus && !hit));
    });
    setInspector(`<span><strong>${escClientHtml(sc.title)}</strong> — ${escClientHtml(sc.note || '')}</span>`);
  }

  scenBtns.forEach((b) => b.addEventListener('click', () => applyScenario(Number(b.dataset.topoScenario))));

  function highlightNode(nodeId) {
    if (chaosMode) {
      if (chaosFaults.has(nodeId)) {
        chaosFaults.delete(nodeId);
        spawnRipple(nodeId, 'ok');
        window.__SKYSHOW_AUDIO__?.tick?.(1.16);
      } else {
        chaosFaults.add(nodeId);
        spawnRipple(nodeId, 'danger');
        window.__SKYSHOW_AUDIO__?.faultZap?.();
      }
      recomputeChaos();
      return;
    }
    if (probeMode) {
      if (!probeStart) {
        probeStart = nodeId;
        nodeEls.forEach((el) => {
          el.classList.toggle('is-active', el.dataset.nodeId === nodeId);
          el.classList.remove('is-dim');
        });
        edgeEls.forEach((el) => el.classList.remove('is-active', 'is-dim'));
        setInspector(`<span>已选起点 <strong>${escClientHtml(nodesMap.get(nodeId)?.label || nodeId)}</strong> — 请继续点击目标终点节点…</span>`);
        return;
      }
      if (probeStart === nodeId) {
        probeStart = null;
        setInspector('<span>已取消起点，请重新点击起点节点。</span>');
        return;
      }
      traceRoute(probeStart, nodeId);
      return;
    }
    // Second click on same node toggles cleanly back to panorama!
    if (focusedNodeId === nodeId) {
      resetAll();
      return;
    }
    stopPlay();
    stepIdx = -1;
    focusedNodeId = nodeId;
    stepBtns.forEach((b) => b.classList.remove('is-current'));

    const reachable = new Set([nodeId]);
    const activeEdges = new Set();
    const walk = (dir) => {
      const q = [nodeId];
      const seen = new Set([nodeId]);
      while (q.length) {
        const cur = q.shift();
        for (const e of edges) {
          if (dir === 'out' && e.from === cur) {
            activeEdges.add(`${e.from}->${e.to}`);
            reachable.add(e.to);
            if (!seen.has(e.to)) { seen.add(e.to); q.push(e.to); }
          }
          if (dir === 'in' && e.to === cur) {
            activeEdges.add(`${e.from}->${e.to}`);
            reachable.add(e.from);
            if (!seen.has(e.from)) { seen.add(e.from); q.push(e.from); }
          }
        }
      }
    };
    walk('in');
    walk('out');

    nodeEls.forEach((el) => {
      const id = el.dataset.nodeId;
      el.classList.toggle('is-active', id === nodeId);
      el.classList.toggle('is-dim', !reachable.has(id));
    });
    edgeEls.forEach((el) => {
      const key = el.dataset.edge;
      el.classList.toggle('is-active', activeEdges.has(key));
      el.classList.toggle('is-dim', !activeEdges.has(key));
    });

    const node = nodesMap.get(nodeId);
    if (node) {
      const refHtml = node.ref
        ? `<button type="button" class="sky-call-ref" data-topo-ref-jump="${escClientHtml(node.ref)}" title="跳转或复制源码位置">${escClientHtml(node.ref)}</button>`
        : '';
      setInspector(
        `<span><strong>${escClientHtml(node.label)}</strong>（${escClientHtml(node.group || '核心')}）· ${escClientHtml(node.detail || '关联节点共 ' + reachable.size + ' 个')}</span>${refHtml}`
      );
      inspector?.querySelector('[data-topo-ref-jump]')?.addEventListener('click', (e) => {
        const ref = e.currentTarget.dataset.topoRefJump;
        if (ref) triggerFileRefJump(ref);
      });
    }
  }

  function applyStep(idx, allowToggleOff = false) {
    if (!steps.length) return;
    const nextIdx = ((idx % steps.length) + steps.length) % steps.length;
    if (allowToggleOff && stepIdx === nextIdx) {
      resetAll();
      return;
    }
    focusedNodeId = null;
    stepIdx = nextIdx;
    const st = steps[stepIdx];
    const activeSet = new Set(st.active || []);
    const activeEdge = st.edge || '';

    nodeEls.forEach((el) => {
      const id = el.dataset.nodeId;
      el.classList.toggle('is-active', activeSet.has(id));
      el.classList.toggle('is-dim', activeSet.size > 0 && !activeSet.has(id));
    });
    edgeEls.forEach((el) => {
      const match = activeEdge
        ? el.dataset.edge === activeEdge
        : (activeSet.has(el.dataset.from) && activeSet.has(el.dataset.to));
      el.classList.toggle('is-active', match);
      el.classList.toggle('is-dim', !match);
    });
    stepBtns.forEach((b, i) => b.classList.toggle('is-current', i === stepIdx));
    setInspector(`<span><strong>${stepIdx + 1}/${steps.length} · ${escClientHtml(st.title)}</strong> — ${escClientHtml(st.note || '')}</span>`);
  }

  nodeEls.forEach((el) => {
    el.addEventListener('click', () => highlightNode(el.dataset.nodeId));
    el.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        highlightNode(el.dataset.nodeId);
      }
    });
  });

  stepBtns.forEach((b) =>
    b.addEventListener('click', () => {
      stopPlay();
      applyStep(Number(b.dataset.topoStep), true);
    })
  );
  wrap.querySelector('[data-topo-prev]')?.addEventListener('click', () => {
    stopPlay();
    applyStep(stepIdx <= 0 ? steps.length - 1 : stepIdx - 1);
  });
  wrap.querySelector('[data-topo-next]')?.addEventListener('click', () => {
    stopPlay();
    applyStep(stepIdx + 1);
  });
  resetBtn?.addEventListener('click', resetAll);
  playBtn?.addEventListener('click', () => {
    if (playTimer) {
      stopPlay();
      return;
    }
    if (!steps.length) return;
    playBtn.textContent = '暂停';
    applyStep(stepIdx < 0 ? 0 : stepIdx + 1);
    playTimer = setInterval(() => {
      if (stepIdx >= steps.length - 1) {
        stopPlay();
        return;
      }
      applyStep(stepIdx + 1);
    }, 1800);
  });

  cleanups.push(stopPlay);
  topoControllers.set(data.id || wrap.dataset.topology || `topo_${topoControllers.size}`, {
    applyScenario,
    resetAll,
  });

  // Living Topology Optics: 4-dot graduated luminous comet trails flowing along exact SVG paths!
  if (particleLayer && edgeEls.length && !prefersReducedMotion()) {
    const svgNS = 'http://www.w3.org/2000/svg';
    const tailSpecs = [
      { r: '4.3', lag: 0, mul: 1.0, head: true },
      { r: '3.1', lag: 0.024, mul: 0.76, head: false },
      { r: '2.1', lag: 0.050, mul: 0.48, head: false },
      { r: '1.3', lag: 0.076, mul: 0.24, head: false },
    ];
    const runners = edgeEls.slice(0, 14).map((edgeEl, i) => {
      const pathEl = edgeEl.querySelector('path.sky-edge-path');
      const dots = tailSpecs.map((sp) => {
        const dot = document.createElementNS(svgNS, 'circle');
        dot.setAttribute('r', sp.r);
        dot.setAttribute('class', sp.head ? 'sky-flow-dot is-head' : 'sky-flow-dot');
        particleLayer.appendChild(dot);
        return { el: dot, lag: sp.lag, mul: sp.mul };
      });
      let cachedLen = 0;
      try { cachedLen = pathEl && typeof pathEl.getTotalLength === 'function' ? pathEl.getTotalLength() : 0; } catch {}
      return { edgeEl, pathEl, dots, t: (i * 0.23) % 1, len: cachedLen };
    });
    let vis = true;
    let pRaf = null;
    function tickParticles() {
      if (!vis || document.hidden || prefersReducedMotion()) { pRaf = null; return; }
      const hasAnyActive = edgeEls.some((el) => el.classList.contains('is-active'));
      for (const r of runners) {
        if (!r.pathEl || typeof r.pathEl.getPointAtLength !== 'function') continue;
        const isAct = r.edgeEl.classList.contains('is-active');
        const isDim = r.edgeEl.classList.contains('is-dim');
        const isReroute = r.edgeEl.classList.contains('is-reroute');
        const show = !isDim && (isReroute || (hasAnyActive ? isAct : r.edgeEl.dataset.kind !== 'fallback'));
        if (!show) {
          for (const d of r.dots) d.el.style.opacity = '0';
          continue;
        }
        const len = r.len > 12 ? r.len : (r.len = r.pathEl.getTotalLength());
        if (len < 12) {
          for (const d of r.dots) d.el.style.opacity = '0';
          continue;
        }
        r.t = (r.t + (isAct || isReroute ? 0.011 : 0.0048)) % 1;
        const baseOp = isAct || isReroute ? 0.98 : 0.55;
        for (const d of r.dots) {
          const tp = r.t - d.lag;
          if (tp < 0.01) { d.el.style.opacity = '0'; continue; }
          const pt = r.pathEl.getPointAtLength(tp * len);
          d.el.setAttribute('cx', pt.x.toFixed(1));
          d.el.setAttribute('cy', pt.y.toFixed(1));
          d.el.classList.toggle('is-reroute', isReroute);
          d.el.style.opacity = (baseOp * d.mul).toFixed(2);
        }
      }
      pRaf = requestAnimationFrame(tickParticles);
    }
    let ioTopo = null;
    if ('IntersectionObserver' in window) {
      ioTopo = new IntersectionObserver((ents) => {
        vis = ents[0]?.isIntersecting ?? true;
        if (vis && !pRaf) pRaf = requestAnimationFrame(tickParticles);
      }, { threshold: 0.05 });
      ioTopo.observe(wrap);
    }
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && vis && !pRaf) pRaf = requestAnimationFrame(tickParticles);
    }, { signal: sig });
    cleanups.push(() => {
      vis = false;
      if (pRaf) { cancelAnimationFrame(pRaf); pRaf = null; }
      ioTopo?.disconnect();
    });
    pRaf = requestAnimationFrame(tickParticles);
  }
});

/* --- 4. Plan Tree Smooth Disclosure, Call-Stack Jump & Reversible Schema Editing --- */
function triggerFileRefJump(refRaw) {
  const ref = String(refRaw || '').trim();
  if (!ref) return;
  const baseFile = ref.replace(/:\d+$/, '');
  const targets = [...document.querySelectorAll('[data-claim-at]')];
  const hit =
    targets.find((el) => el.dataset.claimAt === ref) ||
    targets.find((el) => (el.dataset.claimAt || '').startsWith(baseFile)) ||
    targets.find((el) => ref.startsWith((el.dataset.claimAt || '').replace(/:\d+$/, '')));
  if (!hit) {
    if (HOST && typeof HOST.openFileRef === 'function') {
      HOST.openFileRef(ref);
    } else {
      navigator.clipboard?.writeText(ref).catch(() => {});
      showToast(`已复制源码路径：${ref}`);
    }
    return;
  }
  let cur = hit;
  while (cur) {
    if (cur.classList?.contains('sky-claim')) {
      cur.classList.remove('is-collapsed');
      cur.querySelector(':scope > .sky-claim-head [data-claim-toggle]')?.setAttribute('aria-expanded', 'true');
    }
    cur = cur.parentElement;
  }
  hit.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'center' });
  hit.classList.remove('is-jump-flash');
  void hit.offsetWidth;
  hit.classList.add('is-jump-flash');
  setTimeout(() => hit.classList.remove('is-jump-flash'), 1400);
  if (HOST && typeof HOST.openFileRef === 'function') {
    showToast(`已定位代码变更：${ref}`, () => HOST.openFileRef(ref));
    const undoBtn = toastEl?.querySelector('.sky-toast-undo');
    if (undoBtn) undoBtn.textContent = '在侧栏打开源码';
  }
}

document.querySelectorAll('[data-call-jump]').forEach((btn) => {
  btn.addEventListener('click', () => triggerFileRefJump(btn.dataset.callJump));
});
document.querySelectorAll('[data-claim-toggle]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const claim = btn.closest('.sky-claim');
    if (!claim) return;
    const next = !claim.classList.contains('is-collapsed');
    claim.classList.toggle('is-collapsed', next);
    btn.setAttribute('aria-expanded', next ? 'false' : 'true');
  });
});

document.querySelectorAll('[data-plan-depth-seg]').forEach((seg) => {
  const planId = seg.dataset.planDepthSeg;
  const root = document.querySelector(`[data-plan-root="${planId}"]`);
  seg.querySelectorAll('[data-plan-depth]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const mode = btn.dataset.planDepth;
      seg.querySelectorAll('[data-plan-depth]').forEach((b) =>
        b.setAttribute('aria-pressed', b === btn ? 'true' : 'false')
      );
      syncSegmented(seg, true);
      root?.querySelectorAll('.sky-claim').forEach((c) => {
        const d = Number(c.dataset.depth);
        const shouldCollapse = mode === 'overview' ? d >= 1 : mode === 'standard' ? d >= 2 : false;
        c.classList.toggle('is-collapsed', shouldCollapse);
        c.querySelector(':scope > .sky-claim-head [data-claim-toggle]')?.setAttribute(
          'aria-expanded',
          shouldCollapse ? 'false' : 'true'
        );
      });
    });
  });
});

function syncSchemaDirty(ta) {
  const dirty = ta.value.trim() !== (ta.dataset.schemaOrig || '').trim();
  const wrap = ta.closest('[data-schema-wrap]');
  if (!wrap) return dirty;
  wrap.classList.toggle('is-dirty', dirty);
  const st = wrap.querySelector('[data-schema-status]');
  const rev = wrap.querySelector('[data-schema-revert]');
  if (st) st.textContent = dirty ? '已修改' : '可直接修改';
  if (rev) rev.classList.toggle('is-hidden', !dirty);
  return dirty;
}

document.querySelectorAll('[data-schema-revert]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const ta = document.querySelector(`[data-schema-id="${btn.dataset.schemaRevert}"]`);
    if (!ta) return;
    ta.value = ta.dataset.schemaOrig || '';
    syncSchemaDirty(ta);
    updateRespondCounters();
    showToast('已恢复为原始结构');
  });
});

/* --- 5. Bidirectional Decisions, Undoable Comments & Respond FSM --- */
const askCards = [...document.querySelectorAll('.sky-ask')];
const floatBar = document.querySelector('[data-float-bar]');
const floatStatus = document.querySelector('[data-float-status]');
const respondBadge = document.querySelector('[data-respond-badge]');
const topRespondBtn = document.querySelector('.sky-bar [data-open-respond]');
const topRespondLabel = document.querySelector('[data-respond-label]');

function countSchemaEdits() {
  let n = 0;
  document.querySelectorAll('.sky-schema-edit').forEach((ta) => {
    if (syncSchemaDirty(ta)) n++;
  });
  return n;
}

let prevSignalCount = -1;
function updateRespondCounters() {
  const totalAsks = askCards.length;
  let answered = 0;
  askCards.forEach((card) => {
    const id = card.dataset.askId;
    const vals = state.decisions[id] || [];
    const done = vals.length > 0;
    if (done) answered++;
    card.classList.toggle('is-answered', done);
    const chip = card.querySelector('[data-ask-state]');
    if (chip) chip.textContent = done ? '已选' : '待选';
    document.querySelectorAll(`[data-ask-jump="${id}"]`).forEach((pill) => {
      pill.classList.toggle('is-done', done);
    });
  });

  const edits = countSchemaEdits();
  const totalSignals = answered + state.comments.length + edits;

  if (respondBadge) {
    respondBadge.textContent = String(totalSignals);
    respondBadge.style.display = totalSignals > 0 ? 'inline-flex' : 'none';
    if (prevSignalCount !== -1 && totalSignals !== prevSignalCount && !prefersReducedMotion()) {
      respondBadge.classList.add('is-bump');
      setTimeout(() => respondBadge.classList.remove('is-bump'), 180);
    }
  }
  prevSignalCount = totalSignals;

  if (topRespondBtn && topRespondLabel) {
    const emphasize = totalAsks > 0 || totalSignals > 0;
    topRespondBtn.classList.toggle('sky-btn-primary', emphasize);
    topRespondBtn.classList.toggle('sky-btn-ghost', !emphasize);
    topRespondLabel.textContent = emphasize ? '回传 AI' : '批注';
  }

  if (floatBar) {
    const scrolledPastFold = (window.scrollY || 0) > 240;
    const shouldShow = totalSignals > 0 || (totalAsks > 0 && scrolledPastFold);
    floatBar.classList.toggle('is-hidden', !shouldShow);
    const remaining = Math.max(0, totalAsks - answered);
    if (floatStatus) {
      if (remaining > 0) floatStatus.textContent = `还有 ${remaining} 项待拍板`;
      else if (totalAsks > 0) floatStatus.textContent = `已全部拍板（${answered} 项${state.comments.length ? ' · ' + state.comments.length + ' 条批注' : ''}）`;
      else if (totalSignals > 0) floatStatus.textContent = `已记录 ${totalSignals} 处批注与修改`;
    }
  }
  if (HOST && typeof HOST.onSignalSummary === 'function') {
    HOST.onSignalSummary({ answered, totalAsks, comments: state.comments.length, edits, totalSignals });
  }
  scheduleDraftPersist();
}

window.addEventListener('scroll', () => {
  if (askCards.length > 0 && floatBar) updateRespondCounters();
}, { passive: true, signal: sig });

// Restore any server-persisted draft state (decisions, notes, schema edits) when mounted inside MCP App
if (HOST?.initialDraft) {
  askCards.forEach((card) => {
    const id = card.dataset.askId;
    const savedVals = state.decisions[id] || [];
    if (savedVals.length) {
      card.querySelectorAll('.sky-opt').forEach((lbl) => {
        const box = lbl.querySelector('input');
        if (box && savedVals.includes(box.value)) {
          box.checked = true;
          lbl.classList.add('is-selected');
        }
      });
    }
    const noteInp = card.querySelector(`[data-ask-note="${id}"]`);
    if (noteInp && state.notes[id]) noteInp.value = state.notes[id];
  });
  const savedSchemas = HOST.initialDraft.schemaEdits || {};
  document.querySelectorAll('.sky-schema-edit').forEach((ta) => {
    const sid = ta.dataset.schemaId;
    if (sid && typeof savedSchemas[sid] === 'string') {
      ta.value = savedSchemas[sid];
      syncSchemaDirty(ta);
    }
  });
  // Re-render restored inline comments visibly back onto their original blocks!
  if (state.comments.length) {
    const commentBtns = [...document.querySelectorAll('[data-comment-target]')];
    const fallbackHost = document.querySelector('.sky-main') || document.body;
    state.comments.forEach((item) => {
      const btn = commentBtns.find((b) => b.dataset.commentTarget === item.target);
      const host = btn?.closest('.sky-exhibit, .sky-claim, .sky-section') || fallbackHost;
      renderCommentPill(host, item);
    });
  }
}

askCards.forEach((card) => {
  const id = card.dataset.askId;
  card.querySelectorAll('.sky-opt input').forEach((inp) => {
    inp.addEventListener('change', () => {
      const checked = [...card.querySelectorAll('.sky-opt input:checked')].map((i) => i.value);
      state.decisions[id] = checked;
      card.querySelectorAll('.sky-opt').forEach((lbl) => {
        const box = lbl.querySelector('input');
        lbl.classList.toggle('is-selected', Boolean(box?.checked));
      });
      updateRespondCounters();
    });
  });
  const noteInput = card.querySelector('[data-ask-note]');
  noteInput?.addEventListener('input', () => {
    state.notes[id] = noteInput.value.trim();
    scheduleDraftPersist();
  });
});

document.querySelectorAll('.sky-schema-edit').forEach((ta) => {
  ta.addEventListener('input', updateRespondCounters);
});

document.querySelector('[data-next-ask]')?.addEventListener('click', () => {
  const next = askCards.find((c) => !c.classList.contains('is-answered')) || askCards[0];
  if (next) {
    let p = next.parentElement;
    while (p) {
      if (p.classList?.contains('sky-claim')) {
        p.classList.remove('is-collapsed');
        p.querySelector(':scope > .sky-claim-head [data-claim-toggle]')?.setAttribute('aria-expanded', 'true');
      }
      p = p.parentElement;
    }
    next.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'center' });
  }
});

// Inline Commenting: visible where written, toggleable, removable with Undo!
function renderCommentPill(host, item) {
  const pill = document.createElement('div');
  pill.className = 'sky-comment-pill';
  pill.dataset.commentId = item.id;
  const txt = document.createElement('span');
  txt.textContent = item.text;
  const del = document.createElement('button');
  del.type = 'button';
  del.className = 'sky-comment-trigger';
  del.textContent = '收回';
  del.addEventListener('click', () => {
    const idx = state.comments.findIndex((c) => c.id === item.id);
    if (idx !== -1) {
      const removed = state.comments.splice(idx, 1)[0];
      pill.remove();
      updateRespondCounters();
      showToast('已收回这条批注', () => {
        state.comments.splice(idx, 0, removed);
        renderCommentPill(host, removed);
        updateRespondCounters();
      });
    }
  });
  pill.appendChild(txt);
  pill.appendChild(del);
  host.appendChild(pill);
}

document.querySelectorAll('[data-comment-target]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const target = btn.dataset.commentTarget || '页面区块';
    const host = btn.closest('.sky-exhibit, .sky-claim, .sky-section') || btn.parentElement;
    const existing = host.querySelector(':scope > .sky-inline-comment-box');
    if (existing) { existing.remove(); return; }
    const box = document.createElement('div');
    box.className = 'sky-inline-comment-box';
    box.style.cssText = 'margin:8px 0;padding:10px;background:var(--surface);border:1px solid var(--line-strong);border-radius:var(--radius-sm);display:flex;gap:8px;align-items:center;animation:skyPopIn var(--dur-fast) var(--ease-spring);';
    box.innerHTML = `<input type="text" class="sky-ask-note" style="margin:0;flex:1;" placeholder="写下想法或修改建议（回车记录）" />
      <button type="button" class="sky-btn sky-btn-primary" data-save-cmt>记录</button>
      <button type="button" class="sky-btn sky-btn-ghost" data-cancel-cmt>取消</button>`;
    host.appendChild(box);
    const input = box.querySelector('input');
    input.focus();
    const save = () => {
      const text = input.value.trim();
      if (!text) { box.remove(); return; }
      const item = { id: `c_${Date.now().toString(36)}`, target, text, at: new Date().toISOString() };
      state.comments.push(item);
      box.remove();
      renderCommentPill(host, item);
      updateRespondCounters();
    };
    box.querySelector('[data-cancel-cmt]').addEventListener('click', () => box.remove());
    box.querySelector('[data-save-cmt]').addEventListener('click', save);
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); save(); }
      if (e.key === 'Escape') { e.preventDefault(); box.remove(); }
    });
  });
});

function buildRespondPayload() {
  const decisions = askCards.map((card) => {
    const id = card.dataset.askId;
    return {
      id,
      title: card.dataset.askTitle || id,
      selected: state.decisions[id] || [],
      note: state.notes[id] || '',
    };
  });
  const schemaEdits = [];
  document.querySelectorAll('.sky-schema-edit').forEach((ta) => {
    if (ta.value.trim() !== (ta.dataset.schemaOrig || '').trim()) {
      schemaEdits.push({ id: ta.dataset.schemaId, before: ta.dataset.schemaOrig, after: ta.value });
    }
  });
  const payload = {
    workId: META.workId || 'skyshow-work',
    title: META.title || document.title,
    submittedAt: new Date().toISOString(),
    decisions,
    schemaEdits,
    comments: state.comments,
    sandboxSnapshots: state.sandboxSnapshots,
  };

  const lines = [`# SkyShow 回传 · ${payload.title}`, ''];
  if (decisions.length) {
    lines.push('## 已选方案');
    for (const d of decisions) {
      const choice = d.selected.length ? d.selected.join(' / ') : '(未选择)';
      lines.push(`- **${d.title}**: ${choice}${d.note ? `（补充：${d.note}）` : ''}`);
    }
    lines.push('');
  }
  if (schemaEdits.length) {
    lines.push('## 数据结构修改');
    for (const s of schemaEdits) lines.push(`\`\`\`\n${s.after}\n\`\`\``);
    lines.push('');
  }
  if (state.comments.length) {
    lines.push('## 页面批注');
    for (const c of state.comments) lines.push(`- [${c.target}] ${c.text}`);
    lines.push('');
  }
  const sbKeys = Object.keys(state.sandboxSnapshots);
  if (sbKeys.length) {
    lines.push('## 沙盒参数');
    for (const k of sbKeys) lines.push(`- ${k}: ${JSON.stringify(state.sandboxSnapshots[k])}`);
  }
  return { payload, markdown: lines.join('\n') };
}

const modalMask = document.querySelector('[data-respond-modal]');
const previewEl = document.querySelector('[data-respond-preview]');

document.querySelectorAll('[data-open-respond]').forEach((btn) => {
  btn.addEventListener('click', () => {
    setPopoverOpen(false);
    const { markdown } = buildRespondPayload();
    if (previewEl) previewEl.textContent = markdown;
    modalMask?.classList.add('is-open');
  }, { signal: sig });
});
document.querySelector('[data-close-respond]')?.addEventListener('click', () => {
  modalMask?.classList.remove('is-open');
}, { signal: sig });
modalMask?.addEventListener('click', (e) => {
  if (e.target === modalMask) modalMask.classList.remove('is-open');
}, { signal: sig });

async function copyTextSafe(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch {}
    ta.remove();
    return ok;
  }
}

function flashButtonDone(btn, doneText) {
  if (!btn) return;
  const orig = btn.textContent;
  btn.classList.add('is-done');
  btn.textContent = `✓ ${doneText}`;
  setTimeout(() => {
    btn.classList.remove('is-done');
    btn.textContent = orig;
  }, 1200);
}

const copyBtn = document.querySelector('[data-copy-respond]');
copyBtn?.addEventListener('click', async () => {
  const { markdown } = buildRespondPayload();
  await copyTextSafe(markdown);
  flashButtonDone(copyBtn, '已复制');
  showToast('已复制，直接粘贴回对话即可');
}, { signal: sig });

document.querySelector('[data-download-respond]')?.addEventListener('click', () => {
  const { payload } = buildRespondPayload();
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `${payload.workId || 'skyshow'}.reply.json`;
  a.click();
  URL.revokeObjectURL(a.href);
  showToast('已导出回执文件');
}, { signal: sig });

const attachBtn = document.querySelector('[data-attach-respond]');
attachBtn?.addEventListener('click', async () => {
  const { payload, markdown } = buildRespondPayload();
  if (HOST && typeof HOST.updateModelContext === 'function') {
    const ok = await HOST.updateModelContext({ payload, markdown });
    if (ok) {
      flashButtonDone(attachBtn, '已挂入');
      setTimeout(() => modalMask?.classList.remove('is-open'), 420);
      showToast('已挂入下条消息的上下文胶囊，补充几句发送即可');
      return;
    }
  }
  await copyTextSafe(markdown);
  flashButtonDone(attachBtn, '已复制');
  showToast('当前视图不支持上下文胶囊，已为你复制回执');
}, { signal: sig });

const sendBtn = document.querySelector('[data-send-respond]');
sendBtn?.addEventListener('click', async () => {
  if (state.respondState === 'SUBMITTING') return;
  state.respondState = 'SUBMITTING';
  const { payload, markdown } = buildRespondPayload();

  if (HOST && typeof HOST.sendMessage === 'function') {
    try {
      const sent = await HOST.sendMessage({ payload, markdown });
      if (sent) {
        state.respondState = 'SENT_TO_BRIDGE';
        flashButtonDone(sendBtn, '已发送');
        setTimeout(() => modalMask?.classList.remove('is-open'), 420);
        showToast('已直接发送到当前对话');
        setTimeout(() => { state.respondState = 'IDLE'; }, 500);
        return;
      }
    } catch {}
  }

  const inferredBridge =
    META.bridgeUrl ||
    (window.location.protocol === 'http:' && /^(127\.0\.0\.1|localhost)$/.test(window.location.hostname)
      ? `${window.location.origin}/api/respond`
      : '');

  if (inferredBridge && META.respondMode !== 'copy_only') {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 2500);
    try {
      const res = await fetch(inferredBridge, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...payload, markdown }),
        signal: ctrl.signal,
      });
      clearTimeout(timer);
      if (res.ok) {
        state.respondState = 'SENT_TO_BRIDGE';
        flashButtonDone(sendBtn, '已发送');
        setTimeout(() => modalMask?.classList.remove('is-open'), 420);
        showToast('已发回 AI，可回到对话继续');
        setTimeout(() => { state.respondState = 'IDLE'; }, 500);
        return;
      }
    } catch {
      clearTimeout(timer);
    }
  }

  await copyTextSafe(markdown);
  state.respondState = 'FALLBACK_COPIED';
  flashButtonDone(sendBtn, '已复制');
  setTimeout(() => modalMask?.classList.remove('is-open'), 420);
  showToast('离线文件已自动复制回执，粘贴给 AI 即可');
  setTimeout(() => { state.respondState = 'IDLE'; }, 500);
}, { signal: sig });

// Top Decision Jump Pills auto-expand any collapsed parent claim before scrolling
document.querySelectorAll('[data-ask-jump]').forEach((pill) => {
  pill.addEventListener('click', (e) => {
    const id = pill.dataset.askJump;
    const target = document.getElementById(`ask_${id}`);
    if (!target) return;
    e.preventDefault();
    let cur = target.parentElement;
    while (cur) {
      if (cur.classList?.contains('sky-claim') && cur.classList.contains('is-collapsed')) {
        cur.classList.remove('is-collapsed');
        const tgl = cur.querySelector(':scope > .sky-claim-head [data-claim-toggle]');
        if (tgl) tgl.setAttribute('aria-expanded', 'true');
      }
      cur = cur.parentElement;
    }
    target.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'center' });
    target.classList.remove('is-jump-flash');
    void target.offsetWidth;
    target.classList.add('is-jump-flash');
  });
});

updateRespondCounters();

/* --- 6. Zero-CDN 3D Engine Provided by iso3d.js (mount3DScene) --- */

/* --- 7. Causal Sandbox Solver + Cross-Block Living Resonance (Chart Playhead & Case Sync) --- */
const sandboxControllers = new Map();

function interpSeriesY(pts, xVal) {
  if (!pts || !pts.length) return 0;
  if (xVal <= pts[0][0]) return pts[0][1];
  if (xVal >= pts[pts.length - 1][0]) return pts[pts.length - 1][1];
  for (let i = 1; i < pts.length; i++) {
    const [x0, y0] = pts[i - 1];
    const [x1, y1] = pts[i];
    if (xVal >= x0 && xVal <= x1) {
      const r = (xVal - x0) / Math.max(1e-6, x1 - x0);
      return Math.round(y0 + (y1 - y0) * r);
    }
  }
  return pts[pts.length - 1][1];
}

function syncCrossBlockResonance(sbId, env) {
  // 1) Slide SVG live playhead on any linked curve chart
  document.querySelectorAll(`[data-chart-bind="${sbId}"]`).forEach((wrap) => {
    let meta;
    try { meta = JSON.parse(wrap.dataset.chartMeta || '{}'); } catch { return; }
    const bindX = wrap.dataset.chartBindX || 'flow_time';
    const rawX = env[bindX];
    if (typeof rawX !== 'number' || !Number.isFinite(rawX)) return;
    const xClamped = Math.max(meta.xMin, Math.min(meta.xMax, rawX));
    const plotW = meta.width - meta.padL - meta.padR;
    const plotH = meta.height - meta.padT - meta.padB;
    const px = meta.padL + ((xClamped - meta.xMin) / Math.max(1e-6, meta.xMax - meta.xMin)) * plotW;

    const ph = wrap.querySelector('[data-chart-playhead]');
    if (ph) {
      ph.style.opacity = '1';
      const line = ph.querySelector('[data-ph-line]');
      const bg = ph.querySelector('[data-ph-bg]');
      const lbl = ph.querySelector('[data-ph-lbl]');
      const dotsG = ph.querySelector('[data-ph-dots]');
      line?.setAttribute('x1', px.toFixed(1));
      line?.setAttribute('x2', px.toFixed(1));
      const pillW = 80;
      const pillX = Math.max(meta.padL, Math.min(meta.width - meta.padR - pillW, px - pillW / 2));
      bg?.setAttribute('x', pillX.toFixed(1));
      bg?.setAttribute('width', String(pillW));
      lbl?.setAttribute('x', (pillX + pillW / 2).toFixed(1));
      if (lbl) lbl.textContent = `当前 ${rawX}${meta.xUnit || ''}`;

      const toneVar = (t) => t === 'ok' ? 'var(--ok)' : t === 'warn' ? 'var(--warn)' : t === 'danger' ? 'var(--danger)' : 'var(--accent)';
      const summaries = [];
      if (dotsG) {
        dotsG.innerHTML = '';
        const svgNS = 'http://www.w3.org/2000/svg';
        for (const s of meta.series || []) {
          const yVal = interpSeriesY(s.points, xClamped);
          const py = meta.padT + plotH - ((yVal - meta.yMin) / Math.max(1e-6, meta.yMax - meta.yMin)) * plotH;
          const c = document.createElementNS(svgNS, 'circle');
          c.setAttribute('cx', px.toFixed(1));
          c.setAttribute('cy', py.toFixed(1));
          c.setAttribute('r', '4.4');
          c.setAttribute('fill', toneVar(s.tone));
          c.setAttribute('stroke', 'var(--canvas)');
          c.setAttribute('stroke-width', '1.8');
          dotsG.appendChild(c);
          const shortLbl = escClientHtml(String(s.label || '').split('（')[0].slice(0, 5));
          summaries.push(`<span>${shortLbl} <strong>${escClientHtml(yVal)}${escClientHtml(meta.yUnit || '')}</strong></span>`);
        }
      }
      const liveBar = wrap.querySelector('[data-chart-live-bar]');
      if (liveBar) liveBar.innerHTML = summaries.join('<span class="sky-meta-sep">·</span>');
    }
  });

  // 2) Illuminate matching real-world symptom card in linked :::cases block
  document.querySelectorAll(`[data-cases-target="${sbId}"] .sky-case[data-case-match]`).forEach((card) => {
    const expr = card.dataset.caseMatch;
    if (!expr) return;
    let hit = false;
    try { hit = Boolean(skyEvalExpr(expr, env)); } catch {}
    card.classList.toggle('is-resonating', hit);
  });
}

document.querySelectorAll('[data-sandbox]').forEach((wrap) => {
  let cfg;
  try {
    cfg = JSON.parse(wrap.dataset.sandboxJson || '{}');
  } catch {
    return;
  }
  const controls = cfg.controls || [];
  const formulas = cfg.formulas || [];
  const readouts = cfg.readouts || [];
  const verdicts = cfg.verdicts || [];
  const chapters = cfg.chapters || [];
  const latestState = { tone: 'ok', flowNorm: 0.5, heatNorm: 0.5 };
  let prevTone = null;
  let activeSliderEl = null;
  let tweenRaf = null;
  let sceneHandle = null;

  function cancelTween() {
    if (tweenRaf) {
      cancelAnimationFrame(tweenRaf);
      tweenRaf = null;
    }
  }
  cleanups.push(cancelTween);

  function solve(overrideValues = null, fromUser = false) {
    const env = {};
    for (const c of controls) {
      const inp = wrap.querySelector(`[data-sb-ctrl="${c.id}"]`);
      const raw = overrideValues && c.id in overrideValues
        ? overrideValues[c.id]
        : (inp ? Number(inp.value) : Number(c.default ?? c.min ?? 0));
      const decimals = String(c.step || 1).includes('.') ? String(c.step).split('.')[1].length : 0;
      const val = Number(raw.toFixed(decimals));
      env[c.id] = val;
      if (inp && overrideValues && c.id in overrideValues) inp.value = String(val);
      if (inp) {
        const minV = Number(c.min ?? 0);
        const maxV = Number(c.max ?? 100);
        const pct = ((val - minV) / Math.max(1e-6, maxV - minV)) * 100;
        inp.style.setProperty('--pct', `${Math.max(0, Math.min(100, pct)).toFixed(1)}%`);
      }
      const lbl = wrap.querySelector(`[data-sb-val="${c.id}"]`);
      if (lbl) lbl.textContent = String(val);
    }
    for (const f of formulas) {
      env[f.id] = skyEvalExpr(f.expr, env);
    }

    for (const r of readouts) {
      const val = env[r.id] ?? 0;
      const numEl = wrap.querySelector(`[data-sb-out="${r.id}"]`);
      if (numEl) numEl.textContent = String(val);
      const card = wrap.querySelector(`[data-sb-readout="${r.id}"]`);
      const bar = wrap.querySelector(`[data-sb-bar="${r.id}"]`);
      let st = 'ok';
      let ratio = 0.5;
      if (r.targetMin !== null && r.targetMax !== null) {
        const span = Math.max(1, r.targetMax - r.targetMin);
        const lo = r.targetMin - span * 1.2;
        const hi = r.targetMax + span * 1.2;
        ratio = Math.max(0.06, Math.min(1, (val - lo) / (hi - lo)));
        if (val < r.targetMin) st = 'warn';
        else if (val > r.targetMax) st = 'danger';
        else st = 'ok';
      } else {
        ratio = Math.max(0.08, Math.min(1, Math.abs(val) / 100));
      }
      if (card) card.dataset.state = st;
      if (bar) bar.style.transform = `scaleX(${ratio.toFixed(4)})`;
    }

    let matched = verdicts.find((v) => v.when === 'default') || verdicts[verdicts.length - 1];
    for (const v of verdicts) {
      if (v.when && v.when !== 'default') {
        if (skyEvalExpr(v.when, env)) { matched = v; break; }
      }
    }
    const vBox = wrap.querySelector('[data-sb-verdict]');
    const vTitle = wrap.querySelector('[data-sb-verdict-title]');
    const vDetail = wrap.querySelector('[data-sb-verdict-detail]');
    if (matched) {
      const nextTone = matched.tone || 'ok';
      // Magnetic Sweet-Spot Detent: chime + golden-ok halo when sliding into the sweet zone!
      if (fromUser && prevTone && prevTone !== 'ok' && nextTone === 'ok') {
        window.__SKYSHOW_AUDIO__?.sweetSpot?.();
        if (activeSliderEl) {
          activeSliderEl.classList.remove('is-sweet-spot');
          void activeSliderEl.offsetWidth;
          activeSliderEl.classList.add('is-sweet-spot');
          setTimeout(() => activeSliderEl?.classList.remove('is-sweet-spot'), 460);
        }
      }
      prevTone = nextTone;
      latestState.tone = nextTone;
      if (vBox) vBox.dataset.tone = latestState.tone;
      if (vTitle) vTitle.textContent = matched.title || '';
      if (vDetail) vDetail.textContent = matched.detail || '';
    }

    if (cfg.scene3d) {
      const flowKey = cfg.scene3d.bindFlow || 'time';
      const heatKey = cfg.scene3d.bindHeat || 'temp';
      const flowVal = env[flowKey] ?? env.time ?? 28;
      const heatVal = env[heatKey] ?? env.temp ?? 93;
      const unitOf = (k) =>
        (readouts.find((r) => r.id === k)?.unit || controls.find((c) => c.id === k)?.unit || '');
      const heatUnit = unitOf(heatKey);
      const flowUnit = unitOf(flowKey);
      const midStatus = latestState.tone === 'ok' ? '同步稳态' : latestState.tone === 'warn' ? '切主偏慢' : '抖动告警';
      const midBase = cfg.scene3d.midLabel || '核心阻力层';
      const midFormatted = (cfg.scene3d.preset === 'server-rack' && !midBase.includes('·')) ? `${midBase} · ${midStatus}` : midBase;
      Object.assign(latestState, env, {
        preset: cfg.scene3d.preset || 'espresso-machine',
        flow: flowVal,
        flowNorm: Math.max(0.05, Math.min(1, flowVal / 55)),
        heatNorm: Math.max(0.05, Math.min(1, (heatVal - 84) / 16)),
        topLabel: `${cfg.scene3d.topLabel || '热压输入'} · ${heatVal}${heatUnit}`,
        midLabel: midFormatted,
        botLabel: `${cfg.scene3d.botLabel || '稳态输出'} · ${flowVal}${flowUnit}`,
      });
      if (prefersReducedMotion()) sceneHandle?.redraw();
    }

    state.sandboxSnapshots[cfg.id || 'sandbox'] = env;
    syncCrossBlockResonance(cfg.id || 'sandbox', env);
  }

  function tweenToTargets(targets) {
    cancelTween();
    if (prefersReducedMotion()) {
      solve(targets);
      return;
    }
    const startVals = {};
    for (const k of Object.keys(targets)) {
      const inp = wrap.querySelector(`[data-sb-ctrl="${k}"]`);
      startVals[k] = inp ? Number(inp.value) : targets[k];
    }
    const t0 = performance.now();
    const dur = 300;
    function step(now) {
      const p = Math.min(1, (now - t0) / dur);
      const ease = 1 - Math.pow(1 - p, 3);
      const cur = {};
      for (const [k, endV] of Object.entries(targets)) {
        cur[k] = startVals[k] + (endV - startVals[k]) * ease;
      }
      solve(cur);
      if (p < 1) tweenRaf = requestAnimationFrame(step);
      else { tweenRaf = null; solve(targets); }
    }
    tweenRaf = requestAnimationFrame(step);
  }

  wrap.querySelectorAll('[data-sb-ctrl]').forEach((inp) => {
    inp.addEventListener('pointerdown', cancelTween);
    inp.addEventListener('input', () => {
      activeSliderEl = inp;
      cancelTween();
      window.__SKYSHOW_AUDIO__?.tick?.(0.95);
      solve(null, true);
    });
  });

  const chapBtns = [...wrap.querySelectorAll('[data-sb-chap]')];
  const chapNote = wrap.querySelector('[data-sb-chap-note]');
  chapBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const idx = Number(btn.dataset.sbChap);
      const ch = chapters[idx];
      if (!ch) return;
      chapBtns.forEach((b, i) => b.classList.toggle('is-active', i === idx));
      if (chapNote) chapNote.textContent = ch.note || '';
      if (ch.set && Object.keys(ch.set).length) {
        tweenToTargets(ch.set);
      }
    });
  });

  function evalWithOverrides(overrides) {
    const testEnv = {};
    for (const c of controls) {
      const inp = wrap.querySelector(`[data-sb-ctrl="${c.id}"]`);
      testEnv[c.id] = c.id in overrides
        ? overrides[c.id]
        : (inp ? Number(inp.value) : Number(c.default ?? c.min ?? 0));
    }
    for (const f of formulas) {
      testEnv[f.id] = skyEvalExpr(f.expr, testEnv);
    }
    return testEnv;
  }

  function scrubOutputTo(outputId, targetX) {
    cancelTween();
    // Case 1: outputId is directly a slider control
    const direct = controls.find((c) => c.id === outputId);
    if (direct) {
      const step = Number(direct.step || 1);
      const snapped = Math.round(targetX / step) * step;
      const clamped = Math.max(Number(direct.min), Math.min(Number(direct.max), snapped));
      solve({ [direct.id]: clamped });
      return { ctrl: direct, val: clamped, actual: clamped };
    }
    // Case 2: inverse-solve primary driving control across discrete steps
    let bestCtrl = null;
    let bestSpan = 0;
    for (const c of controls) {
      const loVal = evalWithOverrides({ [c.id]: Number(c.min) })[outputId];
      const hiVal = evalWithOverrides({ [c.id]: Number(c.max) })[outputId];
      if (typeof loVal === 'number' && typeof hiVal === 'number') {
        const span = Math.abs(hiVal - loVal);
        if (span > bestSpan) {
          bestSpan = span;
          bestCtrl = c;
        }
      }
    }
    if (!bestCtrl || bestSpan < 1e-4) return null;
    const cMin = Number(bestCtrl.min);
    const cMax = Number(bestCtrl.max);
    const cStep = Math.max(1e-4, Number(bestCtrl.step || 1));
    const count = Math.min(240, Math.max(2, Math.round((cMax - cMin) / cStep)));
    let chosenVal = cMin;
    let chosenActual = targetX;
    let bestErr = Infinity;
    for (let i = 0; i <= count; i++) {
      const cand = Math.min(cMax, cMin + i * cStep);
      const out = evalWithOverrides({ [bestCtrl.id]: cand })[outputId];
      const err = Math.abs(out - targetX);
      if (err < bestErr) {
        bestErr = err;
        chosenVal = cand;
        chosenActual = out;
      }
    }
    solve({ [bestCtrl.id]: chosenVal });
    return { ctrl: bestCtrl, val: chosenVal, actual: chosenActual };
  }

  solve();
  const s3 = wrap.querySelector('[data-scene3d-wrap]');
  if (s3) {
    sceneHandle = mount3DScene(s3, () => latestState);
    if (sceneHandle) {
      const s3Id = s3.dataset.scene3dId || cfg.id || 'sandbox';
      scene3dHandles.set(s3Id, sceneHandle);
      scene3dMounts.push({ el: s3, handle: sceneHandle });
      if (sceneHandle.destroy) cleanups.push(sceneHandle.destroy);
    }
  }
  sandboxControllers.set(cfg.id || 'sandbox', {
    wrap,
    tweenToTargets,
    scrubOutputTo,
    pullShot: () => wrap.querySelector('[data-3d-pull]')?.click(),
    selectChapter: (idx) => wrap.querySelector(`[data-sb-chap="${idx}"]`)?.click(),
  });
});

// Bidirectional Living Resonance: clicking or dragging directly along a linked Curve Chart inverse-dials the Sandbox & 3D machine!
document.querySelectorAll('[data-chart-bind]').forEach((wrap) => {
  const sbId = wrap.dataset.chartBind;
  const bindX = wrap.dataset.chartBindX || 'flow_time';
  const svg = wrap.querySelector('.sky-chart-svg');
  const hintEl = wrap.querySelector('[data-chart-scrub-hint]');
  let meta;
  try { meta = JSON.parse(wrap.dataset.chartMeta || '{}'); } catch { return; }
  if (!svg || !meta.width) return;
  let scrubbing = false;

  const scrubAtClientX = (clientX) => {
    const ctrl = sandboxControllers.get(sbId);
    if (!ctrl || !ctrl.scrubOutputTo) return;
    const rect = svg.getBoundingClientRect();
    if (!rect.width) return;
    const svgX = ((clientX - rect.left) / rect.width) * meta.width;
    const plotW = Math.max(1, meta.width - meta.padL - meta.padR);
    const ratio = Math.max(0, Math.min(1, (svgX - meta.padL) / plotW));
    const targetX = meta.xMin + ratio * (meta.xMax - meta.xMin);
    const res = ctrl.scrubOutputTo(bindX, targetX);
    if (res && hintEl) {
      const dec = String(res.ctrl.step || 1).includes('.') ? String(res.ctrl.step).split('.')[1].length : 0;
      hintEl.textContent = `已联动反推 · ${res.ctrl.label} ${Number(res.val).toFixed(dec)}${res.ctrl.unit || ''} → ${res.actual}${meta.xUnit || ''}`;
    }
  };

  svg.addEventListener('pointerdown', (e) => {
    scrubbing = true;
    wrap.classList.add('is-scrubbing');
    svg.setPointerCapture?.(e.pointerId);
    scrubAtClientX(e.clientX);
  });
  svg.addEventListener('pointermove', (e) => {
    if (!scrubbing) return;
    scrubAtClientX(e.clientX);
  });
  const endScrub = () => {
    if (!scrubbing) return;
    scrubbing = false;
    wrap.classList.remove('is-scrubbing');
  };
  svg.addEventListener('pointerup', endScrub);
  svg.addEventListener('pointercancel', endScrub);
});

// Reverse Resonance: clicking a symptom/defect card dials the sandbox live & pulls a shot!
document.querySelectorAll('[data-resonate-sb]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const sbId = btn.dataset.resonateSb;
    const ctrl = sandboxControllers.get(sbId);
    if (!ctrl) return;
    const targets = {};
    for (const pair of (btn.dataset.resonateSet || '').split(',')) {
      const [k, v] = pair.split('=').map((s) => s.trim());
      if (k && v !== undefined && Number.isFinite(Number(v))) targets[k] = Number(v);
    }
    ctrl.wrap.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'center' });
    if (Object.keys(targets).length) ctrl.tweenToTargets(targets);
    setTimeout(() => ctrl.pullShot(), 320);
    showToast(`已同步到实验台：${btn.textContent}`);
  });
});

document.querySelectorAll('[data-standalone-3d]').forEach((wrap) => {
  const h = mount3DScene(wrap, () => ({ tone: 'ok', flowNorm: 0.55, heatNorm: 0.45 }));
  if (h) {
    const id = wrap.dataset.scene3dId || wrap.dataset.standalone3d || `scene_${scene3dHandles.size}`;
    scene3dHandles.set(id, h);
    scene3dMounts.push({ el: wrap, handle: h });
    if (h.destroy) cleanups.push(h.destroy);
  }
});

/* --- 7.5 Scrollytelling Camera Choreography & Subtle Viewport 3D Parallax Breathing --- */
document.querySelectorAll('[data-scrolly-steps]').forEach((list) => {
  const targetId = list.dataset.scrollyTarget || '';
  const items = [...list.querySelectorAll('.sky-step-item.is-scrolly-step')];
  if (!items.length) return;
  let activeEl = null;

  function activateStep(item, fromClick = false) {
    if (!item || (activeEl === item && !fromClick)) return;
    activeEl = item;
    items.forEach((it) => it.classList.toggle('is-scrolly-active', it === item));
    if (item.dataset.scrollyCamera) {
      try {
        const cam = JSON.parse(item.dataset.scrollyCamera);
        const h = (targetId && scene3dHandles.get(targetId)) || [...scene3dHandles.values()][0];
        h?.setCamera?.(cam);
      } catch {}
    }
    if (item.dataset.scrollyScenario !== undefined) {
      const scIdx = Number(item.dataset.scrollyScenario);
      const tc = (targetId && topoControllers.get(targetId)) || [...topoControllers.values()][0];
      if (tc && Number.isFinite(scIdx)) tc.applyScenario(scIdx);
    }
    if (item.dataset.scrollyChapter !== undefined) {
      const chIdx = Number(item.dataset.scrollyChapter);
      const sb = (targetId && sandboxControllers.get(targetId)) || [...sandboxControllers.values()][0];
      if (sb && Number.isFinite(chIdx)) sb.selectChapter?.(chIdx);
    }
    if (fromClick) window.__SKYSHOW_AUDIO__?.tick?.(1.08);
  }

  items.forEach((item) => {
    item.addEventListener('click', () => activateStep(item, true));
    item.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); activateStep(item, true); }
    });
  });

  if ('IntersectionObserver' in window && !prefersReducedMotion()) {
    const ioScrolly = new IntersectionObserver((entries) => {
      for (const ent of entries) {
        if (ent.isIntersecting) activateStep(ent.target, false);
      }
    }, { root: scrollHost || null, rootMargin: '-28% 0px -42% 0px', threshold: 0.2 });
    items.forEach((it) => ioScrolly.observe(it));
    cleanups.push(() => ioScrolly.disconnect());
  }
});

if (scene3dMounts.length && !prefersReducedMotion()) {
  let parallaxRaf = null;
  cleanups.push(() => { if (parallaxRaf) cancelAnimationFrame(parallaxRaf); });
  const sync3dBreath = () => {
    parallaxRaf = null;
    const vh = scrollHost ? scrollHost.clientHeight : window.innerHeight;
    if (!vh) return;
    for (const m of scene3dMounts) {
      const r = m.el.getBoundingClientRect();
      if (r.bottom < 0 || r.top > vh) continue;
      const centerRatio = ((r.top + r.height / 2) / vh) * 2 - 1; // -1..+1
      m.handle.setScrollOffset?.(centerRatio * 0.14);
    }
  };
  const onParallaxScroll = () => { if (!parallaxRaf) parallaxRaf = requestAnimationFrame(sync3dBreath); };
  (scrollHost || window).addEventListener('scroll', onParallaxScroll, { passive: true, signal: sig });
}

// Universal hover crosshair on standalone (non-sandbox-bound) curve charts!
document.querySelectorAll('[data-chart-hover][data-chart-meta]').forEach((wrap) => {
  let meta;
  try { meta = JSON.parse(wrap.dataset.chartMeta || '{}'); } catch { return; }
  const svg = wrap.querySelector('.sky-chart-svg');
  const ph = wrap.querySelector('[data-chart-playhead]');
  const line = wrap.querySelector('[data-ph-line]');
  const bg = wrap.querySelector('[data-ph-bg]');
  const lbl = wrap.querySelector('[data-ph-lbl]');
  const dotsG = wrap.querySelector('[data-ph-dots]');
  const liveBar = wrap.querySelector('[data-chart-live-bar]');
  if (!svg || !ph) return;
  const plotW = meta.width - meta.padL - meta.padR;
  const plotH = meta.height - meta.padT - meta.padB;
  const toneVar = (t) => t === 'ok' ? 'var(--ok)' : t === 'warn' ? 'var(--warn)' : t === 'danger' ? 'var(--danger)' : t === 'muted' ? 'var(--muted)' : 'var(--accent)';
  svg.addEventListener('pointermove', (e) => {
    const rect = svg.getBoundingClientRect();
    if (!rect.width) return;
    const svgX = ((e.clientX - rect.left) / rect.width) * meta.width;
    const ratio = Math.max(0, Math.min(1, (svgX - meta.padL) / Math.max(1, plotW)));
    const xVal = Math.round((meta.xMin + ratio * (meta.xMax - meta.xMin)) * 10) / 10;
    const px = meta.padL + ratio * plotW;
    ph.style.opacity = '1';
    line?.setAttribute('x1', px.toFixed(1));
    line?.setAttribute('x2', px.toFixed(1));
    const pillW = 84;
    const pillX = Math.max(meta.padL, Math.min(meta.width - meta.padR - pillW, px - pillW / 2));
    bg?.setAttribute('x', pillX.toFixed(1));
    if (lbl) { lbl.setAttribute('x', (pillX + pillW / 2).toFixed(1)); lbl.textContent = `${xVal}${meta.xUnit || ''}`; }
    const summaries = [];
    if (dotsG) {
      dotsG.innerHTML = '';
      const svgNS = 'http://www.w3.org/2000/svg';
      for (const s of meta.series || []) {
        const yVal = interpSeriesY(s.points, xVal);
        const py = meta.padT + plotH - ((yVal - meta.yMin) / Math.max(1e-6, meta.yMax - meta.yMin)) * plotH;
        const c = document.createElementNS(svgNS, 'circle');
        c.setAttribute('cx', px.toFixed(1)); c.setAttribute('cy', py.toFixed(1));
        c.setAttribute('r', '4.2'); c.setAttribute('fill', toneVar(s.tone));
        c.setAttribute('stroke', 'var(--canvas)'); c.setAttribute('stroke-width', '1.6');
        dotsG.appendChild(c);
        summaries.push(`<span>${escClientHtml(String(s.label || '').slice(0, 8))} <strong>${escClientHtml(yVal)}${escClientHtml(meta.yUnit || '')}</strong></span>`);
      }
    }
    if (liveBar) liveBar.innerHTML = summaries.join('<span class="sky-meta-sep">·</span>');
  });
  svg.addEventListener('pointerleave', () => {
    ph.style.opacity = '0';
    if (liveBar) liveBar.innerHTML = '';
  });
});

// Subtle column-click sorting on :::compare tables
document.querySelectorAll('.sky-table').forEach((tbl) => {
  const ths = [...tbl.querySelectorAll('thead th')];
  const tbody = tbl.querySelector('tbody');
  if (!ths.length || !tbody) return;
  ths.forEach((th, colIdx) => {
    th.style.cursor = 'pointer';
    th.title = '点击按此列排序';
    let asc = true;
    th.addEventListener('click', () => {
      const rows = [...tbody.querySelectorAll('tr')];
      rows.sort((a, b) => {
        const av = a.children[colIdx]?.textContent.trim() || '';
        const bv = b.children[colIdx]?.textContent.trim() || '';
        const an = parseFloat(av.replace(/[^\d.-]/g, ''));
        const bn = parseFloat(bv.replace(/[^\d.-]/g, ''));
        if (Number.isFinite(an) && Number.isFinite(bn) && !Number.isNaN(an) && !Number.isNaN(bn)) {
          return asc ? an - bn : bn - an;
        }
        return asc ? av.localeCompare(bv, 'zh-CN') : bv.localeCompare(av, 'zh-CN');
      });
      asc = !asc;
      rows.forEach((r) => tbody.appendChild(r));
    });
  });
});

/* --- 8. Interactive UI Mockup Prototype Switcher --- */
document.querySelectorAll('[data-mock-seg]').forEach((seg) => {
  const id = seg.dataset.mockSeg;
  const root = document.querySelector(`[data-mockup-root="${id}"]`);
  const panes = root ? [...root.querySelectorAll('[data-mock-pane]')] : [];
  seg.querySelectorAll('[data-mock-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const idx = Number(btn.dataset.mockTab);
      seg.querySelectorAll('[data-mock-tab]').forEach((b) =>
        b.setAttribute('aria-pressed', b === btn ? 'true' : 'false')
      );
      syncSegmented(seg, true);
      panes.forEach((p, i) => p.classList.toggle('is-active', i === idx));
    });
  });
});
document.querySelectorAll('[data-mockup-root]').forEach((root) => {
  const fb = root.querySelector('[data-mock-feedback]');
  const mockId = root.dataset.mockupRoot;
  const seg = document.querySelector(`[data-mock-seg="${mockId}"]`);
  root.querySelectorAll('[data-mock-action]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const label = btn.dataset.mockAction || '';
      if (fb) fb.textContent = `已体验：${label}`;
      if (btn.dataset.mockGoto !== undefined && seg) {
        const targetTab = seg.querySelector(`[data-mock-tab="${btn.dataset.mockGoto}"]`);
        targetTab?.click();
        showToast(`${label} · 已切换到对应界面态`);
      }
    });
  });
});

  return {
    getRespondPayload: buildRespondPayload,
    setView,
    openRespondModal: () => {
      const { markdown } = buildRespondPayload();
      if (previewEl) previewEl.textContent = markdown;
      modalMask?.classList.add('is-open');
    },
    destroy: () => window.__SKYSHOW_CLEANUP__?.(),
  };
}

window.__SKYSHOW_BOOT__ = bootSkyShowRuntime;
if (!window.__SKYSHOW_MANUAL_BOOT__) {
  bootSkyShowRuntime(window.__SKYSHOW__, null);
}
