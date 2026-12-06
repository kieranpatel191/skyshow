/* SkyShow Zero-Dependency Interactive Client Runtime */
const META = window.__SKYSHOW__ || {};
const state = {
  view: document.body.dataset.view || 'read',
  slideIdx: 0,
  decisions: {},
  notes: {},
  comments: [],
  sandboxSnapshots: {},
  respondState: 'IDLE',
};

const toastEl = document.querySelector('[data-toast]');
let toastTimer = null;
function showToast(msg) {
  if (!toastEl) return;
  toastEl.textContent = msg;
  toastEl.classList.add('is-show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove('is-show'), 2800);
}

/* --- 1. Register, Theme & View (Read <-> 16:9 Deck) --- */
const slides = [...document.querySelectorAll('.sky-slide')];
const deckCounter = document.querySelector('[data-deck-counter]');
const deckProgress = document.querySelector('[data-deck-progress]');

function syncDeck() {
  if (!slides.length) return;
  state.slideIdx = Math.max(0, Math.min(slides.length - 1, state.slideIdx));
  slides.forEach((el, i) => el.classList.toggle('is-current-slide', i === state.slideIdx));
  if (deckCounter) deckCounter.textContent = `${state.slideIdx + 1} / ${slides.length}`;
  if (deckProgress) {
    const pct = slides.length > 1 ? ((state.slideIdx + 1) / slides.length) * 100 : 100;
    deckProgress.style.width = `${pct.toFixed(1)}%`;
  }
}

function setView(v) {
  state.view = v === 'deck' ? 'deck' : 'read';
  document.body.dataset.view = state.view;
  document.querySelectorAll('[data-view-btn]').forEach((btn) => {
    btn.setAttribute('aria-pressed', btn.dataset.viewBtn === state.view ? 'true' : 'false');
  });
  if (state.view === 'deck') {
    syncDeck();
    window.scrollTo({ top: 0, behavior: 'instant' });
  }
}

document.querySelectorAll('[data-view-btn]').forEach((btn) => {
  btn.addEventListener('click', () => setView(btn.dataset.viewBtn));
});
document.querySelector('[data-deck-prev]')?.addEventListener('click', () => {
  state.slideIdx--;
  syncDeck();
});
document.querySelector('[data-deck-next]')?.addEventListener('click', () => {
  state.slideIdx++;
  syncDeck();
});

document.addEventListener('keydown', (e) => {
  if (state.view !== 'deck') return;
  const tag = (e.target && e.target.tagName) || '';
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
  if (e.key === 'ArrowRight' || e.key === 'PageDown' || e.key === ' ') {
    e.preventDefault();
    state.slideIdx++;
    syncDeck();
  } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
    e.preventDefault();
    state.slideIdx--;
    syncDeck();
  } else if (e.key === 'Escape') {
    setView('read');
  }
});

const regSelect = document.querySelector('[data-register-select]');
regSelect?.addEventListener('change', () => {
  document.documentElement.dataset.register = regSelect.value;
});

const themeBtn = document.querySelector('[data-theme-toggle]');
themeBtn?.addEventListener('click', () => {
  const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  document.documentElement.dataset.theme = next;
  themeBtn.textContent = next === 'dark' ? '浅色纸面' : '深色仪器';
});

if (state.view === 'deck') syncDeck();

/* --- 2. Topology Interactive Graph + Reachability + Step Replay --- */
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
  const inspector = wrap.querySelector('[data-topo-inspector]');
  const nodeEls = [...wrap.querySelectorAll('.sky-node')];
  const edgeEls = [...wrap.querySelectorAll('.sky-edge')];
  const stepBtns = [...wrap.querySelectorAll('[data-topo-step]')];
  const playBtn = wrap.querySelector('[data-topo-play]');
  let stepIdx = -1;
  let playTimer = null;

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
    nodeEls.forEach((el) => el.classList.remove('is-active', 'is-dim'));
    edgeEls.forEach((el) => el.classList.remove('is-active', 'is-dim'));
    stepBtns.forEach((b) => b.classList.remove('is-current'));
    if (inspector) {
      inspector.innerHTML = '<span>全景模式：点击任意节点查看上下游可达链路，或点击「回放」单步推演。</span>';
    }
  }

  function highlightNode(nodeId) {
    stopPlay();
    stepIdx = -1;
    stepBtns.forEach((b) => b.classList.remove('is-current'));
    // BFS upstream and downstream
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
    if (inspector && node) {
      const refHtml = node.ref ? `<span class="sky-ref-chip">${node.ref}</span>` : '';
      inspector.innerHTML = `<span><strong>${node.label}</strong>（${node.group || '核心'}）· ${node.detail || '已高亮上下游可达节点共 ' + reachable.size + ' 个'}</span>${refHtml}`;
    }
  }

  function applyStep(idx) {
    if (!steps.length) return;
    stepIdx = ((idx % steps.length) + steps.length) % steps.length;
    const st = steps[stepIdx];
    const activeSet = new Set(st.active || []);
    const activeEdge = st.edge || '';

    nodeEls.forEach((el) => {
      const id = el.dataset.nodeId;
      el.classList.toggle('is-active', activeSet.has(id));
      el.classList.toggle('is-dim', activeSet.size > 0 && !activeSet.has(id));
    });
    edgeEls.forEach((el) => {
      const match = activeEdge ? el.dataset.edge === activeEdge : (activeSet.has(el.dataset.from) && activeSet.has(el.dataset.to));
      el.classList.toggle('is-active', match);
      el.classList.toggle('is-dim', !match);
    });
    stepBtns.forEach((b, i) => b.classList.toggle('is-current', i === stepIdx));
    if (inspector) {
      inspector.innerHTML = `<span><strong>步骤 ${stepIdx + 1}/${steps.length} · ${st.title}</strong> — ${st.note || ''}</span>`;
    }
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

  stepBtns.forEach((b) => b.addEventListener('click', () => {
    stopPlay();
    applyStep(Number(b.dataset.topoStep));
  }));
  wrap.querySelector('[data-topo-prev]')?.addEventListener('click', () => {
    stopPlay();
    applyStep(stepIdx <= 0 ? steps.length - 1 : stepIdx - 1);
  });
  wrap.querySelector('[data-topo-next]')?.addEventListener('click', () => {
    stopPlay();
    applyStep(stepIdx + 1);
  });
  wrap.querySelector('[data-topo-reset]')?.addEventListener('click', resetAll);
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

/* --- 3. Plan Tree Collapse / Expand --- */
document.querySelectorAll('[data-claim-toggle]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const claim = btn.closest('.sky-claim');
    if (!claim) return;
    const next = !claim.classList.contains('is-collapsed');
    claim.classList.toggle('is-collapsed', next);
    btn.setAttribute('aria-expanded', next ? 'false' : 'true');
  });
});
document.querySelectorAll('[data-plan-expand-all]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const root = document.querySelector(`[data-plan-root="${btn.dataset.planExpandAll}"]`);
    root?.querySelectorAll('.sky-claim').forEach((c) => c.classList.remove('is-collapsed'));
  });
});
document.querySelectorAll('[data-plan-collapse-deep]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const root = document.querySelector(`[data-plan-root="${btn.dataset.planCollapseDeep}"]`);
    root?.querySelectorAll('.sky-claim').forEach((c) => {
      c.classList.toggle('is-collapsed', Number(c.dataset.depth) >= 1);
    });
  });
});

/* --- 4. Bidirectional Decisions, Schema Edits, Comments & Respond FSM --- */
const askCards = [...document.querySelectorAll('.sky-ask')];
const floatBar = document.querySelector('[data-float-bar]');
const floatStatus = document.querySelector('[data-float-status]');
const respondBadge = document.querySelector('[data-respond-badge]');

function countSchemaEdits() {
  let n = 0;
  document.querySelectorAll('.sky-schema-edit').forEach((ta) => {
    if (ta.value.trim() !== (ta.dataset.schemaOrig || '').trim()) n++;
  });
  return n;
}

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
    if (chip) chip.textContent = done ? '已选' : '未选择';
  });

  const edits = countSchemaEdits();
  const totalSignals = answered + state.comments.length + edits;
  if (respondBadge) {
    respondBadge.textContent = String(totalSignals);
    respondBadge.style.display = totalSignals > 0 ? 'inline-flex' : 'none';
  }
  if (floatBar) {
    if (totalAsks > 0 || totalSignals > 0) {
      floatBar.style.display = 'flex';
      const remaining = Math.max(0, totalAsks - answered);
      if (floatStatus) {
        if (remaining > 0) floatStatus.textContent = `待拍板 ${remaining} / ${totalAsks} 项`;
        else if (totalAsks > 0) floatStatus.textContent = `已全部拍板（${answered} 项${state.comments.length ? ' · ' + state.comments.length + ' 条批注' : ''}）`;
        else floatStatus.textContent = `已收集 ${totalSignals} 条批注与修改`;
      }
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
    // Expand ancestor claims if collapsed
    let p = next.parentElement;
    while (p) {
      if (p.classList?.contains('sky-claim')) p.classList.remove('is-collapsed');
      p = p.parentElement;
    }
    next.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }
});

// Inline Comment Popover (non-blocking, zero native window.prompt)
document.querySelectorAll('[data-comment-target]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const target = btn.dataset.commentTarget || '页面区块';
    const host = btn.closest('.sky-section, .sky-claim') || btn.parentElement;
    const existing = host.querySelector('.sky-inline-comment-box');
    if (existing) { existing.remove(); return; }
    const box = document.createElement('div');
    box.className = 'sky-inline-comment-box';
    box.style.cssText = 'margin:8px 0;padding:10px;background:var(--surface);border:1px solid var(--line-strong);border-radius:var(--radius-sm);display:flex;gap:8px;align-items:center;';
    box.innerHTML = `<input type="text" class="sky-ask-note" style="margin:0;flex:1;" placeholder="对「${target.replace(/"/g, '')}」写下批注或修改要求…" />
      <button type="button" class="sky-btn sky-btn-primary" data-save-cmt>记录</button>
      <button type="button" class="sky-btn" data-cancel-cmt>取消</button>`;
    host.appendChild(box);
    const input = box.querySelector('input');
    input.focus();
    box.querySelector('[data-cancel-cmt]').addEventListener('click', () => box.remove());
    box.querySelector('[data-save-cmt]').addEventListener('click', () => {
      const text = input.value.trim();
      if (!text) return;
      state.comments.push({ target, text, at: new Date().toISOString() });
      box.remove();
      updateRespondCounters();
      showToast(`已记录批注（共 ${state.comments.length} 条）`);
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
      schemaEdits.push({
        id: ta.dataset.schemaId,
        before: ta.dataset.schemaOrig,
        after: ta.value,
      });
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

  const lines = [`# SkyShow 回传决策 · ${payload.title}`, ''];
  if (decisions.length) {
    lines.push('## 决策拍板');
    for (const d of decisions) {
      const choice = d.selected.length ? d.selected.join(' / ') : '(未选择)';
      lines.push(`- **${d.title}** [${d.id}]: ${choice}${d.note ? ` — 补充：${d.note}` : ''}`);
    }
    lines.push('');
  }
  if (schemaEdits.length) {
    lines.push('## Schema 修改');
    for (const s of schemaEdits) {
      lines.push(`- ${s.id}:\n\`\`\`\n${s.after}\n\`\`\``);
    }
    lines.push('');
  }
  if (state.comments.length) {
    lines.push('## 页面批注');
    for (const c of state.comments) {
      lines.push(`- [${c.target}] ${c.text}`);
    }
    lines.push('');
  }
  const sbKeys = Object.keys(state.sandboxSnapshots);
  if (sbKeys.length) {
    lines.push('## 实验沙盒当前参数快照');
    for (const k of sbKeys) {
      lines.push(`- ${k}: ${JSON.stringify(state.sandboxSnapshots[k])}`);
    }
  }
  return { payload, markdown: lines.join('\n') };
}

const modalMask = document.querySelector('[data-respond-modal]');
const previewEl = document.querySelector('[data-respond-preview]');

document.querySelectorAll('[data-open-respond]').forEach((btn) => {
  btn.addEventListener('click', () => {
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

document.querySelector('[data-copy-respond]')?.addEventListener('click', async () => {
  const { markdown } = buildRespondPayload();
  await copyTextSafe(markdown);
  showToast('已复制结构化回执，粘贴回 AI 对话即可');
});

document.querySelector('[data-download-respond]')?.addEventListener('click', () => {
  const { payload } = buildRespondPayload();
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `${payload.workId || 'skyshow'}.reply.json`;
  a.click();
  URL.revokeObjectURL(a.href);
  showToast('已导出回执 JSON 文件');
});

document.querySelector('[data-send-respond]')?.addEventListener('click', async () => {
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
        modalMask?.classList.remove('is-open');
        showToast('已直连回传至 SkyShow Studio & AI 队列');
        setTimeout(() => { state.respondState = 'IDLE'; }, 300);
        return;
      }
    } catch {
      clearTimeout(timer);
    }
  }

  // Graceful offline fallback
  await copyTextSafe(markdown);
  state.respondState = 'FALLBACK_COPIED';
  modalMask?.classList.remove('is-open');
  showToast('离线模式：已自动复制结构化回执，直接粘贴给 AI 即可');
  setTimeout(() => { state.respondState = 'IDLE'; }, 300);
});

updateRespondCounters();

/* --- 5. Zero-CDN 3D Isometric Cutaway Canvas Engine --- */
function mount3DScene(container, getParams) {
  const canvas = container.querySelector('[data-scene3d-canvas]');
  if (!canvas) return null;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  let az = 0.65;
  let el = 0.48;
  let exploded = false;
  let explodeFactor = 0;
  let dragging = false;
  let lastX = 0;
  let lastY = 0;
  let tick = 0;

  const cutBtn = container.querySelector('[data-3d-cutaway]');
  cutBtn?.addEventListener('click', () => {
    exploded = !exploded;
    cutBtn.textContent = exploded ? '合拢装配' : '剖面展开';
  });
  container.querySelector('[data-3d-reset]')?.addEventListener('click', () => {
    az = 0.65;
    el = 0.48;
    exploded = false;
    if (cutBtn) cutBtn.textContent = '剖面展开';
  });

  canvas.addEventListener('pointerdown', (e) => {
    dragging = true;
    lastX = e.clientX;
    lastY = e.clientY;
    canvas.setPointerCapture?.(e.pointerId);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    az += (e.clientX - lastX) * 0.01;
    el = Math.max(0.15, Math.min(1.15, el + (e.clientY - lastY) * 0.008));
    lastX = e.clientX;
    lastY = e.clientY;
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
    // Back/front face order based on azimuth quadrant
    poly([0, 1, 5, 4], fillLeft);
    poly([1, 2, 6, 5], fillRight);
    poly([2, 3, 7, 6], fillLeft);
    poly([3, 0, 4, 7], fillRight);
    poly([4, 5, 6, 7], fillTop);
  }

  function drawOnce() {
    frame(false);
  }

  function frame(loop = true) {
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
    const muted = style.getPropertyValue('--muted').trim() || '#6B665D';
    const accent = style.getPropertyValue('--accent').trim() || '#1E3BA5';
    const okCol = style.getPropertyValue('--ok').trim() || '#1F6F54';
    const warnCol = style.getPropertyValue('--warn').trim() || '#A66318';
    const dangerCol = style.getPropertyValue('--danger').trim() || '#B53D29';
    const surface = style.getPropertyValue('--surface').trim() || '#EFECE4';
    const surfaceStrong = style.getPropertyValue('--surface-strong').trim() || '#E6E1D6';
    const lineCol = style.getPropertyValue('--line-strong').trim() || 'rgba(0,0,0,0.22)';

    explodeFactor += ((exploded ? 1 : 0) - explodeFactor) * 0.12;
    tick += 0.035;

    const params = getParams ? getParams() : { quality: 20, heat: 93, flow: 28 };
    const cx = w * 0.48;
    const cy = h * 0.62;
    const sc = Math.min(w, h) * 0.25;
    const spread = explodeFactor * 0.55;

    // Subtle ground isometric grid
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

    // Determine liquid/energy tone from live quality/verdict
    const fluidCol = params.tone === 'danger' ? dangerCol : params.tone === 'warn' ? warnCol : okCol;

    // Layer 1 (Bottom): Collector / Output Chamber
    drawBox(cx, cy, sc, 0, -0.82 - spread * 0.4, 0, 1.45, 0.32, 1.15, surface, surfaceStrong, surface, lineCol);
    // Live extraction liquid inside collector
    const fillH = 0.14 + 0.12 * Math.min(1, Math.max(0.15, (params.flowNorm ?? 0.55)));
    drawBox(cx, cy, sc, 0, -0.78 - spread * 0.4, 0, 0.95, fillH, 0.75, fluidCol, fluidCol, fluidCol, lineCol);

    // Layer 2 (Middle): Active Core / Coffee Puck / Processing Core
    drawBox(cx, cy, sc, 0, -0.15, 0, 1.25, 0.36, 1.0, surfaceStrong, surface, surfaceStrong, accent);

    // Layer 3 (Top): Thermal / Pressure Chamber
    const heatTint = (params.heatNorm ?? 0.5) > 0.7 ? dangerCol : accent;
    drawBox(cx, cy, sc, 0, 0.42 + spread * 0.85, 0, 1.35, 0.42, 1.05, surface, surfaceStrong, surface, heatTint);

    // Animated flow particles descending through cutaway layers
    const speed = Math.max(0.35, Math.min(2.2, 1.6 - (params.flowNorm ?? 0.5)));
    ctx.fillStyle = fluidCol;
    for (let i = 0; i < 6; i++) {
      const phase = ((tick * speed + i / 6) % 1);
      const py = (0.42 + spread * 0.85) - phase * (1.1 + spread * 1.15);
      const px = Math.sin(i * 1.9) * 0.16;
      const pz = Math.cos(i * 1.4) * 0.14;
      const p = proj(px, py, pz, cx, cy, sc);
      ctx.beginPath();
      ctx.arc(p[0], p[1], 3.1, 0, Math.PI * 2);
      ctx.fill();
    }

    // Architectural leader labels
    ctx.font = '11px -apple-system, "PingFang SC", sans-serif';
    ctx.fillStyle = muted;
    const labels = [
      { y: 0.65 + spread * 0.85, text: params.topLabel || '热压输入舱' },
      { y: 0.05, text: params.midLabel || '核心阻力层' },
      { y: -0.62 - spread * 0.4, text: params.botLabel || '稳态输出舱' },
    ];
    labels.forEach((lb) => {
      const p0 = proj(0.72, lb.y, 0, cx, cy, sc);
      const lx = Math.min(w - 86, p0[0] + 24);
      ctx.strokeStyle = lineCol;
      ctx.beginPath();
      ctx.moveTo(p0[0], p0[1]);
      ctx.lineTo(lx - 4, p0[1]);
      ctx.stroke();
      ctx.fillStyle = ink;
      ctx.fillText(lb.text, lx, p0[1] + 4);
    });

    if (loop) requestAnimationFrame(() => frame(true));
  }
  drawOnce();
  requestAnimationFrame(() => frame(true));
  return { setExploded: (v) => { exploded = v; } };
}

/* --- 6. Causal Sandbox Reactive Solver --- */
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

  function solve() {
    const env = {};
    for (const c of controls) {
      const inp = wrap.querySelector(`[data-sb-ctrl="${c.id}"]`);
      const val = inp ? Number(inp.value) : Number(c.default ?? c.min ?? 0);
      env[c.id] = val;
      const lbl = wrap.querySelector(`[data-sb-val="${c.id}"]`);
      if (lbl) lbl.textContent = String(val);
    }
    for (const f of formulas) {
      env[f.id] = skyEvalExpr(f.expr, env);
    }

    // Readouts + gauge bars
    for (const r of readouts) {
      const val = env[r.id] ?? 0;
      const numEl = wrap.querySelector(`[data-sb-out="${r.id}"]`);
      if (numEl) numEl.textContent = String(val);
      const card = wrap.querySelector(`[data-sb-readout="${r.id}"]`);
      const bar = wrap.querySelector(`[data-sb-bar="${r.id}"]`);
      let st = 'ok';
      let pct = 50;
      if (r.targetMin !== null && r.targetMax !== null) {
        const span = Math.max(1, r.targetMax - r.targetMin);
        const lo = r.targetMin - span * 1.2;
        const hi = r.targetMax + span * 1.2;
        pct = Math.max(6, Math.min(100, ((val - lo) / (hi - lo)) * 100));
        if (val < r.targetMin) st = 'warn';
        else if (val > r.targetMax) st = 'danger';
        else st = 'ok';
      } else {
        pct = Math.max(8, Math.min(100, Math.abs(val)));
      }
      if (card) card.dataset.state = st;
      if (bar) bar.style.width = `${pct.toFixed(1)}%`;
    }

    // Active Verdict
    let matched = verdicts.find((v) => v.when === 'default') || verdicts[verdicts.length - 1];
    for (const v of verdicts) {
      if (v.when && v.when !== 'default') {
        if (skyEvalExpr(v.when, env)) {
          matched = v;
          break;
        }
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

    // Sync 3D params if bound
    if (cfg.scene3d) {
      const flowVal = env[cfg.scene3d.bindFlow] ?? 28;
      const heatVal = env[cfg.scene3d.bindHeat] ?? 93;
      latestState.flowNorm = Math.max(0.05, Math.min(1, flowVal / 55));
      latestState.heatNorm = Math.max(0.05, Math.min(1, (heatVal - 84) / 16));
      latestState.topLabel = `${cfg.scene3d.topLabel || '热压输入'} · ${heatVal}`;
      latestState.midLabel = cfg.scene3d.midLabel || '核心阻力层';
      latestState.botLabel = `${cfg.scene3d.botLabel || '稳态输出'} · ${flowVal}`;
    }

    state.sandboxSnapshots[cfg.id || 'sandbox'] = env;
  }

  wrap.querySelectorAll('[data-sb-ctrl]').forEach((inp) => inp.addEventListener('input', solve));

  const chapBtns = [...wrap.querySelectorAll('[data-sb-chap]')];
  const chapNote = wrap.querySelector('[data-sb-chap-note]');
  chapBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const idx = Number(btn.dataset.sbChap);
      const ch = chapters[idx];
      if (!ch) return;
      chapBtns.forEach((b, i) => b.classList.toggle('is-active', i === idx));
      if (chapNote) chapNote.textContent = ch.note || '';
      if (ch.set) {
        for (const [k, v] of Object.entries(ch.set)) {
          const inp = wrap.querySelector(`[data-sb-ctrl="${k}"]`);
          if (inp) inp.value = String(v);
        }
      }
      solve();
    });
  });

  solve();
  const s3 = wrap.querySelector('[data-scene3d-wrap]');
  if (s3) mount3DScene(s3, () => latestState);
});

document.querySelectorAll('[data-standalone-3d]').forEach((wrap) => {
  mount3DScene(wrap, () => ({ tone: 'ok', flowNorm: 0.55, heatNorm: 0.45 }));
});
