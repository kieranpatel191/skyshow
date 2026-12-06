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
import { emitMotionCss } from '../themes/motion.mjs';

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
  const motionCss = emitMotionCss();

  return `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>SkyShow Studio</title>
<style>
${motionCss}
:root {
  --bg: #F7F5F0; --surface: #EFECE4; --canvas: #FBF9F5;
  --ink: #171614; --ink-soft: #3E3B36; --muted: #6B665D;
  --line: rgba(23,22,20,0.11); --line-strong: rgba(23,22,20,0.22);
  --accent: #1E3BA5; --accent-soft: rgba(30,59,165,0.09); --accent-ink: #FFFFFF;
  --ok: #1F6F54; --warn: #A66318; --danger: #B53D29;
  --radius: 7px; --radius-sm: 5px;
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
body { margin: 0; background: var(--bg); color: var(--ink); font-family: var(--font-sans); font-size: 14px; font-variant-numeric: tabular-nums; transition: background-color var(--dur-base) var(--ease-out), color var(--dur-base) var(--ease-out); }
.app { display: grid; grid-template-columns: 272px 1fr; min-height: 100vh; }
.rail { background: var(--surface); border-right: 1px solid var(--line); display: flex; flex-direction: column; height: 100vh; position: sticky; top: 0; transition: background-color var(--dur-base) var(--ease-out); }
.rail-head { padding: 14px 16px; border-bottom: 1px solid var(--line); display: flex; align-items: center; justify-content: space-between; }
.brand { display: flex; align-items: center; gap: 8px; font-weight: 600; font-size: 14.5px; letter-spacing: -0.01em; }
.brand-dot { width: 8px; height: 8px; border-radius: 2px; background: var(--accent); }
.nav-wrap { padding: 10px 12px; border-bottom: 1px solid var(--line); }
.nav-tabs { width: 100%; display: grid; grid-template-columns: repeat(3, 1fr); }
.nav-tab { appearance: none; border: 0; background: transparent; color: var(--muted); font-family: inherit; font-size: 12.5px; font-weight: 500; padding: 6px 4px; border-radius: 4px; cursor: pointer; transition: color var(--dur-fast) var(--ease-out); }
.nav-tab.is-active { color: var(--ink); }
.rail-list { flex: 1; overflow-y: auto; padding: 10px; display: flex; flex-direction: column; gap: 4px; }
.work-item { appearance: none; border: 1px solid transparent; background: transparent; text-align: left; width: 100%; padding: 10px 11px; border-radius: 6px; cursor: pointer; color: var(--ink); font-family: inherit; transition: background-color var(--dur-fast) var(--ease-out), border-color var(--dur-fast) var(--ease-out), transform var(--dur-micro) var(--ease-press); }
.work-item:active { transform: scale(0.985); }
.work-item:hover { background: var(--canvas); border-color: var(--line); }
.work-item.is-active { background: var(--canvas); border-color: var(--accent); }
.work-title { font-size: 13.5px; font-weight: 500; line-height: 1.38; }
.work-meta { margin-top: 4px; font-size: 11.5px; color: var(--muted); display: flex; justify-content: space-between; gap: 6px; }
.rail-foot { padding: 12px 14px; border-top: 1px solid var(--line); font-size: 12px; color: var(--muted); display: flex; justify-content: space-between; align-items: center; gap: 8px; }

.stage { display: flex; flex-direction: column; min-width: 0; height: 100vh; }
.stage-bar { height: 50px; padding: 0 20px; border-bottom: 1px solid var(--line); background: var(--bg); display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-shrink: 0; }
.stage-title { font-family: var(--font-display); font-size: 16.5px; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.stage-body { flex: 1; overflow: auto; position: relative; }
.preview-frame { width: 100%; height: 100%; border: 0; display: block; background: var(--bg); opacity: 0; transition: opacity var(--dur-fast) var(--ease-out); }
.preview-frame.is-ready { opacity: 1; }

.panel { max-width: 800px; margin: 0 auto; padding: 30px 28px 80px; animation: studioEnter var(--dur-base) var(--ease-spring); }
@keyframes studioEnter {
  from { opacity: 0; transform: translate3d(0, 8px, 0); }
  to { opacity: 1; transform: translate3d(0, 0, 0); }
}
.panel-head { display: flex; align-items: baseline; justify-content: space-between; gap: 12px; margin-bottom: 6px; }
.panel h2 { margin: 0; font-family: var(--font-display); font-size: 24px; font-weight: 600; }
.save-pulse { font-size: 12.5px; color: var(--ok); opacity: 0; transform: translateY(2px); transition: opacity var(--dur-fast) var(--ease-out), transform var(--dur-fast) var(--ease-spring); }
.save-pulse.is-show { opacity: 1; transform: translateY(0); }
.panel-desc { margin: 0 0 22px; color: var(--muted); font-size: 14px; }
.set-group { padding: 20px 0; border-top: 1px solid var(--line); }
.set-group h3 { margin: 0 0 5px; font-size: 15px; font-weight: 600; }
.set-help { margin: 0 0 14px; font-size: 13px; color: var(--muted); }
.mode-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: 10px; }
.mode-card { border: 1px solid var(--line); background: var(--canvas); border-radius: 6px; padding: 13px 14px; cursor: pointer; text-align: left; font-family: inherit; color: var(--ink); transition: border-color var(--dur-fast) var(--ease-out), background-color var(--dur-fast) var(--ease-out), transform var(--dur-micro) var(--ease-press); }
.mode-card:hover { border-color: var(--line-strong); }
.mode-card.is-selected { border-color: var(--accent); background: var(--accent-soft); }
.mode-card-name { font-weight: 600; font-size: 13.5px; display: flex; justify-content: space-between; align-items: center; gap: 6px; }
.mode-card-desc { margin-top: 5px; font-size: 12px; color: var(--muted); line-height: 1.5; }
.swatch-row { display: grid; grid-template-columns: repeat(auto-fill, minmax(138px, 1fr)); gap: 8px; }
.swatch-card { appearance: none; border: 1px solid var(--line); background: var(--canvas); border-radius: 6px; padding: 10px 11px; cursor: pointer; text-align: left; font-family: inherit; color: var(--ink); display: flex; align-items: center; gap: 9px; transition: border-color var(--dur-fast) ease, background-color var(--dur-fast) ease, transform var(--dur-micro) var(--ease-press); }
.swatch-card:active { transform: scale(0.975); }
.swatch-card:hover { border-color: var(--line-strong); }
.swatch-card.is-selected { border-color: var(--accent); background: var(--accent-soft); font-weight: 500; }
.swatch-dot { width: 20px; height: 20px; border-radius: 4px; border: 1px solid rgba(128,128,128,0.28); flex-shrink: 0; position: relative; overflow: hidden; }
.swatch-dot::after { content: ""; position: absolute; right: 0; bottom: 0; width: 8px; height: 8px; background: var(--chip-accent); }
.cap-list { display: grid; grid-template-columns: repeat(auto-fill, minmax(210px, 1fr)); gap: 8px; margin-top: 12px; }
.cap-item { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 10px 12px; background: var(--canvas); border: 1px solid var(--line); border-radius: 5px; font-size: 13px; cursor: pointer; }
.cap-item input { accent-color: var(--accent); width: 16px; height: 16px; }
.field label { display: block; font-size: 12.5px; font-weight: 500; color: var(--ink-soft); margin-bottom: 6px; }
.field textarea { width: 100%; border: 1px solid var(--line-strong); background: var(--canvas); color: var(--ink); font-family: var(--font-mono); font-size: 12.5px; min-height: 220px; line-height: 1.55; padding: 12px; border-radius: 5px; }
.field textarea:focus { outline: none; border-color: var(--accent); }
.btn { appearance: none; border: 1px solid var(--line-strong); background: var(--canvas); color: var(--ink); font-family: inherit; font-size: 12.5px; font-weight: 500; padding: 5px 12px; border-radius: 5px; cursor: pointer; white-space: nowrap; transition: border-color var(--dur-micro) ease, background-color var(--dur-fast) ease, transform var(--dur-micro) var(--ease-press); }
.btn:hover { border-color: var(--ink); }
.btn-ghost { border-color: transparent; background: transparent; color: var(--muted); }
.btn-ghost:hover { background: var(--surface); border-color: transparent; color: var(--ink); }
.btn-primary { background: var(--accent); border-color: var(--accent); color: var(--accent-ink); }
.btn-primary:hover { opacity: 0.92; border-color: var(--accent); }
.pill { display: inline-block; font-size: 11px; padding: 2px 7px; border-radius: 3px; background: var(--surface); color: var(--muted); }
.pill-accent { background: var(--accent-soft); color: var(--accent); font-weight: 600; }
.fb-card { padding: 14px 16px; border: 1px solid var(--line); border-left: 3px solid var(--accent); border-radius: 0 5px 5px 0; background: var(--canvas); margin-bottom: 12px; }
.fb-card pre { margin: 8px 0 0; font-family: var(--font-mono); font-size: 12px; white-space: pre-wrap; color: var(--ink-soft); background: var(--surface); padding: 10px; border-radius: 4px; }
.toast { position: fixed; top: 14px; right: 18px; z-index: 90; padding: 8px 14px; border-radius: 5px; background: var(--ink); color: var(--bg); font-size: 13px; opacity: 0; transform: translateY(-6px); pointer-events: none; transition: opacity var(--dur-fast) var(--ease-out), transform var(--dur-fast) var(--ease-spring); }
.toast.is-show { opacity: 1; transform: translateY(0); }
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
      <div class="brand"><span class="brand-dot"></span>SkyShow</div>
      <button type="button" class="btn btn-ghost" id="studioThemeBtn" style="padding:4px 8px;font-size:12px;">深色</button>
    </div>
    <div class="nav-wrap">
      <div class="sky-seg nav-tabs" id="navSeg">
        <span class="sky-seg-thumb" data-seg-thumb aria-hidden="true"></span>
        <button type="button" class="nav-tab is-active" data-tab="works">作品</button>
        <button type="button" class="nav-tab" data-tab="settings">偏好</button>
        <button type="button" class="nav-tab" data-tab="inbox">回传 <span id="inboxCount"></span></button>
      </div>
    </div>
    <div class="rail-list" id="workList"></div>
    <div class="rail-foot">
      <span id="prefSummary">智能优先</span>
      <button type="button" class="btn" id="newComposeBtn" style="padding:4px 9px;font-size:12px;">+ 新建</button>
    </div>
  </aside>

  <main class="stage">
    <header class="stage-bar">
      <div class="stage-title" id="stageTitle">SkyShow</div>
      <div style="display:flex;gap:8px;align-items:center;" id="stageActions">
        <a class="btn" id="openNewTabBtn" href="#" target="_blank" style="text-decoration:none;display:none;">新窗口打开</a>
      </div>
    </header>
    <section class="stage-body" id="stageBody"></section>
  </main>
</div>
<div class="toast" id="toast"></div>

<script>
const MODE_META = ${modeMetaJson};
const REGISTER_META = ${regMetaJson};
let state = { tab: 'works', works: [], config: null, feedback: [], activeWorkId: null, showAdvanced: false };

function toast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.classList.add('is-show');
  clearTimeout(el._t);
  el._t = setTimeout(() => el.classList.remove('is-show'), 2200);
}

function syncSeg(seg, animate) {
  if (!seg) return;
  const thumb = seg.querySelector('[data-seg-thumb]');
  const active = seg.querySelector('.is-active, [aria-pressed="true"]');
  if (!thumb || !active) return;
  if (!animate) thumb.style.transition = 'none';
  thumb.style.width = active.offsetWidth + 'px';
  thumb.style.transform = 'translate3d(' + active.offsetLeft + 'px, 0, 0)';
  if (!animate) { thumb.getBoundingClientRect(); thumb.style.transition = ''; }
}

async function autoSavePatch(patch) {
  const res = await fetch('/api/config', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(patch),
  }).then(r => r.json());
  state.config = res.config;
  renderRail();
  const pulse = document.getElementById('savePulse');
  if (pulse) {
    pulse.classList.add('is-show');
    clearTimeout(pulse._t);
    pulse._t = setTimeout(() => pulse.classList.remove('is-show'), 1600);
  }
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
  requestAnimationFrame(() => syncSeg(document.getElementById('navSeg'), false));
}

function escapeHtml(s) {
  return String(s ?? '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

function renderRail() {
  const list = document.getElementById('workList');
  list.innerHTML = '';
  if (!state.works.length) {
    list.innerHTML = '<div style="padding:18px 10px;color:var(--muted);font-size:12.5px;">还没有作品，点右下角「+ 新建」开始。</div>';
  }
  for (const w of state.works) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'work-item' + (state.tab === 'works' && state.activeWorkId === w.id ? ' is-active' : '');
    const modeLabel = (MODE_META[w.mode] && MODE_META[w.mode].short) || w.mode || '作品';
    btn.innerHTML = '<div class="work-title">' + escapeHtml(w.title) + '</div>' +
      '<div class="work-meta"><span>' + escapeHtml(modeLabel) + '</span><span>' + escapeHtml(REGISTER_META[w.register]?.short || w.register || '') + '</span></div>';
    btn.onclick = () => { state.tab = 'works'; state.activeWorkId = w.id; syncTabs(true); renderRail(); renderStage(); };
    list.appendChild(btn);
  }
  const sum = document.getElementById('prefSummary');
  if (state.config) {
    const pm = state.config.preferredMode;
    sum.textContent = (MODE_META[pm] && MODE_META[pm].short) || pm;
  }
  const ic = document.getElementById('inboxCount');
  ic.textContent = state.feedback.length ? ' ' + state.feedback.length : '';
}

function syncTabs(animate) {
  document.querySelectorAll('.nav-tab').forEach(b => b.classList.toggle('is-active', b.dataset.tab === state.tab));
  syncSeg(document.getElementById('navSeg'), animate);
}

function renderStage() {
  const body = document.getElementById('stageBody');
  const titleEl = document.getElementById('stageTitle');
  const openBtn = document.getElementById('openNewTabBtn');

  if (state.tab === 'works') {
    const w = state.works.find(x => x.id === state.activeWorkId);
    if (!w) {
      titleEl.textContent = 'SkyShow';
      openBtn.style.display = 'none';
      body.innerHTML = '<div class="panel"><h2>开始你的第一个交互页</h2><p class="panel-desc">点左下角「+ 新建」，或直接在对话里让 AI 为你生成。</p></div>';
      return;
    }
    titleEl.textContent = w.title;
    const url = '/works/' + encodeURIComponent(w.id) + '.html?v=' + Date.now();
    openBtn.href = url;
    openBtn.style.display = 'inline-flex';
    body.innerHTML = '<iframe class="preview-frame" id="previewFrame" src="' + url + '" title="' + escapeHtml(w.title) + '"></iframe>';
    const fr = document.getElementById('previewFrame');
    fr.addEventListener('load', () => fr.classList.add('is-ready'));
    return;
  }

  openBtn.style.display = 'none';

  if (state.tab === 'settings') {
    titleEl.textContent = '偏好设置';
    const cfg = state.config || {};
    const caps = cfg.enabledCapabilities || {};
    const usage = cfg.modeUsage || {};
    const modeCards = Object.values(MODE_META).map(m => {
      const sel = cfg.preferredMode === m.id ? ' is-selected' : '';
      const countBadge = m.id !== 'smart' && usage[m.id] > 0
        ? '<span class="pill">用过 ' + usage[m.id] + ' 次</span>'
        : (m.id === 'smart' ? '<span class="pill pill-accent">推荐</span>' : '');
      return '<button type="button" class="mode-card' + sel + '" data-pick-mode="' + m.id + '">' +
        '<div class="mode-card-name"><span>' + escapeHtml(m.short) + '</span>' + countBadge + '</div>' +
        '<div class="mode-card-desc">' + escapeHtml(m.desc) + '</div></button>';
    }).join('');

    const swatches = [
      { id: 'auto', name: '自动按题材', bg: 'linear-gradient(135deg,#F7F5F0 50%,#15181D 50%)', accent: '#1E3BA5' },
      { id: 'editorial', name: '东方静奢', bg: '#F7F5F0', accent: '#1E3BA5' },
      { id: 'swiss', name: '瑞士网格', bg: '#FAFAF8', accent: '#002FA7' },
      { id: 'rams', name: '精密仪器', bg: '#15181D', accent: '#E08A2E' },
      { id: 'daylight', name: '纯净原生', bg: '#F5F5F7', accent: '#0066CC' },
    ];
    const swatchHtml = swatches.map(s =>
      '<button type="button" class="swatch-card' + (cfg.defaultRegister === s.id ? ' is-selected' : '') + '" data-pick-reg="' + s.id + '">' +
        '<span class="swatch-dot" style="background:' + s.bg + ';--chip-accent:' + s.accent + ';"></span>' +
        '<span style="font-size:13px;">' + s.name + '</span></button>'
    ).join('');

    const capLabels = {
      explainer: '结论讲解',
      topology: '拓扑与回放',
      plan: '方案决策树',
      sandbox: '因果调参沙盒',
      scene3d: '3D 剖面视图',
      deck: '幻灯片模式',
      respond: '页面批注回传',
    };
    const capHtml = Object.entries(capLabels).map(([k, lbl]) =>
      '<label class="cap-item"><span>' + lbl + '</span><input type="checkbox" data-cap-key="' + k + '" ' + (caps[k] !== false ? 'checked' : '') + ' /></label>'
    ).join('');

    body.innerHTML = '<div class="panel">' +
      '<div class="panel-head"><h2>你的默认工作方式</h2><span class="save-pulse" id="savePulse">✓ 已自动生效</span></div>' +
      '<p class="panel-desc">点选即刻生效，所有接入的 AI 工具都会优先按你喜欢的形态和气质生成页面。</p>' +
      '<div class="set-group"><h3>优先用哪种方式为你呈现？</h3><div class="mode-grid">' + modeCards + '</div></div>' +
      '<div class="set-group"><h3>默认视觉气质</h3><div class="swatch-row">' + swatchHtml + '</div>' +
        '<div style="margin-top:16px;display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:12px;">' +
          '<span style="font-size:13.5px;color:var(--ink-soft);">明暗外观</span>' +
          '<div class="sky-seg" id="themeSeg">' +
            '<span class="sky-seg-thumb" data-seg-thumb aria-hidden="true"></span>' +
            '<button type="button" class="nav-tab' + (cfg.defaultTheme === 'light' ? ' is-active' : '') + '" style="padding:5px 12px;" data-pick-theme="light">浅色纸面</button>' +
            '<button type="button" class="nav-tab' + (cfg.defaultTheme === 'dark' ? ' is-active' : '') + '" style="padding:5px 12px;" data-pick-theme="dark">深色仪器</button>' +
            '<button type="button" class="nav-tab' + (cfg.defaultTheme === 'system' ? ' is-active' : '') + '" style="padding:5px 12px;" data-pick-theme="system">按题材自动</button>' +
          '</div></div></div>' +
      '<div class="set-group">' +
        '<button type="button" class="btn btn-ghost" id="toggleAdvBtn" style="padding-left:0;">' + (state.showAdvanced ? '▾ 收起更多细节' : '▸ 更多细节（能力开关与回传习惯）') + '</button>' +
        '<div class="sky-collapse' + (state.showAdvanced ? '' : ' is-closed') + '" id="advCollapse"><div class="sky-collapse-inner">' +
          '<div class="cap-list">' + capHtml + '</div>' +
          '<div style="margin-top:14px;display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;font-size:13px;color:var(--ink-soft);">' +
            '<span>回传 AI 习惯</span>' +
            '<div class="sky-seg" id="respSeg"><span class="sky-seg-thumb" data-seg-thumb aria-hidden="true"></span>' +
              '<button type="button" class="nav-tab' + (cfg.respondMode !== 'copy_only' ? ' is-active' : '') + '" style="padding:4px 10px;" data-pick-resp="bridge_first">优先直连，离线复制</button>' +
              '<button type="button" class="nav-tab' + (cfg.respondMode === 'copy_only' ? ' is-active' : '') + '" style="padding:4px 10px;" data-pick-resp="copy_only">仅复制文本</button>' +
            '</div></div>' +
        '</div></div></div></div>';

    requestAnimationFrame(() => {
      syncSeg(document.getElementById('themeSeg'), false);
      syncSeg(document.getElementById('respSeg'), false);
    });

    body.querySelectorAll('[data-pick-mode]').forEach(btn => {
      btn.onclick = () => {
        body.querySelectorAll('[data-pick-mode]').forEach(x => x.classList.toggle('is-selected', x === btn));
        autoSavePatch({ preferredMode: btn.dataset.pickMode });
      };
    });
    body.querySelectorAll('[data-pick-reg]').forEach(btn => {
      btn.onclick = () => {
        body.querySelectorAll('[data-pick-reg]').forEach(x => x.classList.toggle('is-selected', x === btn));
        autoSavePatch({ defaultRegister: btn.dataset.pickReg });
      };
    });
    body.querySelectorAll('[data-pick-theme]').forEach(btn => {
      btn.onclick = () => {
        body.querySelectorAll('[data-pick-theme]').forEach(x => x.classList.toggle('is-active', x === btn));
        syncSeg(document.getElementById('themeSeg'), true);
        autoSavePatch({ defaultTheme: btn.dataset.pickTheme });
      };
    });
    body.querySelectorAll('[data-pick-resp]').forEach(btn => {
      btn.onclick = () => {
        body.querySelectorAll('[data-pick-resp]').forEach(x => x.classList.toggle('is-active', x === btn));
        syncSeg(document.getElementById('respSeg'), true);
        autoSavePatch({ respondMode: btn.dataset.pickResp });
      };
    });
    body.querySelectorAll('[data-cap-key]').forEach(inp => {
      inp.onchange = () => {
        const enabledCapabilities = {};
        body.querySelectorAll('[data-cap-key]').forEach(i => { enabledCapabilities[i.dataset.capKey] = i.checked; });
        autoSavePatch({ enabledCapabilities });
      };
    });
    document.getElementById('toggleAdvBtn').onclick = () => {
      state.showAdvanced = !state.showAdvanced;
      const c = document.getElementById('advCollapse');
      const b = document.getElementById('toggleAdvBtn');
      c.classList.toggle('is-closed', !state.showAdvanced);
      b.textContent = state.showAdvanced ? '▾ 收起更多细节' : '▸ 更多细节（能力开关与回传习惯）';
      if (state.showAdvanced) setTimeout(() => syncSeg(document.getElementById('respSeg'), false), 40);
    };
    return;
  }

  if (state.tab === 'inbox') {
    titleEl.textContent = '回传记录';
    const items = state.feedback.length
      ? state.feedback.map(f => '<div class="fb-card"><div style="display:flex;justify-content:space-between;gap:8px;"><strong>' + escapeHtml(f.title || f.workId) + '</strong><span class="pill">' + escapeHtml((f.receivedAt || '').slice(0, 19).replace('T',' ')) + '</span></div><pre>' + escapeHtml(f.markdown || JSON.stringify(f, null, 2)) + '</pre></div>').join('')
      : '<p class="panel-desc">目前还没有新的回传。在任意页面选好方案或写完批注后点「发送给 AI」，结果会自动出现在这里，AI 也能直接读取。</p>';
    body.innerHTML = '<div class="panel"><h2>页面回传记录</h2>' + items + '</div>';
    return;
  }

  if (state.tab === 'compose') {
    titleEl.textContent = '新建交互页';
    const sample = '---\\ntitle: 我的新想法\\nsubtitle: 用几行清晰的语义，几毫秒生成可交互页面\\nmode: auto\\nregister: auto\\n---\\n\\n:::verdict\\nlead: **把复杂想法压缩为一页能看懂、能调参、能拍板的活文档。**\\nhighlight: SkyShow 即时生成\\ntakeaways:\\n  - 自动沿用你的偏好风格\\n  - 单文件离线可发给任何人\\n:::\\n\\n:::ask id="next_step" title="接下来先推进哪一步？"\\n- 直接接入常用 AI 工具开始使用 (推荐)\\n- 定制专属品牌视觉风格\\n:::';
    body.innerHTML = '<div class="panel"><h2>写下几行结构，瞬间生成交互页</h2>' +
      '<div class="field"><label for="composeSrc">内容源稿</label><textarea id="composeSrc">' + escapeHtml(sample) + '</textarea></div>' +
      '<div style="margin-top:14px;display:flex;gap:10px;"><button type="button" class="btn btn-primary" id="compileNowBtn">生成并预览</button><span id="compileMsg" style="font-size:13px;color:var(--danger);align-self:center;"></span></div></div>';
    document.getElementById('compileNowBtn').onclick = async () => {
      const source = document.getElementById('composeSrc').value;
      const res = await fetch('/api/compile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ source }),
      }).then(r => r.json());
      if (!res.ok) {
        document.getElementById('compileMsg').textContent = res.validation?.errors?.[0]?.message || res.error || '内容格式有误';
        return;
      }
      toast('已生成（' + res.compileMs + 'ms）');
      state.activeWorkId = res.work.id;
      state.tab = 'works';
      syncTabs(true);
      await fetchAll();
    };
  }
}

document.querySelectorAll('.nav-tab').forEach(btn => {
  btn.onclick = () => { state.tab = btn.dataset.tab; syncTabs(true); renderRail(); renderStage(); };
});
document.getElementById('newComposeBtn').onclick = () => { state.tab = 'compose'; renderRail(); renderStage(); };
document.getElementById('studioThemeBtn').onclick = () => {
  const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  document.documentElement.dataset.theme = next;
  document.getElementById('studioThemeBtn').textContent = next === 'dark' ? '浅色' : '深色';
};
window.addEventListener('resize', () => syncSeg(document.getElementById('navSeg'), false), { passive: true });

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
