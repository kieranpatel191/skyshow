/**
 * SkyShow Native MCP App Shell (SEP-1865 + Antigravity aux_pane / global / inline).
 * - Zero nested iframes (100% offline CSP-compliant: mounts stage directly + runs shared SkyShow runtime)
 * - Responsive 3-surface layout:
 *   1) Side Pane (<920px): Zero left sidebar! Ultra-thin 42px single-row bar + work-switcher drawer + 100% canvas width
 *   2) Global Studio (>=920px): Unfolds de-boxed 256px curatorial rail with per-work bespoke accent pips
 *   3) Inline Card (surface === 'inline'): Whisper-thin 34px micro-bar, auto-resizes up to 800px
 * - Native bidirectional chat loop: app.sendMessage(), app.updateModelContext(), toggle-aux-pane fileView!
 * - Eager server-side persistence via app-only tools (zero localStorage reliance)
 */
import {
  App,
  applyDocumentTheme,
  applyHostStyleVariables,
} from '@modelcontextprotocol/ext-apps/app-with-deps';
import { z } from 'zod';

const REGISTER_ACCENT = {
  roastery: '#B5531A',
  atelier: '#1A5C61',
  press: '#B83025',
  editorial: '#1E3BA5',
  swiss: '#002FA7',
  rams: '#C9781D',
  daylight: '#0066CC',
  auto: '#1E3BA5',
};

const SWATCH_DEFS = [
  { id: 'auto', name: '自动按题材', bg: 'linear-gradient(135deg,#F3EDE0 50%,#181B21 50%)', ink: '#1E3BA5', accent: '#B5531A' },
  { id: 'roastery', name: '烘焙工坊', bg: '#EFE5D4', ink: '#3B261C', accent: '#B5531A' },
  { id: 'atelier', name: '产品室', bg: '#E6ECEA', ink: '#1E2A28', accent: '#1A5C61' },
  { id: 'press', name: '典藏专刊', bg: '#F0EDE2', ink: '#141518', accent: '#B83025' },
  { id: 'editorial', name: '东方静奢', bg: '#EFEBE1', ink: '#2B2822', accent: '#1E3BA5' },
  { id: 'swiss', name: '瑞士网格', bg: 'repeating-linear-gradient(90deg,#FFFFFF 0 7px,#ECEEF4 7px 8px)', ink: '#0A0A0C', accent: '#002FA7' },
  { id: 'rams', name: '精密仪器', bg: '#181C22', ink: '#E6E9EF', accent: '#E08A2E' },
  { id: 'daylight', name: '纯净原生', bg: '#F2F4F8', ink: '#1D1D1F', accent: '#0066CC' },
];

const DIRECTIONS = [
  { id: 'monograph-editorial', layout: 'monograph', reg: 'editorial', theme: 'light', short: '社论长卷', desc: '单栏纵深叙事，先给判断再展开' },
  { id: 'broadsheet-swiss', layout: 'broadsheet', reg: 'swiss', theme: 'light', short: '瑞士双栏', desc: '左锁结论目录 × 右屏直出主图' },
  { id: 'cockpit-rams', layout: 'cockpit', reg: 'rams', theme: 'dark', short: '仪表展台', desc: '互动主角顶置首屏 C 位' },
];

const MODE_LABELS = {
  smart: { short: '智能优先', desc: '按内容自动择优，持续贴合习惯' },
  explainer: { short: '结论讲解', desc: '首屏直出结论与图示，一页读懂核心' },
  topology: { short: '拓扑回放', desc: '架构/时序/状态机 + 故障注入推演' },
  plan: { short: '方案决策树', desc: '原型 + 调用链 Diff + 页内拍板回传' },
  sandbox: { short: '因果沙盒', desc: '滑块 + 3D 实体仪 + 曲线双向联动' },
  deck: { short: '演示模式', desc: '16:9 精致横屏幻灯片，随时切回长页' },
};

const appState = {
  connected: false,
  hostCaps: {},
  hostTheme: 'light',
  surface: 'pane', // 'pane' | 'inline'
  tab: 'canvas',   // 'canvas' | 'settings' | 'inbox'
  works: [],
  config: null,
  feedback: [],
  activeWorkId: null,
  activePayload: null,
  stageHandle: null,
  themeOverride: null,
  openMenu: null,
  workspaceRoot: '',
  lastCanvasScrollTop: 0,
  signalSummary: { answered: 0, totalAsks: 0, comments: 0, edits: 0, totalSignals: 0 },
};

const $ = (id) => document.getElementById(id);

function esc(s) {
  return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function shellToast(msg) {
  const el = $('shellToast');
  if (!el) return;
  el.textContent = msg;
  el.classList.add('is-show');
  clearTimeout(el._t);
  el._t = setTimeout(() => el.classList.remove('is-show'), 2600);
}

function syncSegEl(seg, animate = true) {
  if (!seg) return;
  const thumb = seg.querySelector('[data-seg-thumb]');
  const active = seg.querySelector('.is-active, [aria-pressed="true"]');
  if (!thumb || !active) return;
  if (!animate) thumb.style.transition = 'none';
  thumb.style.width = `${active.offsetWidth}px`;
  thumb.style.transform = `translate3d(${active.offsetLeft}px, 0, 0)`;
  if (!animate) {
    thumb.getBoundingClientRect();
    thumb.style.transition = '';
  }
}

function closeMenus() {
  appState.openMenu = null;
  document.querySelectorAll('.shell-pop').forEach((p) => p.classList.remove('is-open'));
  document.querySelectorAll('[data-menu-btn]').forEach((b) => b.setAttribute('aria-expanded', 'false'));
}

function toggleMenu(name, btn) {
  const wasOpen = appState.openMenu === name;
  closeMenus();
  if (!wasOpen) {
    const pop = document.querySelector(`[data-menu-pop="${name}"]`);
    if (pop) {
      pop.classList.add('is-open');
      btn?.setAttribute('aria-expanded', 'true');
      appState.openMenu = name;
    }
  }
}

// Create official MCP Apps SDK client
const app = new App({ name: 'SkyShow', version: '2.0.0' }, {});

function parseToolResult(res) {
  if (!res) return null;
  if (res.structuredContent && typeof res.structuredContent === 'object') return res.structuredContent;
  const txt = res.content?.find((c) => c.type === 'text')?.text;
  if (!txt) return null;
  try { return JSON.parse(txt); } catch { return { rawText: txt }; }
}

async function callAppTool(name, args = {}) {
  if (!appState.connected) return null;
  try {
    const res = await app.callServerTool({ name, arguments: args });
    return parseToolResult(res);
  } catch (err) {
    shellToast(`操作未完成：${err?.message || '服务未就绪'}`);
    return null;
  }
}

function makeHostBridge(workMeta) {
  const canMsg = Boolean(appState.hostCaps?.message);
  const canCtx = Boolean(appState.hostCaps?.updateModelContext);
  return {
    initialDraft: appState.activePayload?.savedDraft || null,
    canMessage: canMsg,
    canUpdateContext: canCtx,
    sendMessage: canMsg
      ? async ({ payload, markdown }) => {
          await callAppTool('skyshow_app_save_state', { ...payload, markdown, submit: true });
          await app.sendMessage({ role: 'user', content: [{ type: 'text', text: markdown }] });
          return true;
        }
      : null,
    updateModelContext: canCtx
      ? async ({ payload, markdown }) => {
          await callAppTool('skyshow_app_save_state', { ...payload, markdown, submit: false });
          await app.updateModelContext({ content: [{ type: 'text', text: markdown }] });
          return true;
        }
      : null,
    openFileRef: async (refStr) => {
      const raw = String(refStr || '').trim();
      const lineMatch = raw.match(/:(\d+)$/);
      const lineNum = lineMatch ? Number(lineMatch[1]) : null;
      const cleanRel = raw.replace(/:\d+$/, '').trim();
      if (!cleanRel) return;
      const baseRoot = workMeta?.workspaceRoot || appState.workspaceRoot || '';
      const isAbs = cleanRel.startsWith('/') || /^[a-zA-Z]:[\\/]/.test(cleanRel);
      const absPath = isAbs
        ? cleanRel
        : (baseRoot ? `${baseRoot.replace(/[\\/]+$/, '')}/${cleanRel.replace(/^[\\/]+/, '')}` : '');
      if (!absPath) {
        try { await navigator.clipboard?.writeText(raw); } catch {}
        shellToast(`已复制源码路径：${raw}`);
        return;
      }
      const norm = absPath.replace(/\\/g, '/');
      const uriPath = /^[a-zA-Z]:\//.test(norm) ? `/${norm}` : norm;
      const uri = `file://${encodeURI(uriPath)}${lineNum ? `#L${lineNum}` : ''}`;
      try {
        const res = await app.request(
          { method: 'com.google.antigravity/toggle-aux-pane', params: { tabType: 'fileView', uri } },
          z.object({ isError: z.boolean().optional() }).passthrough()
        );
        if (res?.isError) {
          try { await navigator.clipboard?.writeText(raw); } catch {}
          shellToast(`已复制路径（工作区未找到）：${raw}`);
        }
      } catch {
        try { await navigator.clipboard?.writeText(raw); } catch {}
        shellToast(`已复制源码位置：${raw}`);
      }
    },
    onDraftChange: (draft) => {
      callAppTool('skyshow_app_save_state', draft);
    },
    onSignalSummary: (summary) => {
      appState.signalSummary = summary;
      syncRespondToolbar();
    },
  };
}

function syncRespondToolbar() {
  const s = appState.signalSummary;
  const bar = $('shellRespondBar');
  const txt = $('shellRespondStatus');
  const sendBtn = $('shellSendBtn');
  const attachBtn = $('shellAttachBtn');
  const copyBtn = $('shellCopyBtn');
  if (!bar) return;

  const canMsg = Boolean(appState.hostCaps?.message);
  const canCtx = Boolean(appState.hostCaps?.updateModelContext);
  if (sendBtn) sendBtn.style.display = canMsg ? 'inline-flex' : 'none';
  if (attachBtn) attachBtn.style.display = canCtx ? 'inline-flex' : 'none';
  if (copyBtn) copyBtn.style.display = canMsg ? 'none' : 'inline-flex';

  const shouldShow = appState.tab === 'canvas' && appState.activePayload && (s.totalSignals > 0 || s.totalAsks > 0);
  bar.classList.toggle('is-visible', Boolean(shouldShow && s.totalSignals > 0));
  if (txt) {
    if (s.totalAsks > 0 && s.answered < s.totalAsks) {
      txt.textContent = `已选 ${s.answered}/${s.totalAsks} 项${s.comments + s.edits > 0 ? ` · ${s.comments + s.edits} 处批注` : ''}`;
    } else if (s.totalSignals > 0) {
      txt.textContent = `已就绪 ${s.totalSignals} 项反馈`;
    }
  }
  const badge = $('shellTopBadge');
  if (badge) {
    badge.textContent = String(s.totalSignals || 0);
    badge.style.display = s.totalSignals > 0 ? 'inline-flex' : 'none';
  }
  const topResp = $('topRespondBtn');
  if (topResp) {
    const showTopResp = appState.tab === 'canvas' && Boolean(appState.activePayload) && (s.totalAsks > 0 || s.totalSignals > 0);
    topResp.style.display = showTopResp ? 'inline-flex' : 'none';
  }
}

function renderRailAndSwitcher() {
  const railList = $('railWorkList');
  const switcherList = $('switcherWorkList');
  const buildListHtml = () => {
    if (!appState.works.length) {
      return '<div class="shell-empty-mini">还没有作品，让 AI 讲解架构或方案会自动出现在这里。</div>';
    }
    return appState.works
      .map((w) => {
        const active = appState.tab === 'canvas' && appState.activeWorkId === w.id;
        const accent = REGISTER_ACCENT[w.register] || REGISTER_ACCENT.editorial;
        const mLbl = MODE_LABELS[w.mode]?.short || w.mode || '作品';
        const rLbl = SWATCH_DEFS.find((s) => s.id === w.register)?.name || w.register || '';
        return `<button type="button" class="shell-work-item${active ? ' is-active' : ''}" data-open-work="${esc(w.id)}" style="--work-accent:${accent};">
          <div class="shell-work-title">${esc(w.title)}</div>
          <div class="shell-work-meta"><span>${esc(mLbl)}</span><span class="shell-work-reg"><i class="shell-pip"></i>${esc(rLbl)}</span></div>
        </button>`;
      })
      .join('');
  };
  const html = buildListHtml();
  if (railList) railList.innerHTML = html;
  if (switcherList) switcherList.innerHTML = html;

  document.querySelectorAll('[data-open-work]').forEach((btn) => {
    btn.onclick = () => {
      closeMenus();
      appState.tab = 'canvas';
      syncNavTabs();
      loadAndMountWork(btn.dataset.openWork);
    };
  });

  const trigBadge = $('railTriggerBadge');
  if (trigBadge && appState.config) {
    trigBadge.textContent = appState.config.triggerPolicy === 'explicit' ? '唤醒词触发' : '主动直出';
  }
}

function syncNavTabs() {
  document.querySelectorAll('[data-shell-tab]').forEach((b) => {
    b.classList.toggle('is-active', b.dataset.shellTab === appState.tab);
  });
  syncSegEl($('railSeg'), true);
  const inPanel = appState.tab !== 'canvas';
  document.documentElement.dataset.shellTab = appState.tab;
  const backBtn = $('topBackCanvasBtn');
  const swBtn = $('topSwitcherBtn');
  if (backBtn) backBtn.style.display = inPanel ? 'inline-flex' : 'none';
  if (swBtn) swBtn.style.display = inPanel ? 'none' : 'inline-flex';
  const canvasTools = $('shellCanvasTools');
  if (canvasTools) canvasTools.style.display = inPanel ? 'none' : 'flex';
}

function syncAppearanceMenu() {
  const reg = document.documentElement.dataset.register || 'editorial';
  const theme = document.documentElement.dataset.theme || 'light';
  const grid = $('shellSwatchGrid');
  if (grid) {
    grid.innerHTML = SWATCH_DEFS.filter((s) => s.id !== 'auto')
      .map(
        (s) => `<button type="button" class="shell-swatch${reg === s.id ? ' is-selected' : ''}" data-live-reg="${s.id}">
          <span class="shell-swatch-dot" style="background:${s.bg};--chip-ink:${s.ink};--chip-accent:${s.accent};"></span>
          <span>${s.name}</span>
        </button>`
      )
      .join('');
    grid.querySelectorAll('[data-live-reg]').forEach((btn) => {
      btn.onclick = () => {
        document.documentElement.dataset.register = btn.dataset.liveReg;
        syncAppearanceMenu();
        updateHeaderPip();
      };
    });
  }
  const themeBtn = $('shellThemeToggleBtn');
  if (themeBtn) {
    themeBtn.textContent = theme === 'dark' ? '深色仪器 · 切浅色' : '浅色纸面 · 切深色';
    themeBtn.onclick = () => {
      const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
      appState.themeOverride = next;
      document.documentElement.dataset.theme = next;
      syncAppearanceMenu();
    };
  }
}

function updateHeaderPip() {
  const pip = $('topAccentPip');
  const reg = document.documentElement.dataset.register || 'editorial';
  if (pip) pip.style.background = appState.tab === 'canvas' ? (REGISTER_ACCENT[reg] || '#1E3BA5') : 'var(--accent)';
}

function mountStagePayload(payload) {
  appState.activePayload = payload;
  appState.activeWorkId = payload.meta?.workId || appState.activeWorkId;
  appState.tab = 'canvas';
  syncNavTabs();

  const meta = payload.meta || {};
  const mountEl = $('skyStageMount');
  const viewWrap = $('canvasViewWrap');
  const panelWrap = $('shellPanelWrap');
  if (panelWrap) panelWrap.style.display = 'none';
  if (viewWrap) viewWrap.style.display = 'block';

  document.documentElement.dataset.register = meta.register || 'editorial';
  document.documentElement.dataset.layout = meta.layout || 'monograph';
  const resolvedTheme = appState.themeOverride || (meta.theme === 'dark' || meta.theme === 'light' ? meta.theme : appState.hostTheme);
  document.documentElement.dataset.theme = resolvedTheme;
  document.body.dataset.view = meta.initialView === 'deck' ? 'deck' : 'read';

  const titleEl = $('topWorkTitle');
  if (titleEl) titleEl.textContent = meta.title || 'SkyShow';
  updateHeaderPip();
  syncAppearanceMenu();

  // Sync layout pills inside Layout popover
  document.querySelectorAll('[data-live-layout]').forEach((btn) => {
    btn.classList.toggle('is-active', btn.dataset.liveLayout === (meta.layout || 'monograph'));
  });
  const viewModeBtn = $('shellDeckToggleBtn');
  if (viewModeBtn) {
    viewModeBtn.textContent = document.body.dataset.view === 'deck' ? '切回长页阅读' : '进入 16:9 幻灯片';
  }

  if (mountEl) {
    mountEl.dataset.hasBento = meta.hasBento ? 'true' : 'false';
    mountEl.innerHTML = payload.mainHtml || '';
  }

  // Update deck counter
  const deckCtr = document.querySelector('[data-deck-counter]');
  if (deckCtr) deckCtr.textContent = `1 / ${(meta.blockCount || 0) + 1}`;

  // Boot shared SkyShow interactive runtime cleanly (auto-cleans previous 3D rAF loops & listeners!)
  if (typeof window.__SKYSHOW_BOOT__ === 'function') {
    appState.stageHandle = window.__SKYSHOW_BOOT__(meta, makeHostBridge(meta));
  }
  renderRailAndSwitcher();
  syncRespondToolbar();
  const scrollWrap = $('shellMainScroll');
  if (scrollWrap) scrollWrap.scrollTop = 0;
}

async function loadAndMountWork(workId, styleOverride = null) {
  const titleEl = $('topWorkTitle');
  if (titleEl && !appState.activePayload) titleEl.textContent = '正在加载画布…';
  const data = await callAppTool('skyshow_app_load_work', {
    workId: workId || '',
    ...(styleOverride || {}),
  });
  if (data?.ok && data.mainHtml) {
    if (data.config) appState.config = data.config;
    if (Array.isArray(data.works)) appState.works = data.works;
    mountStagePayload(data);
  } else {
    renderEmptyWelcome();
  }
}

function renderEmptyWelcome() {
  const viewWrap = $('canvasViewWrap');
  const panelWrap = $('shellPanelWrap');
  if (viewWrap) viewWrap.style.display = 'none';
  if (panelWrap) {
    panelWrap.style.display = 'block';
    panelWrap.innerHTML = `<div class="shell-panel">
      <div class="shell-panel-kicker">SKYSHOW · 交互可视化工作台</div>
      <h2>把复杂架构、方案决策与因果推演，直接呈现在侧边栏</h2>
      <p class="shell-panel-desc">在对话里向 AI 提问系统架构、方案设计或原理讲解，SkyShow 会按你的偏好安静直出可交互画布；在页面里拍板与批注后可一键发回对话。</p>
      <div class="shell-welcome-actions">
        <button type="button" class="sky-btn sky-btn-primary" id="welcomeOpenSettings">调整触发策略与视觉气质</button>
      </div>
    </div>`;
    $('welcomeOpenSettings')?.addEventListener('click', () => openSettingsTab());
  }
  updateHeaderPip();
  syncRespondToolbar();
}

function openSettingsTab() {
  closeMenus();
  const scrollWrap = $('shellMainScroll');
  if (appState.tab === 'canvas' && scrollWrap) appState.lastCanvasScrollTop = scrollWrap.scrollTop;
  appState.tab = 'settings';
  syncNavTabs();
  updateHeaderPip();
  const viewWrap = $('canvasViewWrap');
  const panelWrap = $('shellPanelWrap');
  if (viewWrap) viewWrap.style.display = 'none';
  if (!panelWrap) return;
  panelWrap.style.display = 'block';
  if (scrollWrap) scrollWrap.scrollTop = 0;

  const cfg = appState.config || {
    preferredMode: 'smart',
    defaultRegister: 'auto',
    defaultTheme: 'light',
    triggerPolicy: 'proactive',
    tasteNotes: [],
  };
  const notes = cfg.tasteNotes || [];

  const modeHtml = Object.entries(MODE_LABELS)
    .map(
      ([id, m]) => `<button type="button" class="shell-choice-card${cfg.preferredMode === id ? ' is-selected' : ''}" data-set-mode="${id}">
        <div class="shell-choice-title">${esc(m.short)}${id === 'smart' ? '<span class="shell-chip">推荐</span>' : ''}</div>
        <div class="shell-choice-desc">${esc(m.desc)}</div>
      </button>`
    )
    .join('');

  const swatchHtml = SWATCH_DEFS.map(
    (s) => `<button type="button" class="shell-swatch${cfg.defaultRegister === s.id ? ' is-selected' : ''}" data-set-reg="${s.id}">
      <span class="shell-swatch-dot" style="background:${s.bg};--chip-ink:${s.ink};--chip-accent:${s.accent};"></span>
      <span>${s.name}</span>
    </button>`
  ).join('');

  const notesHtml = notes.length
    ? notes
        .map(
          (n) => `<div class="shell-taste-row">
            <span>${esc(n.text)}</span>
            <button type="button" class="sky-btn sky-btn-ghost" data-del-taste="${esc(n.id)}" style="padding:2px 6px;font-size:11px;">移除</button>
          </div>`
        )
        .join('')
    : '<div class="shell-empty-mini">还没有品味笔记，例如「方案类保持宣纸浅色」「数字突出对齐」。</div>';

  panelWrap.innerHTML = `<div class="shell-panel">
    <div class="shell-panel-head">
      <h2>工作台偏好</h2>
      <span class="shell-save-ok" id="shellSaveOk">✓ 已自动同步</span>
    </div>
    <p class="shell-panel-desc">修改即时落盘，并与 Antigravity 插件路由规则自动保持一致。</p>

    <div class="shell-group">
      <h3>AI 触发时机</h3>
      <p class="shell-group-note">切换后立刻同步插件路由规则，下一轮对话生效。</p>
      <div class="sky-seg shell-full-seg" id="shellTrigSeg">
        <span class="sky-seg-thumb" data-seg-thumb aria-hidden="true"></span>
        <button type="button" class="shell-seg-btn${cfg.triggerPolicy !== 'explicit' ? ' is-active' : ''}" data-set-trig="proactive">安静主动直出（推荐）</button>
        <button type="button" class="shell-seg-btn${cfg.triggerPolicy === 'explicit' ? ' is-active' : ''}" data-set-trig="explicit">仅唤醒词触发</button>
      </div>
    </div>

    <div class="shell-group">
      <h3>默认视觉气质</h3>
      <div class="shell-swatch-grid-8">${swatchHtml}</div>
      <div class="shell-inline-row" style="margin-top:12px;">
        <span>明暗外观</span>
        <div class="sky-seg" id="shellThemeSeg">
          <span class="sky-seg-thumb" data-seg-thumb aria-hidden="true"></span>
          <button type="button" class="shell-seg-btn${cfg.defaultTheme === 'light' ? ' is-active' : ''}" data-set-theme="light">浅色纸面</button>
          <button type="button" class="shell-seg-btn${cfg.defaultTheme === 'dark' ? ' is-active' : ''}" data-set-theme="dark">深色仪器</button>
          <button type="button" class="shell-seg-btn${cfg.defaultTheme === 'system' ? ' is-active' : ''}" data-set-theme="system">跟随宿主</button>
        </div>
      </div>
    </div>

    <div class="shell-group">
      <h3>首选呈现形态</h3>
      <div class="shell-choice-grid">${modeHtml}</div>
    </div>

    <div class="shell-group">
      <h3>我的品味笔记（AI 动笔前参考）</h3>
      <div class="shell-taste-input-row">
        <input type="text" class="shell-input" id="shellTasteInput" placeholder="例如：复杂架构默认瑞士双栏，结论先讲人话…" />
        <button type="button" class="sky-btn" id="shellAddTasteBtn">记下来</button>
      </div>
      <div class="shell-taste-list">${notesHtml}</div>
    </div>
  </div>`;

  requestAnimationFrame(() => {
    syncSegEl($('shellTrigSeg'), false);
    syncSegEl($('shellThemeSeg'), false);
  });

  const savePatch = async (patch, customToast = null) => {
    const res = await callAppTool('skyshow_app_save_config', patch);
    if (res?.config) {
      appState.config = res.config;
      renderRailAndSwitcher();
      const okEl = $('shellSaveOk');
      if (okEl) {
        okEl.classList.add('is-show');
        clearTimeout(okEl._t);
        okEl._t = setTimeout(() => okEl.classList.remove('is-show'), 1600);
      }
      if (customToast) shellToast(customToast);
    }
  };

  panelWrap.querySelectorAll('[data-set-trig]').forEach((btn) => {
    btn.onclick = () => {
      panelWrap.querySelectorAll('[data-set-trig]').forEach((b) => b.classList.toggle('is-active', b === btn));
      syncSegEl($('shellTrigSeg'), true);
      const p = btn.dataset.setTrig;
      savePatch(
        { triggerPolicy: p },
        p === 'explicit' ? '已改为「仅唤醒词触发」· 下轮对话生效' : '已改为「安静主动直出」· 下轮对话生效'
      );
    };
  });

  panelWrap.querySelectorAll('[data-set-reg]').forEach((btn) => {
    btn.onclick = () => {
      panelWrap.querySelectorAll('[data-set-reg]').forEach((b) => b.classList.toggle('is-selected', b === btn));
      savePatch({ defaultRegister: btn.dataset.setReg });
    };
  });

  panelWrap.querySelectorAll('[data-set-theme]').forEach((btn) => {
    btn.onclick = () => {
      panelWrap.querySelectorAll('[data-set-theme]').forEach((b) => b.classList.toggle('is-active', b === btn));
      syncSegEl($('shellThemeSeg'), true);
      savePatch({ defaultTheme: btn.dataset.setTheme });
    };
  });

  panelWrap.querySelectorAll('[data-set-mode]').forEach((btn) => {
    btn.onclick = () => {
      panelWrap.querySelectorAll('[data-set-mode]').forEach((b) => b.classList.toggle('is-selected', b === btn));
      savePatch({ preferredMode: btn.dataset.setMode });
    };
  });

  const doAddTaste = async () => {
    const inp = $('shellTasteInput');
    const text = inp?.value.trim();
    if (!text) return;
    const res = await callAppTool('skyshow_app_save_config', { addTasteNote: text });
    if (res?.config) {
      appState.config = res.config;
      openSettingsTab();
      shellToast('已记入你的品味档案');
    }
  };
  $('shellAddTasteBtn')?.addEventListener('click', doAddTaste);
  $('shellTasteInput')?.addEventListener('keydown', (e) => { if (e.key === 'Enter') doAddTaste(); });

  panelWrap.querySelectorAll('[data-del-taste]').forEach((btn) => {
    btn.onclick = async () => {
      const res = await callAppTool('skyshow_app_save_config', { removeTasteNoteId: btn.dataset.delTaste });
      if (res?.config) {
        appState.config = res.config;
        openSettingsTab();
      }
    };
  });

  syncRespondToolbar();
}

function openInboxTab() {
  closeMenus();
  const scrollWrap = $('shellMainScroll');
  if (appState.tab === 'canvas' && scrollWrap) appState.lastCanvasScrollTop = scrollWrap.scrollTop;
  appState.tab = 'inbox';
  syncNavTabs();
  updateHeaderPip();
  const viewWrap = $('canvasViewWrap');
  const panelWrap = $('shellPanelWrap');
  if (viewWrap) viewWrap.style.display = 'none';
  if (!panelWrap) return;
  panelWrap.style.display = 'block';
  if (scrollWrap) scrollWrap.scrollTop = 0;

  const items = (appState.feedback || []).length
    ? appState.feedback
        .map(
          (f) => `<div class="shell-fb-card">
            <div class="shell-fb-head"><strong>${esc(f.title || f.workId)}</strong><span>${esc((f.receivedAt || '').slice(0, 19).replace('T', ' '))}</span></div>
            <pre>${esc(f.markdown || JSON.stringify(f, null, 2))}</pre>
          </div>`
        )
        .join('')
    : '<p class="shell-panel-desc">目前还没有回传记录。在任意页面勾选方案或写批注后点击「发给 AI」，记录会自动保存在这里。</p>';

  panelWrap.innerHTML = `<div class="shell-panel"><h2>回传记录</h2>${items}</div>`;
  syncRespondToolbar();
}

function bindShellControls() {
  // Popover toggles
  document.querySelectorAll('[data-menu-btn]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      toggleMenu(btn.dataset.menuBtn, btn);
    });
  });
  document.addEventListener('click', (e) => {
    if (appState.openMenu && !e.target.closest('.shell-pop') && !e.target.closest('[data-menu-btn]')) {
      closeMenus();
    }
  });

  // Rail tabs — preserve mounted live DOM & unsaved edits on returning to canvas!
  function returnToCanvas() {
    appState.tab = 'canvas';
    syncNavTabs();
    const viewWrap = $('canvasViewWrap');
    const panelWrap = $('shellPanelWrap');
    const scrollWrap = $('shellMainScroll');
    if (appState.activePayload) {
      if (panelWrap) panelWrap.style.display = 'none';
      if (viewWrap) viewWrap.style.display = 'block';
      updateHeaderPip();
      syncRespondToolbar();
      if (scrollWrap) scrollWrap.scrollTop = appState.lastCanvasScrollTop || 0;
    } else {
      loadAndMountWork(appState.activeWorkId || '');
    }
  }

  document.querySelectorAll('[data-shell-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const t = btn.dataset.shellTab;
      if (t === 'settings') openSettingsTab();
      else if (t === 'inbox') openInboxTab();
      else returnToCanvas();
    });
  });

  // Back-to-canvas button (visible in Settings / Inbox) — restores exact canvas scroll position!
  $('topBackCanvasBtn')?.addEventListener('click', returnToCanvas);

  // Settings / Inbox entries inside More popover (for narrow side pane where rail is hidden!)
  $('menuOpenSettingsBtn')?.addEventListener('click', () => openSettingsTab());
  $('menuOpenInboxBtn')?.addEventListener('click', () => openInboxTab());

  // Layout 1/2/3 switcher inside Layout popover
  document.querySelectorAll('[data-live-layout]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      closeMenus();
      if (!appState.activeWorkId) return;
      const layout = btn.dataset.liveLayout;
      const dir = DIRECTIONS.find((d) => d.layout === layout);
      await loadAndMountWork(appState.activeWorkId, {
        layout,
        register: dir?.reg,
        theme: dir?.theme,
        persist: true,
      });
      shellToast(`已切换骨架：${dir?.short || layout}`);
    });
  });

  // Deck view toggle
  $('shellDeckToggleBtn')?.addEventListener('click', () => {
    closeMenus();
    const next = document.body.dataset.view === 'deck' ? 'read' : 'deck';
    appState.stageHandle?.setView?.(next);
    $('shellDeckToggleBtn').textContent = next === 'deck' ? '切回长页阅读' : '进入 16:9 幻灯片';
  });

  // Export menu actions — reveal exact output path & copy path cleanly to clipboard!
  document.querySelectorAll('[data-shell-export]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      closeMenus();
      if (!appState.activeWorkId) return;
      const fmt = btn.dataset.shellExport;
      shellToast('正在导出文件…');
      const res = await callAppTool('skyshow_app_export', { workId: appState.activeWorkId, format: fmt });
      if (res?.ok) {
        const savedPath = res.outputPath || res.filename || '';
        try { await navigator.clipboard?.writeText(savedPath); } catch {}
        shellToast(`已保存到 ${savedPath}（路径已复制）`);
      } else {
        shellToast(res?.error || '导出未完成');
      }
    });
  });

  // Native Respond bottom bar actions
  $('shellSendBtn')?.addEventListener('click', () => {
    document.querySelector('[data-send-respond]')?.click();
  });
  $('shellAttachBtn')?.addEventListener('click', () => {
    document.querySelector('[data-attach-respond]')?.click();
  });
  $('shellCopyBtn')?.addEventListener('click', () => {
    document.querySelector('[data-copy-respond]')?.click();
  });
  $('shellPreviewRespondBtn')?.addEventListener('click', () => {
    appState.stageHandle?.openRespondModal?.();
  });
  $('topRespondBtn')?.addEventListener('click', () => {
    appState.stageHandle?.openRespondModal?.();
  });
}

// Register ALL MCP App handlers BEFORE app.connect() so zero notifications are missed!
app.ontoolinput = () => {
  const titleEl = $('topWorkTitle');
  if (titleEl && !appState.activePayload) titleEl.textContent = '正在编排可视化…';
};

app.ontoolresult = async (result) => {
  const sc = parseToolResult(result);
  if (!sc) return;
  if (sc.surface === 'inline') {
    appState.surface = 'inline';
    document.documentElement.dataset.surface = 'inline';
  }
  if (sc.workspaceRoot) appState.workspaceRoot = sc.workspaceRoot;

  if (sc.view === 'settings') {
    await refreshLibrary();
    openSettingsTab();
    return;
  }
  if (sc.workId) {
    await loadAndMountWork(sc.workId);
    return;
  }
  await refreshLibrary();
  if (appState.works.length) {
    await loadAndMountWork(appState.works[0].id);
  } else {
    renderEmptyWelcome();
  }
};

app.onhostcontextchanged = (ctx) => {
  if (!ctx) return;
  if (ctx.theme) {
    appState.hostTheme = ctx.theme;
    applyDocumentTheme(ctx.theme);
    if (!appState.themeOverride && (!appState.config || appState.config.defaultTheme === 'system')) {
      document.documentElement.dataset.theme = ctx.theme;
      syncAppearanceMenu();
    }
  }
  if (ctx.styles?.variables) applyHostStyleVariables(ctx.styles.variables);
};

async function refreshLibrary() {
  const data = await callAppTool('skyshow_app_list_works', {});
  if (data) {
    appState.works = data.works || [];
    appState.config = data.config || appState.config;
    appState.feedback = data.feedback || [];
    renderRailAndSwitcher();
  }
}

// Local Chrome E2E / Visual QA direct mount helper when opened outside an MCP host
window.__SKYSHOW_TEST_MOUNT__ = (mockPayload) => {
  appState.hostCaps = mockPayload.hostCaps || { message: true, updateModelContext: true };
  appState.works = mockPayload.works || [];
  appState.config = mockPayload.config || { triggerPolicy: 'proactive', defaultRegister: 'auto', defaultTheme: 'light', preferredMode: 'smart', tasteNotes: [] };
  appState.feedback = mockPayload.feedback || [];
  if (mockPayload.surface) {
    appState.surface = mockPayload.surface;
    document.documentElement.dataset.surface = mockPayload.surface;
  }
  renderRailAndSwitcher();
  if (mockPayload.tab === 'settings') {
    openSettingsTab();
  } else if (mockPayload.mainHtml) {
    mountStagePayload(mockPayload);
  } else {
    renderEmptyWelcome();
  }
};

async function init() {
  bindShellControls();
  requestAnimationFrame(() => syncSegEl($('railSeg'), false));
  window.addEventListener('resize', () => syncSegEl($('railSeg'), false), { passive: true });

  // Skip MCP postMessage handshake when opened directly in standalone browser for testing
  if (window.parent === window) {
    return;
  }

  try {
    await app.connect();
    appState.connected = true;
    appState.hostCaps = app.getHostCapabilities() || {};
    const ctx = app.getHostContext();
    if (ctx?.theme) {
      appState.hostTheme = ctx.theme;
      applyDocumentTheme(ctx.theme);
    }
    if (ctx?.styles?.variables) applyHostStyleVariables(ctx.styles.variables);
    syncRespondToolbar();

    // If opened directly from "+" menu or global sidebar (before/without a specific work tool result), load library
    setTimeout(async () => {
      if (!appState.activePayload && appState.tab === 'canvas') {
        await refreshLibrary();
        if (appState.works.length) {
          await loadAndMountWork(appState.works[0].id);
        } else {
          renderEmptyWelcome();
        }
      }
    }, 180);
  } catch (err) {
    shellToast(`连接宿主未完成：${err?.message || ''}`);
  }
}

init();
