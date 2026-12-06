/* SkyShow Zero-Dependency Fluid Interactive Client Runtime */
const META = window.__SKYSHOW__ || {};
const reduceMotionMQ = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
const prefersReducedMotion = () => Boolean(reduceMotionMQ?.matches);

const state = {
  view: document.body.dataset.view || 'read',
  slideIdx: 0,
  decisions: {},
  notes: {},
  comments: [],
  lastRemovedComment: null,
  sandboxSnapshots: {},
  respondState: 'IDLE',
};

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
  window.addEventListener('resize', () => syncSegmented(seg, false), { passive: true });
});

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
});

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
    window.scrollTo({ top: 0, behavior: 'instant' });
  }
}

document.querySelectorAll('[data-view-btn]').forEach((btn) => {
  btn.addEventListener('click', () => setView(btn.dataset.viewBtn));
});
document.querySelector('[data-deck-prev]')?.addEventListener('click', () => {
  if (state.slideIdx > 0) {
    state.slideIdx--;
    syncDeck(-1);
  }
});
document.querySelector('[data-deck-next]')?.addEventListener('click', () => {
  if (state.slideIdx < slides.length - 1) {
    state.slideIdx++;
    syncDeck(1);
  }
});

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
});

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
  const playBtn = wrap.querySelector('[data-topo-play]');
  let stepIdx = -1;
  let focusedNodeId = null;
  let playTimer = null;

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
    focusedNodeId = null;
    nodeEls.forEach((el) => el.classList.remove('is-active', 'is-dim'));
    edgeEls.forEach((el) => el.classList.remove('is-active', 'is-dim'));
    stepBtns.forEach((b) => b.classList.remove('is-current'));
    setInspector(null);
  }

  function highlightNode(nodeId) {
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
      const refHtml = node.ref ? `<span class="sky-ref-chip">${node.ref}</span>` : '';
      setInspector(
        `<span><strong>${node.label}</strong>（${node.group || '核心'}）· ${node.detail || '关联节点共 ' + reachable.size + ' 个'}</span>${refHtml}`
      );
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
    setInspector(`<span><strong>${stepIdx + 1}/${steps.length} · ${st.title}</strong> — ${st.note || ''}</span>`);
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
});

/* --- 4. Plan Tree Smooth Disclosure & Reversible Schema Editing --- */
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
    const shouldShow = totalAsks > 0 || totalSignals > 0;
    floatBar.classList.toggle('is-hidden', !shouldShow);
    const remaining = Math.max(0, totalAsks - answered);
    if (floatStatus) {
      if (remaining > 0) floatStatus.textContent = `还有 ${remaining} 项待拍板`;
      else if (totalAsks > 0) floatStatus.textContent = `已全部拍板（${answered} 项${state.comments.length ? ' · ' + state.comments.length + ' 条批注' : ''}）`;
      else if (totalSignals > 0) floatStatus.textContent = `已记录 ${totalSignals} 处批注与修改`;
    }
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
    const host = btn.closest('.sky-section, .sky-claim') || btn.parentElement;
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
  });
});
document.querySelector('[data-close-respond]')?.addEventListener('click', () => {
  modalMask?.classList.remove('is-open');
});
modalMask?.addEventListener('click', (e) => {
  if (e.target === modalMask) modalMask.classList.remove('is-open');
});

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
});

document.querySelector('[data-download-respond]')?.addEventListener('click', () => {
  const { payload } = buildRespondPayload();
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `${payload.workId || 'skyshow'}.reply.json`;
  a.click();
  URL.revokeObjectURL(a.href);
  showToast('已导出回执文件');
});

const sendBtn = document.querySelector('[data-send-respond]');
sendBtn?.addEventListener('click', async () => {
  if (state.respondState === 'SUBMITTING') return;
  state.respondState = 'SUBMITTING';
  const { payload, markdown } = buildRespondPayload();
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
});

updateRespondCounters();

/* --- 6. Zero-CDN 3D Isometric Cutaway Engine (Momentum + Idle Sleep) --- */
function mount3DScene(container, getParams) {
  const canvas = container.querySelector('[data-scene3d-canvas]');
  if (!canvas) return null;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const DEFAULT_AZ = 0.65;
  const DEFAULT_EL = 0.48;
  let az = DEFAULT_AZ;
  let el = DEFAULT_EL;
  let velAz = 0;
  let velEl = 0;
  let exploded = false;
  let explodeFactor = 0;
  let dragging = false;
  let lastX = 0;
  let lastY = 0;
  let tick = 0;
  let inViewport = true;
  let rafId = null;

  const cutBtn = container.querySelector('[data-3d-cutaway]');
  const resetBtn = container.querySelector('[data-3d-reset]');

  function syncResetVisibility() {
    const modified = exploded || Math.abs(az - DEFAULT_AZ) > 0.04 || Math.abs(el - DEFAULT_EL) > 0.04;
    resetBtn?.classList.toggle('is-hidden', !modified);
  }

  cutBtn?.addEventListener('click', () => {
    exploded = !exploded;
    cutBtn.textContent = exploded ? '合拢装配' : '剖面展开';
    syncResetVisibility();
    ensureLoop();
  });

  resetBtn?.addEventListener('click', () => {
    az = DEFAULT_AZ;
    el = DEFAULT_EL;
    velAz = 0;
    velEl = 0;
    exploded = false;
    if (cutBtn) cutBtn.textContent = '剖面展开';
    syncResetVisibility();
    drawFrame(false);
  });

  canvas.addEventListener('pointerdown', (e) => {
    dragging = true;
    velAz = 0;
    velEl = 0;
    lastX = e.clientX;
    lastY = e.clientY;
    canvas.setPointerCapture?.(e.pointerId);
    ensureLoop();
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    const dx = (e.clientX - lastX) * 0.01;
    const dy = (e.clientY - lastY) * 0.008;
    az += dx;
    el = Math.max(0.15, Math.min(1.15, el + dy));
    velAz = dx * 0.7;
    velEl = dy * 0.6;
    lastX = e.clientX;
    lastY = e.clientY;
    syncResetVisibility();
    if (prefersReducedMotion()) drawFrame(false);
  });
  const stopDrag = () => { dragging = false; };
  canvas.addEventListener('pointerup', stopDrag);
  canvas.addEventListener('pointercancel', stopDrag);

  function proj(x, y, z, cx, cy, scale) {
    const ca = Math.cos(az), sa = Math.sin(az);
    const ce = Math.cos(el), se = Math.sin(el);
    const rx = x * ca - z * sa;
    const rz = x * sa + z * ca;
    const ry = y * ce - rz * se;
    return [cx + rx * scale, cy - ry * scale, rz];
  }

  function drawBox(cx, cy, sc, x0, y0, z0, w, h, d, fillTop, fillLeft, fillRight, stroke) {
    const hw = w / 2, hd = d / 2;
    const pts = [
      proj(x0 - hw, y0, z0 - hd, cx, cy, sc),
      proj(x0 + hw, y0, z0 - hd, cx, cy, sc),
      proj(x0 + hw, y0, z0 + hd, cx, cy, sc),
      proj(x0 - hw, y0, z0 + hd, cx, cy, sc),
      proj(x0 - hw, y0 + h, z0 - hd, cx, cy, sc),
      proj(x0 + hw, y0 + h, z0 - hd, cx, cy, sc),
      proj(x0 + hw, y0 + h, z0 + hd, cx, cy, sc),
      proj(x0 - hw, y0 + h, z0 + hd, cx, cy, sc),
    ];
    const poly = (idxs, fill) => {
      ctx.beginPath();
      idxs.forEach((i, k) => (k === 0 ? ctx.moveTo(pts[i][0], pts[i][1]) : ctx.lineTo(pts[i][0], pts[i][1])));
      ctx.closePath();
      ctx.fillStyle = fill;
      ctx.fill();
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 1;
      ctx.stroke();
    };
    poly([0, 1, 5, 4], fillLeft);
    poly([1, 2, 6, 5], fillRight);
    poly([2, 3, 7, 6], fillLeft);
    poly([3, 0, 4, 7], fillRight);
    poly([4, 5, 6, 7], fillTop);
  }

  function drawFrame(loop = true) {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const rect = canvas.getBoundingClientRect();
    const w = Math.max(260, Math.round(rect.width || 500));
    const h = Math.max(220, Math.round(rect.height || 250));
    if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
      canvas.width = w * dpr;
      canvas.height = h * dpr;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    const style = getComputedStyle(document.documentElement);
    const ink = style.getPropertyValue('--ink').trim() || '#171614';
    const accent = style.getPropertyValue('--accent').trim() || '#1E3BA5';
    const okCol = style.getPropertyValue('--ok').trim() || '#1F6F54';
    const warnCol = style.getPropertyValue('--warn').trim() || '#A66318';
    const dangerCol = style.getPropertyValue('--danger').trim() || '#B53D29';
    const surface = style.getPropertyValue('--surface').trim() || '#EFECE4';
    const surfaceStrong = style.getPropertyValue('--surface-strong').trim() || '#E6E1D6';
    const lineCol = style.getPropertyValue('--line-strong').trim() || 'rgba(0,0,0,0.22)';

    const reduced = prefersReducedMotion();
    if (!dragging && !reduced) {
      az += velAz;
      el = Math.max(0.15, Math.min(1.15, el + velEl));
      velAz *= 0.9;
      velEl *= 0.9;
      if (Math.abs(velAz) < 0.0004) velAz = 0;
      if (Math.abs(velEl) < 0.0004) velEl = 0;
    }
    const targetExp = exploded ? 1 : 0;
    explodeFactor = reduced ? targetExp : explodeFactor + (targetExp - explodeFactor) * 0.14;
    if (!reduced) tick += 0.032;

    const params = getParams ? getParams() : { flowNorm: 0.55, heatNorm: 0.5, tone: 'ok' };
    const cx = w * 0.46;
    const cy = h * 0.62;
    const sc = Math.min(w, h) * 0.25;
    const spread = explodeFactor * 0.55;

    ctx.strokeStyle = lineCol;
    ctx.globalAlpha = 0.22;
    for (let g = -2; g <= 2; g++) {
      const a = proj(g * 0.7, -0.9, -1.4, cx, cy, sc);
      const b = proj(g * 0.7, -0.9, 1.4, cx, cy, sc);
      ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
      const c = proj(-1.4, -0.9, g * 0.7, cx, cy, sc);
      const d = proj(1.4, -0.9, g * 0.7, cx, cy, sc);
      ctx.beginPath(); ctx.moveTo(c[0], c[1]); ctx.lineTo(d[0], d[1]); ctx.stroke();
    }
    ctx.globalAlpha = 1;

    const fluidCol = params.tone === 'danger' ? dangerCol : params.tone === 'warn' ? warnCol : okCol;

    drawBox(cx, cy, sc, 0, -0.82 - spread * 0.4, 0, 1.45, 0.32, 1.15, surface, surfaceStrong, surface, lineCol);
    const fillH = 0.14 + 0.12 * Math.min(1, Math.max(0.15, params.flowNorm ?? 0.55));
    drawBox(cx, cy, sc, 0, -0.78 - spread * 0.4, 0, 0.95, fillH, 0.75, fluidCol, fluidCol, fluidCol, lineCol);
    drawBox(cx, cy, sc, 0, -0.15, 0, 1.25, 0.36, 1.0, surfaceStrong, surface, surfaceStrong, accent);
    const heatTint = (params.heatNorm ?? 0.5) > 0.7 ? dangerCol : accent;
    drawBox(cx, cy, sc, 0, 0.42 + spread * 0.85, 0, 1.35, 0.42, 1.05, surface, surfaceStrong, surface, heatTint);

    const speed = Math.max(0.35, Math.min(2.1, 1.55 - (params.flowNorm ?? 0.5)));
    ctx.fillStyle = fluidCol;
    for (let i = 0; i < 6; i++) {
      const phase = (tick * speed + i / 6) % 1;
      const py = 0.42 + spread * 0.85 - phase * (1.1 + spread * 1.15);
      const px = Math.sin(i * 1.9) * 0.16;
      const pz = Math.cos(i * 1.4) * 0.14;
      const p = proj(px, py, pz, cx, cy, sc);
      ctx.beginPath();
      ctx.arc(p[0], p[1], 3.1, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.font = '11px -apple-system, "PingFang SC", sans-serif';
    const labels = [
      { y: 0.65 + spread * 0.85, text: params.topLabel || '热压输入舱' },
      { y: 0.05, text: params.midLabel || '核心阻力层' },
      { y: -0.62 - spread * 0.4, text: params.botLabel || '稳态输出舱' },
    ];
    labels.forEach((lb) => {
      const p0 = proj(0.72, lb.y, 0, cx, cy, sc);
      const lx = Math.min(w - 92, p0[0] + 22);
      ctx.strokeStyle = lineCol;
      ctx.beginPath(); ctx.moveTo(p0[0], p0[1]); ctx.lineTo(lx - 4, p0[1]); ctx.stroke();
      ctx.fillStyle = ink;
      ctx.fillText(lb.text, lx, p0[1] + 4);
    });

    if (loop && inViewport && !document.hidden && !reduced) {
      rafId = requestAnimationFrame(() => drawFrame(true));
    } else {
      rafId = null;
    }
  }

  function ensureLoop() {
    if (prefersReducedMotion()) {
      drawFrame(false);
      return;
    }
    if (!rafId && inViewport && !document.hidden) {
      rafId = requestAnimationFrame(() => drawFrame(true));
    }
  }

  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((entries) => {
      inViewport = entries[0]?.isIntersecting ?? true;
      if (inViewport) ensureLoop();
      else if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
    }, { threshold: 0.05 });
    io.observe(canvas);
  }
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && inViewport) ensureLoop();
    else if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
  });

  drawFrame(false);
  ensureLoop();
  return { redraw: () => drawFrame(false) };
}

/* --- 7. Causal Sandbox Solver (Interruptible Chapter Tween + 0ms Manual Drag) --- */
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
  let tweenRaf = null;
  let sceneHandle = null;

  function cancelTween() {
    if (tweenRaf) {
      cancelAnimationFrame(tweenRaf);
      tweenRaf = null;
    }
  }

  function solve(overrideValues = null) {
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
      latestState.tone = matched.tone || 'ok';
      if (vBox) vBox.dataset.tone = latestState.tone;
      if (vTitle) vTitle.textContent = matched.title || '';
      if (vDetail) vDetail.textContent = matched.detail || '';
    }

    if (cfg.scene3d) {
      const flowVal = env[cfg.scene3d.bindFlow] ?? 28;
      const heatVal = env[cfg.scene3d.bindHeat] ?? 93;
      latestState.flowNorm = Math.max(0.05, Math.min(1, flowVal / 55));
      latestState.heatNorm = Math.max(0.05, Math.min(1, (heatVal - 84) / 16));
      latestState.topLabel = `${cfg.scene3d.topLabel || '热压输入'} · ${heatVal}`;
      latestState.midLabel = cfg.scene3d.midLabel || '核心阻力层';
      latestState.botLabel = `${cfg.scene3d.botLabel || '稳态输出'} · ${flowVal}`;
      if (prefersReducedMotion()) sceneHandle?.redraw();
    }

    state.sandboxSnapshots[cfg.id || 'sandbox'] = env;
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
      cancelTween();
      solve();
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

  solve();
  const s3 = wrap.querySelector('[data-scene3d-wrap]');
  if (s3) sceneHandle = mount3DScene(s3, () => latestState);
});

document.querySelectorAll('[data-standalone-3d]').forEach((wrap) => {
  mount3DScene(wrap, () => ({ tone: 'ok', flowNorm: 0.55, heatNorm: 0.45 }));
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
  root.querySelectorAll('[data-mock-action]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (fb) fb.textContent = `已触发：${btn.dataset.mockAction}`;
    });
  });
});
