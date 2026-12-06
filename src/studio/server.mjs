/**
 * SkyShow Local Studio Workbench Server (127.0.0.1, zero external deps).
 * Provides:
 * - Museum-grade Works Library + Live Interactive Preview
 * - Full Workflow Mode & Aesthetic Preference Settings UI (-> ~/.skyshow/config.json)
 * - Live Respond Webhook (/api/respond) feeding MCP & Studio Feedback Inbox
 * - Live Manuscript Compiler (/api/compile)
 * - Sanitized Diagnostics Bundle (/api/diagnostics)
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import {
  loadConfig,
  saveConfig,
  recordModeUsage,
  listWorks,
  registerWork,
  listFeedback,
  appendFeedback,
  ensureHomeDir,
  MODE_META,
  REGISTER_META,
  CONCRETE_MODES,
} from '../core/config.mjs';
import { compileManuscript } from '../core/compiler.mjs';
import { findChromeBinary } from '../adapters/browser-audit.mjs';

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (c) => {
      size += c.length;
      if (size > 5 * 1024 * 1024) {
        reject(new Error('Payload too large'));
        req.destroy();
        return;
      }
      chunks.push(c);
    });
    req.on('end', () => {
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}'));
      } catch (e) {
        reject(e);
      }
    });
    req.on('error', reject);
  });
}

function sendJson(res, status, data) {
  const body = JSON.stringify(data, null, 2);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
  });
  res.end(body);
}

function renderStudioHtml(port) {
  const modeMetaJson = JSON.stringify(MODE_META).replace(/</g, '\\u003c');
  const regMetaJson = JSON.stringify(REGISTER_META).replace(/</g, '\\u003c');
  const concreteJson = JSON.stringify(CONCRETE_MODES);

  return `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>SkyShow Studio — 交互作品与偏好工作台</title>
<style>
:root {
  --bg: #F7F5F0; --surface: #EFECE4; --canvas: #FBF9F5;
  --ink: #171614; --ink-soft: #3E3B36; --muted: #6B665D;
  --line: rgba(23,22,20,0.11); --line-strong: rgba(23,22,20,0.22);
  --accent: #1E3BA5; --accent-soft: rgba(30,59,165,0.09); --accent-ink: #FFFFFF;
  --ok: #1F6F54; --warn: #A66318; --danger: #B53D29;
  --font-display: "Noto Serif SC", "Songti SC", Georgia, serif;
  --font-sans: -apple-system, BlinkMacSystemFont, "PingFang SC", "Inter", sans-serif;
  --font-mono: "SFMono-Regular", ui-monospace, Menlo, monospace;
}
:root[data-theme="dark"] {
  --bg: #0E1013; --surface: #15181D; --canvas: #121519;
  --ink: #ECEEF1; --ink-soft: #BFC4CC; --muted: #88909B;
  --line: rgba(236,238,241,0.10); --line-strong: rgba(236,238,241,0.22);
  --accent: #7EA3FF; --accent-soft: rgba(126,163,255,0.14); --accent-ink: #0E1220;
  --ok: #38B87C; --warn: #E08A2E; --danger: #E65C4F;
}
*, *::before, *::after { box-sizing: border-box; }
body { margin: 0; background: var(--bg); color: var(--ink); font-family: var(--font-sans); font-size: 14px; font-variant-numeric: tabular-nums; }
.app { display: grid; grid-template-columns: 272px 1fr; min-height: 100vh; }
.rail { background: var(--surface); border-right: 1px solid var(--line); display: flex; flex-direction: column; height: 100vh; position: sticky; top: 0; }
.rail-head { padding: 16px 18px; border-bottom: 1px solid var(--line); display: flex; align-items: center; justify-content: space-between; }
.brand { display: flex; align-items: center; gap: 8px; font-weight: 600; font-size: 15px; letter-spacing: -0.01em; }
.brand-dot { width: 9px; height: 9px; border-radius: 2px; background: var(--accent); }
.nav-tabs { display: grid; grid-template-columns: repeat(3, 1fr); gap: 3px; padding: 10px 12px; border-bottom: 1px solid var(--line); }
.nav-tab { appearance: none; border: 0; background: transparent; color: var(--muted); font-family: inherit; font-size: 12.5px; font-weight: 500; padding: 7px 6px; border-radius: 4px; cursor: pointer; }
.nav-tab.is-active { background: var(--canvas); color: var(--ink); box-shadow: 0 1px 2px rgba(0,0,0,0.06); }
.rail-list { flex: 1; overflow-y: auto; padding: 10px; display: flex; flex-direction: column; gap: 4px; }
.work-item { appearance: none; border: 1px solid transparent; background: transparent; text-align: left; width: 100%; padding: 10px 11px; border-radius: 5px; cursor: pointer; color: var(--ink); font-family: inherit; }
.work-item:hover { background: var(--canvas); border-color: var(--line); }
.work-item.is-active { background: var(--canvas); border-color: var(--accent); }
.work-title { font-size: 13.5px; font-weight: 500; line-height: 1.35; }
.work-meta { margin-top: 4px; font-size: 11.5px; color: var(--muted); display: flex; justify-content: space-between; gap: 6px; }
.rail-foot { padding: 12px 14px; border-top: 1px solid var(--line); font-size: 12px; color: var(--muted); display: flex; justify-content: space-between; align-items: center; }

.stage { display: flex; flex-direction: column; min-width: 0; height: 100vh; }
.stage-bar { height: 52px; padding: 0 20px; border-bottom: 1px solid var(--line); background: var(--bg); display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-shrink: 0; }
.stage-title { font-family: var(--font-display); font-size: 17px; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.stage-body { flex: 1; overflow: auto; position: relative; }
.preview-frame { width: 100%; height: 100%; border: 0; display: block; background: var(--bg); }

.panel { max-width: 820px; margin: 0 auto; padding: 32px 28px 80px; }
.panel h2 { margin: 0 0 6px; font-family: var(--font-display); font-size: 24px; font-weight: 600; }
.panel-desc { margin: 0 0 24px; color: var(--muted); font-size: 14px; }
.set-group { padding: 20px 0; border-top: 1px solid var(--line); }
.set-group h3 { margin: 0 0 6px; font-size: 15px; font-weight: 600; }
.set-help { margin: 0 0 14px; font-size: 13px; color: var(--muted); }
.mode-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: 10px; }
.mode-card { border: 1px solid var(--line); background: var(--canvas); border-radius: 6px; padding: 13px 14px; cursor: pointer; text-align: left; font-family: inherit; color: var(--ink); transition: border-color 140ms ease, background-color 140ms ease; }
.mode-card:hover { border-color: var(--line-strong); }
.mode-card.is-selected { border-color: var(--accent); background: var(--accent-soft); }
.mode-card-name { font-weight: 600; font-size: 13.5px; display: flex; justify-content: space-between; align-items: center; gap: 6px; }
.mode-card-desc { margin-top: 5px; font-size: 12px; color: var(--muted); line-height: 1.5; }
.cap-list { display: grid; grid-template-columns: repeat(auto-fill, minmax(210px, 1fr)); gap: 8px; }
.cap-item { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 10px 12px; background: var(--canvas); border: 1px solid var(--line); border-radius: 5px; font-size: 13px; }
.cap-item input { accent-color: var(--accent); width: 16px; height: 16px; }
.form-row { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 14px; }
.field label { display: block; font-size: 12.5px; font-weight: 500; color: var(--ink-soft); margin-bottom: 6px; }
.field select, .field textarea { width: 100%; border: 1px solid var(--line-strong); background: var(--canvas); color: var(--ink); font-family: inherit; font-size: 13.5px; padding: 8px 10px; border-radius: 5px; }
.field textarea { font-family: var(--font-mono); font-size: 12.5px; min-height: 220px; line-height: 1.55; }
.btn { appearance: none; border: 1px solid var(--line-strong); background: var(--canvas); color: var(--ink); font-family: inherit; font-size: 12.5px; font-weight: 500; padding: 6px 12px; border-radius: 5px; cursor: pointer; white-space: nowrap; }
.btn:hover { border-color: var(--ink); }
.btn-primary { background: var(--accent); border-color: var(--accent); color: var(--accent-ink); }
.btn-primary:hover { opacity: 0.92; border-color: var(--accent); }
.pill { display: inline-block; font-size: 11px; padding: 2px 7px; border-radius: 3px; background: var(--surface); color: var(--muted); }
.pill-accent { background: var(--accent-soft); color: var(--accent); font-weight: 600; }
.fb-card { padding: 14px 16px; border: 1px solid var(--line); border-left: 3px solid var(--accent); border-radius: 0 5px 5px 0; background: var(--canvas); margin-bottom: 12px; }
.fb-card pre { margin: 8px 0 0; font-family: var(--font-mono); font-size: 12px; white-space: pre-wrap; color: var(--ink-soft); background: var(--surface); padding: 10px; border-radius: 4px; }
.toast { position: fixed; top: 16px; right: 20px; z-index: 90; padding: 9px 14px; border-radius: 5px; background: var(--ink); color: var(--bg); font-size: 13px; opacity: 0; pointer-events: none; transition: opacity 180ms ease; }
.toast.is-show { opacity: 1; }
@media (max-width: 820px) {
  .app { grid-template-columns: 1fr; }
  .rail { height: auto; position: static; }
  .stage { height: 78vh; }
}
</style>
</head>
<body>
<div class="app">
  <aside class="rail">
    <div class="rail-head">
      <div class="brand"><span class="brand-dot"></span>SkyShow Studio</div>
      <button type="button" class="btn" id="studioThemeBtn" style="padding:4px 8px;font-size:11.5px;">深色</button>
    </div>
    <div class="nav-tabs">
      <button type="button" class="nav-tab is-active" data-tab="works">作品库</button>
      <button type="button" class="nav-tab" data-tab="settings">偏好设置</button>
      <button type="button" class="nav-tab" data-tab="inbox">AI 回传 <span id="inboxCount"></span></button>
    </div>
    <div class="rail-list" id="workList"></div>
    <div class="rail-foot">
      <span id="prefSummary">工作方式：智能优先</span>
      <button type="button" class="btn" id="newComposeBtn" style="padding:4px 9px;font-size:11.5px;">+ 新建源稿</button>
    </div>
  </aside>

  <main class="stage">
    <header class="stage-bar">
      <div class="stage-title" id="stageTitle">SkyShow 交互预览</div>
      <div style="display:flex;gap:8px;align-items:center;" id="stageActions">
        <a class="btn" id="openNewTabBtn" href="#" target="_blank" style="text-decoration:none;display:none;">全屏打开</a>
        <button type="button" class="btn" id="openSettingsQuick">工作方式设置</button>
      </div>
    </header>
    <section class="stage-body" id="stageBody"></section>
  </main>
</div>
<div class="toast" id="toast"></div>

<script>
const MODE_META = ${modeMetaJson};
const REGISTER_META = ${regMetaJson};
const CONCRETE_MODES = ${concreteJson};
const PORT = ${Number(port)};

let state = { tab: 'works', works: [], config: null, feedback: [], activeWorkId: null };

function toast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.classList.add('is-show');
  clearTimeout(el._t);
  el._t = setTimeout(() => el.classList.remove('is-show'), 2600);
}

async function fetchAll() {
  const [w, c, f] = await Promise.all([
    fetch('/api/works').then(r => r.json()),
    fetch('/api/config').then(r => r.json()),
    fetch('/api/feedback').then(r => r.json()),
  ]);
  state.works = w.works || [];
  state.config = c.config;
  state.feedback = f.feedback || [];
  if (!state.activeWorkId && state.works.length) state.activeWorkId = state.works[0].id;
  renderRail();
  renderStage();
}

function renderRail() {
  const list = document.getElementById('workList');
  list.innerHTML = '';
  if (!state.works.length) {
    list.innerHTML = '<div style="padding:18px 10px;color:var(--muted);font-size:12.5px;">暂无作品。点击下方「+ 新建源稿」或用 CLI / Agent 生成。</div>';
  }
  for (const w of state.works) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'work-item' + (state.tab === 'works' && state.activeWorkId === w.id ? ' is-active' : '');
    const modeLabel = (MODE_META[w.mode] && MODE_META[w.mode].short) || w.mode || '作品';
    btn.innerHTML = '<div class="work-title">' + escapeHtml(w.title) + '</div>' +
      '<div class="work-meta"><span>' + escapeHtml(modeLabel) + '</span><span>' + escapeHtml(w.register || '') + '</span></div>';
    btn.onclick = () => { state.tab = 'works'; state.activeWorkId = w.id; syncTabs(); renderRail(); renderStage(); };
    list.appendChild(btn);
  }
  const sum = document.getElementById('prefSummary');
  if (state.config) {
    const pm = state.config.preferredMode;
    sum.textContent = '默认：' + ((MODE_META[pm] && MODE_META[pm].short) || pm);
  }
  const ic = document.getElementById('inboxCount');
  ic.textContent = state.feedback.length ? '(' + state.feedback.length + ')' : '';
}

function syncTabs() {
  document.querySelectorAll('.nav-tab').forEach(b => b.classList.toggle('is-active', b.dataset.tab === state.tab));
}

function escapeHtml(s) {
  return String(s ?? '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

function renderStage() {
  const body = document.getElementById('stageBody');
  const titleEl = document.getElementById('stageTitle');
  const openBtn = document.getElementById('openNewTabBtn');

  if (state.tab === 'works') {
    const w = state.works.find(x => x.id === state.activeWorkId);
    if (!w) {
      titleEl.textContent = '欢迎使用 SkyShow Studio';
      openBtn.style.display = 'none';
      body.innerHTML = '<div class="panel"><h2>尚无已编译作品</h2><p class="panel-desc">点击左下角「+ 新建源稿」，或在对话里让 AI 直接调用 SkyShow 生成交互页面。</p></div>';
      return;
    }
    titleEl.textContent = w.title;
    const url = '/works/' + encodeURIComponent(w.id) + '.html?v=' + Date.now();
    openBtn.href = url;
    openBtn.style.display = 'inline-flex';
    body.innerHTML = '<iframe class="preview-frame" src="' + url + '" title="' + escapeHtml(w.title) + '"></iframe>';
    return;
  }

  openBtn.style.display = 'none';

  if (state.tab === 'settings') {
    titleEl.textContent = '工作方式与审美偏好设置';
    const cfg = state.config || {};
    const caps = cfg.enabledCapabilities || {};
    const usage = cfg.modeUsage || {};
    const modeCards = Object.values(MODE_META).map(m => {
      const sel = cfg.preferredMode === m.id ? ' is-selected' : '';
      const countBadge = m.id !== 'smart' ? '<span class="pill">使用 ' + (usage[m.id] || 0) + ' 次</span>' : '<span class="pill pill-accent">推荐</span>';
      return '<button type="button" class="mode-card' + sel + '" data-pick-mode="' + m.id + '">' +
        '<div class="mode-card-name"><span>' + escapeHtml(m.name) + '</span>' + countBadge + '</div>' +
        '<div class="mode-card-desc">' + escapeHtml(m.desc) + '</div></button>';
    }).join('');

    const capLabels = {
      explainer: '一页结论讲解',
      topology: '架构拓扑与单步回放',
      plan: '可展开决策方案树',
      sandbox: '2D 因果调参沙盒',
      scene3d: '3D 离线正交剖面视图',
      deck: '一键横屏演示幻灯片',
      respond: '页面批注与双向回传',
    };
    const capHtml = Object.entries(capLabels).map(([k, lbl]) =>
      '<label class="cap-item"><span>' + lbl + '</span><input type="checkbox" data-cap-key="' + k + '" ' + (caps[k] !== false ? 'checked' : '') + ' /></label>'
    ).join('');

    const regOpts = Object.values(REGISTER_META).map(r =>
      '<option value="' + r.id + '"' + (cfg.defaultRegister === r.id ? ' selected' : '') + '>' + escapeHtml(r.name) + '</option>'
    ).join('');

    body.innerHTML = '<div class="panel">' +
      '<h2>工作方式与审美偏好</h2>' +
      '<p class="panel-desc">这里保存为唯一配置真源（~/.skyshow/config.json）。Antigravity、Claude Code、Codex、Cursor 与本地 CLI 都会默认按你的习惯工作。</p>' +
      '<div class="set-group"><h3>1. 默认首选工作方式</h3><p class="set-help">选择你最喜欢的默认工作流；选择「智能匹配」时，系统仍会优先向你最常用的方式倾斜。</p><div class="mode-grid">' + modeCards + '</div></div>' +
      '<div class="set-group"><h3>2. 启用的五大模态能力开关</h3><p class="set-help">按需开启或关闭特定交互模块，保持产出始终贴合你的场景。</p><div class="cap-list">' + capHtml + '</div></div>' +
      '<div class="set-group"><h3>3. 视觉气质、明暗与回传习惯</h3><div class="form-row">' +
        '<div class="field"><label for="cfgReg">默认视觉谱系</label><select id="cfgReg">' + regOpts + '</select></div>' +
        '<div class="field"><label for="cfgTheme">默认明暗主题</label><select id="cfgTheme">' +
          '<option value="light"' + (cfg.defaultTheme === 'light' ? ' selected' : '') + '>宣纸 / 纸白浅色（默认）</option>' +
          '<option value="dark"' + (cfg.defaultTheme === 'dark' ? ' selected' : '') + '>Dieter Rams 哑光深色</option>' +
          '<option value="system"' + (cfg.defaultTheme === 'system' ? ' selected' : '') + '>按题材自动匹配</option></select></div>' +
        '<div class="field"><label for="cfgRespond">回传 AI 方式</label><select id="cfgRespond">' +
          '<option value="bridge_first"' + (cfg.respondMode === 'bridge_first' ? ' selected' : '') + '>优先本地直连，离线自动复制</option>' +
          '<option value="copy_only"' + (cfg.respondMode === 'copy_only' ? ' selected' : '') + '>始终复制结构化回执</option></select></div>' +
      '</div></div>' +
      '<div style="display:flex;gap:10px;align-items:center;padding-top:16px;border-top:1px solid var(--line);">' +
        '<button type="button" class="btn btn-primary" id="saveCfgBtn">保存偏好设置</button>' +
        '<label style="font-size:13px;color:var(--muted);display:flex;align-items:center;gap:6px;"><input type="checkbox" id="cfgLearn" ' + (cfg.autoLearnPriority !== false ? 'checked' : '') + ' /> 自动记住并优先推荐我最常用的工作方式</label>' +
      '</div></div>';

    let pickedMode = cfg.preferredMode || 'smart';
    body.querySelectorAll('[data-pick-mode]').forEach(btn => {
      btn.onclick = () => {
        pickedMode = btn.dataset.pickMode;
        body.querySelectorAll('[data-pick-mode]').forEach(x => x.classList.toggle('is-selected', x === btn));
      };
    });
    document.getElementById('saveCfgBtn').onclick = async () => {
      const enabledCapabilities = {};
      body.querySelectorAll('[data-cap-key]').forEach(inp => { enabledCapabilities[inp.dataset.capKey] = inp.checked; });
      const patch = {
        preferredMode: pickedMode,
        enabledCapabilities,
        defaultRegister: document.getElementById('cfgReg').value,
        defaultTheme: document.getElementById('cfgTheme').value,
        respondMode: document.getElementById('cfgRespond').value,
        autoLearnPriority: document.getElementById('cfgLearn').checked,
      };
      const res = await fetch('/api/config', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      }).then(r => r.json());
      state.config = res.config;
      renderRail();
      toast('已保存偏好！所有 Agent 与编译器将立即优先采用你的工作方式');
    };
    return;
  }

  if (state.tab === 'inbox') {
    titleEl.textContent = '双向回传收件箱（AI Agent 可直读）';
    const items = state.feedback.length
      ? state.feedback.map(f => '<div class="fb-card"><div style="display:flex;justify-content:space-between;gap:8px;"><strong>' + escapeHtml(f.title || f.workId) + '</strong><span class="pill">' + escapeHtml((f.receivedAt || '').slice(0, 19).replace('T',' ')) + '</span></div><pre>' + escapeHtml(f.markdown || JSON.stringify(f, null, 2)) + '</pre></div>').join('')
      : '<p class="panel-desc">尚无回传记录。在任意 SkyShow 作品页面中勾选方案、编辑 Schema 或添加批注后点击「发送给 AI」，回执会实时落入这里并可供 MCP 读取。</p>';
    body.innerHTML = '<div class="panel"><h2>已收到的决策与批注</h2><p class="panel-desc">支持跨工具读取（MCP 工具 <code>skyshow_read_feedback</code>）。</p>' + items + '</div>';
    return;
  }

  if (state.tab === 'compose') {
    titleEl.textContent = '实时语义源稿编译台（50ms 出单文件）';
    const sample = '---\\ntitle: 我的新想法交互页\\nsubtitle: 用 1/8 Token 的极简语义稿，瞬间生成高审美交互页面\\nmode: auto\\nregister: auto\\n---\\n\\n:::verdict\\nlead: **把复杂逻辑压缩为一页能点、能算、能回传的活文档。**\\nhighlight: SkyShow 实时编译\\ntakeaways:\\n  - 自动继承你的偏好工作方式与视觉谱系\\n  - 100% 离线单文件，随时转发\\n:::\\n\\n:::ask id="next_step" title="接下来你想先推进哪一步？"\\n- 直接接入常用 AI 工具开始日常使用 (推荐)\\n- 继续定制专属视觉主题与团队模板\\n:::';
    body.innerHTML = '<div class="panel"><h2>写极简语义稿 → 毫秒编译预览</h2><p class="panel-desc">支持 verdict / metrics / topology / plan / sandbox / scene3d / compare / steps / ask 全部积木块。</p>' +
      '<div class="field"><label for="composeSrc">SkyShow 源稿 (.skyshow.md)</label><textarea id="composeSrc">' + escapeHtml(sample) + '</textarea></div>' +
      '<div style="margin-top:14px;display:flex;gap:10px;"><button type="button" class="btn btn-primary" id="compileNowBtn">立即编译并预览</button><span id="compileMsg" style="font-size:13px;color:var(--muted);align-self:center;"></span></div></div>';
    document.getElementById('compileNowBtn').onclick = async () => {
      const source = document.getElementById('composeSrc').value;
      const res = await fetch('/api/compile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ source }),
      }).then(r => r.json());
      if (!res.ok) {
        document.getElementById('compileMsg').textContent = '校验未通过：' + (res.validation?.errors?.[0]?.message || res.error || '未知错误');
        return;
      }
      toast('编译完成（' + res.compileMs + 'ms）');
      state.activeWorkId = res.work.id;
      state.tab = 'works';
      syncTabs();
      await fetchAll();
    };
  }
}

document.querySelectorAll('.nav-tab').forEach(btn => {
  btn.onclick = () => { state.tab = btn.dataset.tab; syncTabs(); renderRail(); renderStage(); };
});
document.getElementById('openSettingsQuick').onclick = () => { state.tab = 'settings'; syncTabs(); renderRail(); renderStage(); };
document.getElementById('newComposeBtn').onclick = () => { state.tab = 'compose'; renderRail(); renderStage(); };
document.getElementById('studioThemeBtn').onclick = () => {
  const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  document.documentElement.dataset.theme = next;
  document.getElementById('studioThemeBtn').textContent = next === 'dark' ? '浅色' : '深色';
};

fetchAll();
</script>
</body>
</html>`;
}

export function startStudioServer(options = {}) {
  const port = options.port ?? 4173;
  const host = options.host || '127.0.0.1';
  const extraStaticDirs = options.staticDirs || [];

  const server = http.createServer(async (req, res) => {
    if (req.method === 'OPTIONS') {
      sendJson(res, 204, {});
      return;
    }

    const u = new URL(req.url || '/', `http://${host}:${port}`);
    const pathname = decodeURIComponent(u.pathname);

    try {
      if (pathname === '/' && req.method === 'GET') {
        const actualPort = server.address()?.port || port;
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
        res.end(renderStudioHtml(actualPort));
        return;
      }

      if (pathname === '/api/config' && req.method === 'GET') {
        sendJson(res, 200, { ok: true, config: loadConfig(), modes: MODE_META, registers: REGISTER_META });
        return;
      }

      if (pathname === '/api/config' && (req.method === 'PUT' || req.method === 'POST')) {
        const body = await readJsonBody(req);
        const updated = saveConfig(body);
        sendJson(res, 200, { ok: true, config: updated });
        return;
      }

      if (pathname === '/api/works' && req.method === 'GET') {
        sendJson(res, 200, { ok: true, works: listWorks() });
        return;
      }

      if (pathname === '/api/feedback' && req.method === 'GET') {
        const workId = u.searchParams.get('workId') || null;
        sendJson(res, 200, { ok: true, feedback: listFeedback(workId) });
        return;
      }

      if (pathname === '/api/respond' && req.method === 'POST') {
        const body = await readJsonBody(req);
        const saved = appendFeedback(body);
        sendJson(res, 200, { ok: true, id: saved.id, receivedAt: saved.receivedAt });
        return;
      }

      if (pathname === '/api/compile' && req.method === 'POST') {
        const body = await readJsonBody(req);
        const actualPort = server.address()?.port || port;
        const result = compileManuscript(body.source, {
          workId: body.workId,
          bridgeUrl: `http://${host}:${actualPort}/api/respond`,
        });
        if (!result.ok) {
          sendJson(res, 400, { ok: false, validation: result.validation });
          return;
        }
        const home = ensureHomeDir();
        const htmlPath = path.join(home, 'works', `${result.ir.id}.html`);
        const srcPath = path.join(home, 'works', `${result.ir.id}.skyshow.md`);
        fs.writeFileSync(htmlPath, result.html, 'utf8');
        if (typeof body.source === 'string') fs.writeFileSync(srcPath, body.source, 'utf8');
        recordModeUsage(result.ir.style.mode);
        const work = registerWork({
          id: result.ir.id,
          title: result.ir.meta.title,
          subtitle: result.ir.meta.subtitle,
          mode: result.ir.style.mode,
          register: result.ir.style.register,
          theme: result.ir.style.theme,
          htmlPath,
          srcPath,
          compileMs: result.compileMs,
        });
        sendJson(res, 200, {
          ok: true,
          work,
          url: `http://${host}:${actualPort}/works/${encodeURIComponent(work.id)}.html`,
          compileMs: result.compileMs,
          validation: result.validation,
        });
        return;
      }

      if (pathname === '/api/diagnostics' && req.method === 'GET') {
        const cfg = loadConfig();
        sendJson(res, 200, {
          ok: true,
          nodeVersion: process.version,
          platform: process.platform,
          chromeAvailable: Boolean(findChromeBinary()),
          schemaVersion: cfg.schemaVersion,
          preferredMode: cfg.preferredMode,
          defaultRegister: cfg.defaultRegister,
          worksCount: listWorks().length,
          feedbackCount: listFeedback().length,
        });
        return;
      }

      if (pathname.startsWith('/works/') && pathname.endsWith('.html')) {
        const id = path.basename(pathname, '.html');
        const safeId = id.replace(/[^a-zA-Z0-9_-]/g, '');
        const work = listWorks().find((w) => w.id === safeId);
        const candidatePaths = [
          work?.htmlPath,
          path.join(ensureHomeDir(), 'works', `${safeId}.html`),
          ...extraStaticDirs.map((d) => path.join(d, `${safeId}.html`)),
        ].filter(Boolean);
        for (const p of candidatePaths) {
          if (fs.existsSync(p)) {
            res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
            res.end(fs.readFileSync(p, 'utf8'));
            return;
          }
        }
      }

      sendJson(res, 404, { ok: false, error: 'Not found' });
    } catch (err) {
      sendJson(res, 500, { ok: false, error: err.message });
    }
  });

  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, host, () => {
      const addr = server.address();
      resolve({ server, host, port: addr.port, url: `http://${host}:${addr.port}` });
    });
  });
}
