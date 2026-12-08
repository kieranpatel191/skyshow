/**
 * SkyShow Local Studio Workbench Server (127.0.0.1, zero external deps).
 * Encapsulates 100% of SkyShow's power behind a calm, zero-jargon Apple-grade surface:
 * - Works Library + Live Preview + 6ms 3-Direction Instant Tasting Mode
 * - Instant Auto-Save Preferences (Global + Scoped per-mode + Verbatim Taste Notes + Auto-Learn)
 * - Quiet Export & Design Audit Popover (Offline HTML / PNG / Vector PDF / 16:9 Deck PDF / Markdown / Chrome Audit)
 * - Compose Manuscript OR Scan Local Codebase in 1 click
 * - Live Respond Webhook (/api/respond) feeding Studio Inbox & MCP
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import {
  loadConfig,
  saveConfig,
  recordModeUsage,
  addTasteNote,
  removeTasteNote,
  listWorks,
  registerWork,
  deleteWork,
  listFeedback,
  appendFeedback,
  ensureHomeDir,
  MODE_META,
  REGISTER_META,
  CONCRETE_MODES,
} from '../core/config.mjs';
import { readLedger, recordLedgerEntry } from '../core/ledger.mjs';
import { parseManuscript } from '../core/parser.mjs';
import { normalizeIR } from '../core/ir.mjs';
import { compileManuscript, compileTastingSet } from '../core/compiler.mjs';
import { scanCodebase } from '../adapters/codebase-scanner.mjs';
import { findChromeBinary, auditHtmlPage } from '../adapters/browser-audit.mjs';
import { exportMarkdownSummary, exportPng, exportPdf, exportEditablePptx } from '../adapters/exporter.mjs';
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

const LOCAL_ORIGIN_RE = /^https?:\/\/(127\.0\.0\.1|localhost|\[::1\])(:\d+)?$/i;

function resolveCorsOrigin(req, pathname) {
  const origin = req.headers.origin;
  if (!origin) return '';
  if (LOCAL_ORIGIN_RE.test(origin)) return origin;
  // Allow local exported file:// HTML artifacts (Origin: "null") to POST feedback ONLY to /api/respond
  if (origin === 'null' && pathname === '/api/respond' && (req.method === 'POST' || req.method === 'OPTIONS')) {
    return 'null';
  }
  return null;
}

function sendJson(res, status, data, corsOrigin = '') {
  const body = JSON.stringify(data, null, 2);
  const headers = {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    Vary: 'Origin',
  };
  if (corsOrigin) {
    headers['Access-Control-Allow-Origin'] = corsOrigin;
    headers['Access-Control-Allow-Methods'] = 'GET, POST, PUT, DELETE, OPTIONS';
    headers['Access-Control-Allow-Headers'] = 'Content-Type';
  }
  res.writeHead(status, headers);
  res.end(body);
}

function findWorkFiles(safeId, extraStaticDirs, extraSourceDirs = []) {
  const work = listWorks().find((w) => w.id === safeId);
  const homeWorks = path.join(ensureHomeDir(), 'works');
  const htmlCandidates = [
    work?.htmlPath,
    path.join(homeWorks, `${safeId}.html`),
    ...extraStaticDirs.map((d) => path.join(d, `${safeId}.html`)),
  ].filter(Boolean);
  const htmlPath = htmlCandidates.find((p) => fs.existsSync(p)) || null;
  const srcCandidates = [
    work?.srcPath,
    path.join(homeWorks, `${safeId}.skyshow.md`),
    ...extraSourceDirs.map((d) => path.join(d, `${safeId}.skyshow.md`)),
  ].filter(Boolean);
  const srcPath = srcCandidates.find((p) => fs.existsSync(p)) || null;
  return { work, htmlPath, srcPath };
}

function renderStudioHtml() {
  const modeMetaJson = JSON.stringify(MODE_META).replace(/</g, '\\u003c');
  const regMetaJson = JSON.stringify(REGISTER_META).replace(/</g, '\\u003c');
  const concreteJson = JSON.stringify(CONCRETE_MODES);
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
.app { display: grid; grid-template-columns: 268px 1fr; min-height: 100vh; }
.rail { background: var(--surface); border-right: 1px solid var(--line); display: flex; flex-direction: column; height: 100vh; position: sticky; top: 0; transition: background-color var(--dur-base) var(--ease-out); }
.rail-head { padding: 14px 16px 10px; display: flex; align-items: center; justify-content: space-between; }
.brand { display: flex; align-items: center; gap: 8px; font-weight: 600; font-size: 14.5px; letter-spacing: -0.015em; }
.brand-dot { width: 8px; height: 8px; border-radius: 2px; background: var(--accent); }
.nav-wrap { padding: 4px 12px 10px; border-bottom: 1px solid var(--line); }
.nav-tabs { width: 100%; display: grid; grid-template-columns: repeat(3, 1fr); }
.nav-tab { appearance: none; border: 0; background: transparent; color: var(--muted); font-family: inherit; font-size: 12.5px; font-weight: 500; padding: 5px 4px; border-radius: 4px; cursor: pointer; transition: color var(--dur-fast) var(--ease-out); }
.nav-tab.is-active { color: var(--ink); }
.rail-list { flex: 1; overflow-y: auto; padding: 10px 10px 12px; display: flex; flex-direction: column; gap: 3px; }
.work-item {
  position: relative;
  appearance: none;
  border: 0;
  background: transparent;
  text-align: left;
  width: 100%;
  padding: 9px 11px 9px 14px;
  border-radius: 6px;
  cursor: pointer;
  color: var(--ink);
  font-family: inherit;
  transition: background-color var(--dur-fast) var(--ease-out), box-shadow var(--dur-fast) var(--ease-out), transform var(--dur-micro) var(--ease-press);
}
.work-item::before {
  content: "";
  position: absolute;
  left: 4px;
  top: 10px;
  bottom: 10px;
  width: 2.5px;
  border-radius: 2px;
  background: var(--work-accent, var(--accent));
  opacity: 0;
  transform: scaleY(0.4);
  transition: opacity var(--dur-fast) var(--ease-out), transform var(--dur-fast) var(--ease-spring);
}
.work-item:active { transform: scale(0.985); }
.work-item:hover { background: rgba(128, 128, 128, 0.08); }
.work-item.is-active {
  background: var(--canvas);
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.06), 0 0 0 0.5px var(--line);
}
.work-item.is-active::before { opacity: 1; transform: scaleY(1); }
.work-title { font-size: 13px; font-weight: 500; line-height: 1.4; color: var(--ink); }
.work-item.is-active .work-title { font-weight: 600; }
.work-meta { margin-top: 4px; font-size: 11px; color: var(--muted); display: flex; justify-content: space-between; align-items: center; gap: 6px; }
.work-reg { display: inline-flex; align-items: center; gap: 5px; }
.work-pip { width: 6px; height: 6px; border-radius: 2px; background: var(--work-accent, var(--accent)); flex-shrink: 0; }
.rail-foot { padding: 11px 14px; border-top: 1px solid var(--line); font-size: 12px; color: var(--muted); display: flex; justify-content: space-between; align-items: center; gap: 8px; }

.stage { display: flex; flex-direction: column; min-width: 0; height: 100vh; }
.stage-bar { height: 50px; padding: 0 20px; border-bottom: 1px solid var(--line); background: var(--bg); display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-shrink: 0; position: relative; }
.stage-title-wrap { display: flex; align-items: center; gap: 9px; min-width: 0; }
.stage-accent-pip { width: 8px; height: 8px; border-radius: 2px; background: var(--accent); flex-shrink: 0; transition: background-color var(--dur-base) var(--ease-out); }
.stage-title { font-family: var(--font-display); font-size: 16px; font-weight: 600; letter-spacing: -0.01em; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.stage-actions { display: flex; gap: 8px; align-items: center; position: relative; flex-shrink: 0; }
.stage-body { flex: 1; overflow: auto; position: relative; }
.preview-frame { width: 100%; height: 100%; border: 0; display: block; background: var(--bg); opacity: 0; transition: opacity var(--dur-fast) var(--ease-out); }
.preview-frame.is-ready { opacity: 1; }

/* Export / Actions Popover */
.pop-menu {
  position: absolute; top: calc(100% + 8px); right: 0; z-index: 60; width: 224px;
  padding: 6px; background: var(--canvas); border: 1px solid var(--line-strong);
  border-radius: var(--radius); box-shadow: 0 14px 36px rgba(0,0,0,0.14);
  transform-origin: top right; opacity: 0; transform: translateY(-6px) scale(0.96);
  visibility: hidden; pointer-events: none;
  transition: opacity var(--dur-fast) var(--ease-out), transform var(--dur-fast) var(--ease-spring), visibility 0s linear var(--dur-fast);
}
.pop-menu.is-open { opacity: 1; transform: translateY(0) scale(1); visibility: visible; pointer-events: auto; transition: opacity var(--dur-fast) var(--ease-out), transform var(--dur-fast) var(--ease-spring), visibility 0s; }
.pop-item {
  appearance: none; border: 0; background: transparent; width: 100%; text-align: left;
  padding: 8px 10px; border-radius: 4px; font-family: inherit; font-size: 13px; color: var(--ink-soft);
  cursor: pointer; display: flex; justify-content: space-between; align-items: center;
  transition: background-color var(--dur-micro) ease, color var(--dur-micro) ease;
}
.pop-item:hover { background: var(--surface); color: var(--ink); }
.pop-sep { height: 1px; background: var(--line); margin: 5px 4px; }

/* 1:1 Live Direction Filmstrip (Shown naturally for unlocked works; folds away on lock!) */
.dir-strip-wrap {
  border-bottom: 1px solid var(--line);
  background: var(--surface);
}
.dir-strip {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  padding: 7px 20px;
}
.dir-strip-left { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; }
.dir-hint { font-size: 12px; color: var(--muted); }
.dir-strip-right { display: flex; align-items: center; gap: 7px; }
.dir-kbd { font-family: var(--font-mono); font-size: 10.5px; opacity: 0.55; margin-right: 4px; }

/* 3-Direction Structural Tasting Grid (1240px Desktop Viewport Scaled Cleanly!) */
.tasting-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 14px; padding: 14px; height: 100%; min-height: 560px; background: var(--bg); animation: studioEnter var(--dur-base) var(--ease-spring); }
.tasting-col { display: flex; flex-direction: column; border: 1px solid var(--line); border-radius: var(--radius); overflow: hidden; background: var(--canvas); min-width: 0; }
.tasting-head { padding: 10px 12px; border-bottom: 1px solid var(--line); background: var(--surface); display: flex; flex-direction: column; gap: 6px; }
.tasting-head-top { display: flex; justify-content: space-between; align-items: center; gap: 8px; }
.tasting-head-title { font-size: 13.5px; font-weight: 600; color: var(--ink); }
.tasting-head-sub { font-size: 11.5px; color: var(--muted); line-height: 1.4; }
.tasting-viewport { flex: 1; position: relative; overflow: hidden; background: var(--bg); }
.tasting-frame { position: absolute; top: 0; left: 0; width: 1240px; height: 2200px; border: 0; transform-origin: top left; }

.panel { max-width: 820px; margin: 0 auto; padding: 20px 28px 112px; animation: studioEnter var(--dur-base) var(--ease-spring); }
@keyframes studioEnter { from { opacity: 0; transform: translate3d(0, 8px, 0); } to { opacity: 1; transform: translate3d(0, 0, 0); } }
.panel-head { display: flex; align-items: baseline; justify-content: space-between; gap: 12px; margin-bottom: 5px; }
.panel h2 { margin: 0; font-family: var(--font-display); font-size: 22px; font-weight: 600; }
.save-pulse { font-size: 12.5px; color: var(--ok); opacity: 0; transform: translateY(2px); transition: opacity var(--dur-fast) var(--ease-out), transform var(--dur-fast) var(--ease-spring); }
.save-pulse.is-show { opacity: 1; transform: translateY(0); }
.panel-desc { margin: 0 0 14px; color: var(--muted); font-size: 13.5px; }
.set-group { padding: 14px 0; border-top: 1px solid var(--line); }
.set-group h3 { margin: 0 0 8px; font-size: 14.5px; font-weight: 600; }
.mode-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: 9px; }
.mode-card { border: 1px solid var(--line); background: var(--canvas); border-radius: 6px; padding: 10px 12px; cursor: pointer; text-align: left; font-family: inherit; color: var(--ink); transition: border-color var(--dur-fast) var(--ease-out), background-color var(--dur-fast) var(--ease-out), transform var(--dur-micro) var(--ease-press); }
.mode-card:hover { border-color: var(--line-strong); }
.mode-card.is-selected { border-color: var(--accent); background: var(--accent-soft); }
.mode-card-name { font-weight: 600; font-size: 13.5px; display: flex; justify-content: space-between; align-items: center; gap: 6px; }
.mode-card-desc { margin-top: 5px; font-size: 12px; color: var(--muted); line-height: 1.5; }
.swatch-row { display: grid; grid-template-columns: repeat(auto-fill, minmax(168px, 1fr)); gap: 8px; }
.swatch-card { appearance: none; border: 1px solid var(--line); background: var(--canvas); border-radius: 6px; padding: 10px 12px; cursor: pointer; text-align: left; font-family: inherit; color: var(--ink); display: flex; align-items: center; gap: 9px; box-shadow: 0 1px 2px rgba(0, 0, 0, 0.02); transition: border-color var(--dur-fast) ease, background-color var(--dur-fast) ease, transform var(--dur-micro) var(--ease-press); }
.swatch-card:active { transform: scale(0.975); }
.swatch-card:hover { border-color: var(--line-strong); }
.swatch-card.is-selected { border-color: var(--accent); background: var(--accent-soft); font-weight: 500; }
.swatch-dot { width: 26px; height: 22px; border-radius: 4px; border: 1px solid rgba(128,128,128,0.28); flex-shrink: 0; position: relative; overflow: hidden; display: flex; flex-direction: column; justify-content: space-between; padding: 3px; }
.swatch-dot::before { content: ""; display: block; width: 12px; height: 2.5px; border-radius: 1px; background: var(--chip-ink, rgba(20,20,20,0.65)); }
.swatch-dot::after { content: ""; position: absolute; right: 0; bottom: 0; width: 9px; height: 9px; background: var(--chip-accent); }
.cap-list { display: grid; grid-template-columns: repeat(auto-fill, minmax(210px, 1fr)); gap: 8px; margin-top: 12px; }
.cap-item { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 9px 12px; background: var(--canvas); border: 1px solid var(--line); border-radius: 5px; font-size: 13px; cursor: pointer; }
.cap-item input { accent-color: var(--accent); width: 16px; height: 16px; }
.scope-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(195px, 1fr)); gap: 8px; margin-top: 10px; }
.scope-row { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 7px 10px; background: var(--canvas); border: 1px solid var(--line); border-radius: 5px; font-size: 12.5px; }
.scope-row select { border: 1px solid var(--line); background: var(--bg); color: var(--ink); font-family: inherit; font-size: 12px; padding: 3px 6px; border-radius: 4px; }
.taste-input-row { display: flex; gap: 8px; margin-top: 10px; }
.text-input { flex: 1; border: 1px solid var(--line-strong); background: var(--canvas); color: var(--ink); font-family: inherit; font-size: 13px; padding: 7px 10px; border-radius: 5px; }
.text-input:focus { outline: none; border-color: var(--accent); }
.taste-list { display: grid; gap: 6px; margin-top: 10px; }
.taste-item { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 7px 10px; background: var(--canvas); border: 1px solid var(--line); border-radius: 5px; font-size: 12.5px; }
.field label { display: block; font-size: 12.5px; font-weight: 500; color: var(--ink-soft); margin-bottom: 6px; }
.field textarea { width: 100%; border: 1px solid var(--line-strong); background: var(--canvas); color: var(--ink); font-family: var(--font-mono); font-size: 12.5px; min-height: 220px; line-height: 1.55; padding: 12px; border-radius: 5px; }
.field textarea:focus { outline: none; border-color: var(--accent); }
.btn { appearance: none; border: 1px solid var(--line); background: var(--canvas); color: var(--ink-soft); font-family: inherit; font-size: 12.5px; font-weight: 500; padding: 5px 11px; border-radius: 5px; cursor: pointer; white-space: nowrap; transition: border-color var(--dur-micro) ease, background-color var(--dur-fast) ease, color var(--dur-micro) ease, transform var(--dur-micro) var(--ease-press); }
.btn:hover { border-color: var(--line-strong); color: var(--ink); }
.btn[aria-pressed="true"], .btn[aria-expanded="true"] { border-color: var(--accent); background: var(--accent-soft); color: var(--ink); }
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
@media (max-width: 960px) {
  .tasting-grid { grid-template-columns: 1fr; height: auto; }
  .tasting-col { min-height: 440px; }
}
@media (max-width: 820px) {
  .app { grid-template-columns: 1fr; }
  .rail { height: auto; position: static; }
  .stage { height: 78vh; }
}
@media (max-width: 480px) {
  .btn, .work-item, .mode-card, .swatch-card { min-height: 44px; }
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
      <div class="stage-title-wrap">
        <span class="stage-accent-pip" id="stageAccentPip" aria-hidden="true"></span>
        <div class="stage-title" id="stageTitle">SkyShow</div>
      </div>
      <div class="stage-actions" id="stageActions">
        <button type="button" class="btn" id="layoutPillBtn" aria-expanded="false" style="display:none;">切换版式 ▾</button>
        <button type="button" class="btn" id="exportToggleBtn" aria-expanded="false" style="display:none;">导出 ▾</button>
        <div class="pop-menu" id="exportMenu" role="menu">
          <button type="button" class="pop-item" data-exp="html"><span>离线单文件 HTML</span><span class="pill">秒出</span></button>
          <button type="button" class="pop-item" data-exp="pptx"><span>可编辑 PPTX</span><span class="pill pill-accent">16:9</span></button>
          <button type="button" class="pop-item" data-exp="png"><span>高清图片 PNG</span><span class="pill">2x</span></button>
          <button type="button" class="pop-item" data-exp="pdf"><span>矢量长页 PDF</span><span class="pill">印刷</span></button>
          <button type="button" class="pop-item" data-exp="deck-pdf"><span>16:9 幻灯片 PDF</span><span class="pill">演示</span></button>
          <button type="button" class="pop-item" data-exp="md"><span>文字摘要 Markdown</span></button>
          <div class="pop-sep"></div>
          <button type="button" class="pop-item" data-exp="audit"><span>运行视觉与对比度体检</span></button>
        </div>
        <a class="btn" id="openNewTabBtn" href="#" target="_blank" style="text-decoration:none;display:none;">新窗口打开</a>
      </div>
    </header>
    <div class="sky-collapse is-closed dir-strip-wrap" id="dirStripWrap">
      <div class="sky-collapse-inner">
        <div class="dir-strip">
          <div class="dir-strip-left">
            <div class="sky-seg" id="dirSeg">
              <span class="sky-seg-thumb" data-seg-thumb aria-hidden="true"></span>
              <button type="button" class="nav-tab is-active" style="padding:4px 11px;" data-dir-pick="monograph-editorial"><span class="dir-kbd">1</span>博物社论</button>
              <button type="button" class="nav-tab" style="padding:4px 11px;" data-dir-pick="broadsheet-swiss"><span class="dir-kbd">2</span>瑞士双栏</button>
              <button type="button" class="nav-tab" style="padding:4px 11px;" data-dir-pick="cockpit-rams"><span class="dir-kbd">3</span>仪表展台</button>
            </div>
            <span class="dir-hint" id="dirHint">单栏纵深叙事：先给判断，再逐屏展开</span>
          </div>
          <div class="dir-strip-right">
            <button type="button" class="btn" id="tastingBtn" aria-pressed="false">并排同看</button>
            <button type="button" class="btn btn-primary" id="lockDirBtn">就用这版 ✓</button>
          </div>
        </div>
      </div>
    </div>
    <section class="stage-body" id="stageBody"></section>
  </main>
</div>
<div class="toast" id="toast"></div>

<script>
const MODE_META = ${modeMetaJson};
const REGISTER_META = ${regMetaJson};
const CONCRETE_MODES = ${concreteJson};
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
const DIRECTIONS = [
  { id: 'monograph-editorial', short: '社论长卷', title: '方向 A · 博物社论', sub: '单栏纵深叙事：先给判断，再逐屏展开 · 东方静奢', layout: 'monograph', reg: 'editorial', theme: 'light' },
  { id: 'broadsheet-swiss', short: '瑞士双栏', title: '方向 B · 瑞士双栏', sub: '左栏粘性锁结论与目录 × 右屏直出主图 · 瑞士网格', layout: 'broadsheet', reg: 'swiss', theme: 'light' },
  { id: 'cockpit-rams', short: '仪表展台', title: '方向 C · 仪表展台', sub: '翻转阅读动线：互动主角顶置首屏 C 位 · 精密仪器', layout: 'cockpit', reg: 'rams', theme: 'dark' },
];
let state = { tab: 'works', works: [], config: null, feedback: [], activeWorkId: null, showAdvanced: false, tasting: false, stripManualOpen: false, previewDirId: null, composeKind: 'manuscript' };

function toast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.classList.add('is-show');
  clearTimeout(el._t);
  el._t = setTimeout(() => el.classList.remove('is-show'), 2800);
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

function setExportOpen(open) {
  const menu = document.getElementById('exportMenu');
  const btn = document.getElementById('exportToggleBtn');
  menu.classList.toggle('is-open', open);
  btn.setAttribute('aria-expanded', open ? 'true' : 'false');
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
    const regAccent = REGISTER_ACCENT[w.register] || REGISTER_ACCENT.editorial;
    btn.style.setProperty('--work-accent', regAccent);
    const modeLabel = (MODE_META[w.mode] && MODE_META[w.mode].short) || w.mode || '作品';
    const regLabel = REGISTER_META[w.register]?.short || w.register || '';
    btn.innerHTML = '<div class="work-title">' + escapeHtml(w.title) + '</div>' +
      '<div class="work-meta"><span>' + escapeHtml(modeLabel) + '</span><span class="work-reg"><i class="work-pip"></i>' + escapeHtml(regLabel) + '</span></div>';
    btn.onclick = () => { state.tab = 'works'; state.tasting = false; state.stripManualOpen = false; state.previewDirId = null; state.activeWorkId = w.id; syncTabs(true); renderRail(); renderStage(); };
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

function getActiveDirMeta(w) {
  if (state.previewDirId) return DIRECTIONS.find(d => d.id === state.previewDirId) || DIRECTIONS[0];
  if (w?.layout === 'broadsheet') return DIRECTIONS[1];
  if (w?.layout === 'cockpit') return DIRECTIONS[2];
  return DIRECTIONS[0];
}

function renderStage() {
  const body = document.getElementById('stageBody');
  const titleEl = document.getElementById('stageTitle');
  const openBtn = document.getElementById('openNewTabBtn');
  const layoutPill = document.getElementById('layoutPillBtn');
  const stripWrap = document.getElementById('dirStripWrap');
  const tastingBtn = document.getElementById('tastingBtn');
  const exportBtn = document.getElementById('exportToggleBtn');
  setExportOpen(false);

  if (state.tab === 'works') {
    const w = state.works.find(x => x.id === state.activeWorkId);
    if (!w) {
      titleEl.textContent = 'SkyShow';
      openBtn.style.display = layoutPill.style.display = exportBtn.style.display = 'none';
      stripWrap.classList.add('is-closed');
      body.innerHTML = '<div class="panel"><h2>开始你的第一个交互页</h2><p class="panel-desc">点左下角「+ 新建」，或直接在对话里让 AI 为你生成。</p></div>';
      return;
    }
    titleEl.textContent = w.title;
    const pip = document.getElementById('stageAccentPip');
    if (pip) pip.style.background = REGISTER_ACCENT[w.register] || REGISTER_ACCENT.editorial;
    const canPickDir = Boolean(w.hasSource || w.srcPath);
    const activeDir = getActiveDirMeta(w);
    const pinnedLayout = state.config?.defaultLayout && state.config.defaultLayout !== 'auto';
    const shouldShowStrip = canPickDir && (state.stripManualOpen || state.tasting || (!w.directionLocked && !pinnedLayout));

    openBtn.style.display = exportBtn.style.display = 'inline-flex';
    layoutPill.style.display = canPickDir ? 'inline-flex' : 'none';
    layoutPill.textContent = activeDir.short + ' ▾';
    layoutPill.setAttribute('aria-expanded', shouldShowStrip ? 'true' : 'false');
    stripWrap.classList.toggle('is-closed', !shouldShowStrip);
    tastingBtn.setAttribute('aria-pressed', state.tasting ? 'true' : 'false');
    tastingBtn.textContent = state.tasting ? '返回 1:1 大图' : '并排同看';

    document.querySelectorAll('[data-dir-pick]').forEach(b => b.classList.toggle('is-active', b.dataset.dirPick === activeDir.id));
    const liveRegName = state.previewDirId ? (REGISTER_META[activeDir.reg]?.short || '') : (REGISTER_META[w.register]?.short || '');
    const hintBase = activeDir.sub.split(' · ')[0];
    document.getElementById('dirHint').textContent = liveRegName ? (hintBase + ' · 当前气质：' + liveRegName) : activeDir.sub;
    if (shouldShowStrip) requestAnimationFrame(() => syncSeg(document.getElementById('dirSeg'), true));

    const standaloneUrl = state.previewDirId
      ? '/works/' + encodeURIComponent(w.id) + '.tasting/' + encodeURIComponent(state.previewDirId) + '.html?v=' + Date.now()
      : '/works/' + encodeURIComponent(w.id) + '.html?v=' + Date.now();
    const embedUrl = standaloneUrl + '&embed=studio';
    openBtn.href = standaloneUrl;

    if (state.tasting) {
      body.innerHTML = '<div class="tasting-grid">' + DIRECTIONS.map(d => {
        const srcStandalone = '/works/' + encodeURIComponent(w.id) + '.tasting/' + d.id + '.html?v=' + Date.now();
        const srcEmbed = srcStandalone + '&embed=studio';
        return '<div class="tasting-col">' +
          '<div class="tasting-head">' +
            '<div class="tasting-head-top"><span class="tasting-head-title">' + d.title + '</span>' +
              '<div style="display:flex;gap:5px;">' +
                '<a class="btn btn-ghost" href="' + srcStandalone + '" target="_blank" style="padding:2px 7px;font-size:11.5px;text-decoration:none;">看大图</a>' +
                '<button type="button" class="btn btn-primary" data-adopt-layout="' + d.layout + '" data-adopt-reg="' + d.reg + '" data-adopt-theme="' + d.theme + '" style="padding:3px 9px;font-size:11.5px;">采用此方案</button>' +
              '</div></div>' +
            '<div class="tasting-head-sub">' + d.sub + '</div></div>' +
          '<div class="tasting-viewport" data-tasting-vp><iframe class="tasting-frame" src="' + srcEmbed + '" title="' + d.title + '"></iframe></div></div>';
      }).join('') + '</div>';

      const fitTasting = () => {
        body.querySelectorAll('[data-tasting-vp]').forEach(vp => {
          const fr = vp.querySelector('iframe');
          if (!fr) return;
          const scale = Math.max(0.24, vp.clientWidth / 1240);
          fr.style.transform = 'scale(' + scale.toFixed(4) + ')';
          fr.style.height = Math.ceil(vp.clientHeight / scale) + 'px';
        });
      };
      requestAnimationFrame(fitTasting);
      window.addEventListener('resize', fitTasting, { passive: true });

      body.querySelectorAll('[data-adopt-reg]').forEach(btn => {
        btn.onclick = async () => {
          const res = await fetch('/api/apply-style', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              workId: w.id,
              layout: btn.dataset.adoptLayout,
              register: btn.dataset.adoptReg,
              theme: btn.dataset.adoptTheme,
              lock: true,
            }),
          }).then(r => r.json());
          if (res.ok) {
            state.tasting = false;
            state.stripManualOpen = false;
            state.previewDirId = null;
            toast('已锁定该版式与气质');
            await fetchAll();
          }
        };
      });
      return;
    }

    body.innerHTML = '<iframe class="preview-frame" id="previewFrame" src="' + embedUrl + '" title="' + escapeHtml(w.title) + '"></iframe>';
    const fr = document.getElementById('previewFrame');
    fr.addEventListener('load', () => fr.classList.add('is-ready'));
    return;
  }

  const pipReset = document.getElementById('stageAccentPip');
  if (pipReset) pipReset.style.background = 'var(--accent)';
  openBtn.style.display = layoutPill.style.display = exportBtn.style.display = 'none';
  stripWrap.classList.add('is-closed');

  if (state.tab === 'settings') {
    titleEl.textContent = '偏好设置';
    const cfg = state.config || {};
    const caps = cfg.enabledCapabilities || {};
    const usage = cfg.modeUsage || {};
    const scoped = cfg.modeRegisters || {};
    const notes = cfg.tasteNotes || [];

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
      { id: 'auto', name: '自动按题材', bg: 'linear-gradient(135deg,#F3EDE0 50%,#181B21 50%)', ink: '#1E3BA5', accent: '#B5531A' },
      { id: 'roastery', name: '烘焙工坊', bg: '#EFE5D4', ink: '#3B261C', accent: '#B5531A' },
      { id: 'atelier', name: '产品室', bg: '#E6ECEA', ink: '#1E2A28', accent: '#1A5C61' },
      { id: 'press', name: '典藏专刊', bg: '#F0EDE2', ink: '#141518', accent: '#B83025' },
      { id: 'editorial', name: '东方静奢', bg: '#EFEBE1', ink: '#2B2822', accent: '#1E3BA5' },
      { id: 'swiss', name: '瑞士网格', bg: 'repeating-linear-gradient(90deg,#FFFFFF 0 7px,#ECEEF4 7px 8px)', ink: '#0A0A0C', accent: '#002FA7' },
      { id: 'rams', name: '精密仪器', bg: '#181C22', ink: '#E6E9EF', accent: '#E08A2E' },
      { id: 'daylight', name: '纯净原生', bg: '#F2F4F8', ink: '#1D1D1F', accent: '#0066CC' },
    ];
    const swatchHtml = swatches.map(s =>
      '<button type="button" class="swatch-card' + (cfg.defaultRegister === s.id ? ' is-selected' : '') + '" data-pick-reg="' + s.id + '">' +
        '<span class="swatch-dot" style="background:' + s.bg + ';--chip-ink:' + s.ink + ';--chip-accent:' + s.accent + ';"></span>' +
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

    const regSelectOpts = (cur) => ['auto', 'roastery', 'atelier', 'press', 'editorial', 'swiss', 'rams', 'daylight'].map(r =>
      '<option value="' + r + '"' + (cur === r ? ' selected' : '') + '>' + escapeHtml(REGISTER_META[r].short) + '</option>'
    ).join('');
    const scopeHtml = CONCRETE_MODES.map(m =>
      '<div class="scope-row"><span>' + escapeHtml(MODE_META[m].short) + '</span><select data-scope-reg="' + m + '">' + regSelectOpts(scoped[m] || 'auto') + '</select></div>'
    ).join('');

    const tasteHtml = notes.map(n =>
      '<div class="taste-item"><span><span class="pill" style="margin-right:6px;">' + escapeHtml(n.scope === 'global' ? '全局' : (MODE_META[n.scope]?.short || n.scope)) + '</span>' + escapeHtml(n.text) + '</span>' +
      '<button type="button" class="btn btn-ghost" data-del-taste="' + escapeHtml(n.id) + '" style="padding:2px 6px;font-size:11.5px;">移除</button></div>'
    ).join('');

    body.innerHTML = '<div class="panel">' +
      '<div class="panel-head"><h2>你的默认工作方式</h2><span class="save-pulse" id="savePulse">✓ 已自动生效</span></div>' +
      '<p class="panel-desc">点选即刻生效，所有接入的 AI 工具都会优先按你喜欢的形态和气质生成页面，并自动避免连续撞脸。</p>' +
      '<div class="set-group"><h3>优先用哪种方式为你呈现？</h3><div class="mode-grid">' + modeCards + '</div></div>' +
      '<div class="set-group"><h3>默认视觉气质</h3><div class="swatch-row">' + swatchHtml + '</div>' +
        '<div style="margin-top:16px;display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:12px;">' +
          '<span style="font-size:13.5px;color:var(--ink-soft);">明暗外观</span>' +
          '<div class="sky-seg" id="themeSeg">' +
            '<span class="sky-seg-thumb" data-seg-thumb aria-hidden="true"></span>' +
            '<button type="button" class="nav-tab' + (cfg.defaultTheme === 'light' ? ' is-active' : '') + '" style="padding:5px 12px;" data-pick-theme="light">浅色纸面</button>' +
            '<button type="button" class="nav-tab' + (cfg.defaultTheme === 'dark' ? ' is-active' : '') + '" style="padding:5px 12px;" data-pick-theme="dark">深色仪器</button>' +
            '<button type="button" class="nav-tab' + (cfg.defaultTheme === 'system' ? ' is-active' : '') + '" style="padding:5px 12px;" data-pick-theme="system">按题材自动</button>' +
          '</div></div>' +
        '<div style="margin-top:12px;display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:12px;">' +
          '<span style="font-size:13.5px;color:var(--ink-soft);">AI 触发时机（插件规则自动同步）</span>' +
          '<div class="sky-seg" id="trigSeg">' +
            '<span class="sky-seg-thumb" data-seg-thumb aria-hidden="true"></span>' +
            '<button type="button" class="nav-tab' + (cfg.triggerPolicy !== 'explicit' ? ' is-active' : '') + '" style="padding:5px 12px;" data-pick-trig="proactive">安静主动直出（推荐）</button>' +
            '<button type="button" class="nav-tab' + (cfg.triggerPolicy === 'explicit' ? ' is-active' : '') + '" style="padding:5px 12px;" data-pick-trig="explicit">仅唤醒词触发</button>' +
          '</div></div></div>' +
      '<div class="set-group">' +
        '<button type="button" class="btn btn-ghost" id="toggleAdvBtn" style="padding-left:0;">' + (state.showAdvanced ? '▾ 收起更多细节' : '▸ 更多细节（分场景风格、品味笔记与高级开关）') + '</button>' +
        '<div class="sky-collapse' + (state.showAdvanced ? '' : ' is-closed') + '" id="advCollapse"><div class="sky-collapse-inner">' +
          '<div style="margin-top:14px;font-size:13px;font-weight:600;">按场景分别固定气质</div>' +
          '<div class="scope-grid">' + scopeHtml + '</div>' +
          '<div style="margin-top:16px;font-size:13px;font-weight:600;">我的品味笔记（AI 动笔前会自动参考）</div>' +
          '<div class="taste-input-row"><input class="text-input" id="tasteInput" placeholder="例如：方案类保持宣纸浅色，数字突出对齐…" /><button type="button" class="btn" id="addTasteBtn">记下来</button></div>' +
          '<div class="taste-list" id="tasteList">' + tasteHtml + '</div>' +
          '<div style="margin-top:16px;font-size:13px;font-weight:600;">习惯与模块开关</div>' +
          '<div class="cap-list">' +
            '<label class="cap-item"><span>自动学习我的常用模式</span><input type="checkbox" id="cfgAutoLearn" ' + (cfg.autoLearnPriority !== false ? 'checked' : '') + ' /></label>' +
            capHtml +
          '</div>' +
          '<div style="margin-top:14px;display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;font-size:13px;color:var(--ink-soft);">' +
            '<span>回传 AI 习惯</span>' +
            '<div class="sky-seg" id="respSeg"><span class="sky-seg-thumb" data-seg-thumb aria-hidden="true"></span>' +
              '<button type="button" class="nav-tab' + (cfg.respondMode !== 'copy_only' ? ' is-active' : '') + '" style="padding:4px 10px;" data-pick-resp="bridge_first">优先直连，离线复制</button>' +
              '<button type="button" class="nav-tab' + (cfg.respondMode === 'copy_only' ? ' is-active' : '') + '" style="padding:4px 10px;" data-pick-resp="copy_only">仅复制文本</button>' +
            '</div></div>' +
        '</div></div></div></div>';

    requestAnimationFrame(() => {
      syncSeg(document.getElementById('themeSeg'), false);
      syncSeg(document.getElementById('trigSeg'), false);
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
    body.querySelectorAll('[data-pick-trig]').forEach(btn => {
      btn.onclick = () => {
        body.querySelectorAll('[data-pick-trig]').forEach(x => x.classList.toggle('is-active', x === btn));
        syncSeg(document.getElementById('trigSeg'), true);
        autoSavePatch({ triggerPolicy: btn.dataset.pickTrig });
      };
    });
    body.querySelectorAll('[data-pick-resp]').forEach(btn => {
      btn.onclick = () => {
        body.querySelectorAll('[data-pick-resp]').forEach(x => x.classList.toggle('is-active', x === btn));
        syncSeg(document.getElementById('respSeg'), true);
        autoSavePatch({ respondMode: btn.dataset.pickResp });
      };
    });
    body.querySelectorAll('[data-scope-reg]').forEach(sel => {
      sel.onchange = () => {
        const modeRegisters = {};
        body.querySelectorAll('[data-scope-reg]').forEach(s => { modeRegisters[s.dataset.scopeReg] = s.value; });
        autoSavePatch({ modeRegisters });
      };
    });
    document.getElementById('cfgAutoLearn').onchange = (e) => autoSavePatch({ autoLearnPriority: e.target.checked });
    body.querySelectorAll('[data-cap-key]').forEach(inp => {
      inp.onchange = () => {
        const enabledCapabilities = {};
        body.querySelectorAll('[data-cap-key]').forEach(i => { enabledCapabilities[i.dataset.capKey] = i.checked; });
        autoSavePatch({ enabledCapabilities });
      };
    });
    const addTaste = async () => {
      const inp = document.getElementById('tasteInput');
      const text = inp.value.trim();
      if (!text) return;
      const res = await fetch('/api/taste', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text, scope: 'global' }),
      }).then(r => r.json());
      state.config = res.config;
      renderStage();
      toast('已记入你的品味档案');
    };
    document.getElementById('addTasteBtn').onclick = addTaste;
    document.getElementById('tasteInput').addEventListener('keydown', (e) => { if (e.key === 'Enter') addTaste(); });
    body.querySelectorAll('[data-del-taste]').forEach(btn => {
      btn.onclick = async () => {
        const res = await fetch('/api/taste/' + encodeURIComponent(btn.dataset.delTaste), { method: 'DELETE' }).then(r => r.json());
        state.config = res.config;
        renderStage();
      };
    });
    document.getElementById('toggleAdvBtn').onclick = () => {
      state.showAdvanced = !state.showAdvanced;
      const c = document.getElementById('advCollapse');
      const b = document.getElementById('toggleAdvBtn');
      c.classList.toggle('is-closed', !state.showAdvanced);
      b.textContent = state.showAdvanced ? '▾ 收起更多细节' : '▸ 更多细节（分场景风格、品味笔记与高级开关）';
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
    const isScan = state.composeKind === 'scan';
    const sample = '---\\ntitle: 我的新想法\\nsubtitle: 用几行清晰的语义，几毫秒生成可交互页面\\nmode: auto\\nregister: auto\\n---\\n\\n:::verdict\\nlead: **把复杂想法压缩为一页能看懂、能调参、能拍板的活文档。**\\nhighlight: SkyShow 即时生成\\ntakeaways:\\n  - 自动沿用你的偏好风格\\n  - 单文件离线可发给任何人\\n:::\\n\\n:::ask id="next_step" title="接下来先推进哪一步？"\\n- 直接接入常用 AI 工具开始使用 (推荐)\\n- 定制专属品牌视觉风格\\n:::';
    body.innerHTML = '<div class="panel">' +
      '<div class="panel-head"><h2>新建交互作品</h2>' +
        '<div class="sky-seg" id="composeSeg"><span class="sky-seg-thumb" data-seg-thumb aria-hidden="true"></span>' +
          '<button type="button" class="nav-tab' + (!isScan ? ' is-active' : '') + '" style="padding:5px 12px;" data-compose-kind="manuscript">写语义源稿</button>' +
          '<button type="button" class="nav-tab' + (isScan ? ' is-active' : '') + '" style="padding:5px 12px;" data-compose-kind="scan">扫描本地项目</button>' +
        '</div></div>' +
      (!isScan
        ? '<p class="panel-desc">写下简短结构，几毫秒生成离线交互页。</p><div class="field"><label for="composeSrc">内容源稿</label><textarea id="composeSrc">' + escapeHtml(sample) + '</textarea></div>' +
          '<div style="margin-top:14px;display:flex;gap:10px;"><button type="button" class="btn btn-primary" id="compileNowBtn">生成并预览</button><span id="compileMsg" style="font-size:13px;color:var(--danger);align-self:center;"></span></div>'
        : '<p class="panel-desc">输入本地代码仓库路径，自动扫描模块依赖与循环风险，生成带真实行号引用的交互架构图。</p>' +
          '<div class="taste-input-row"><input class="text-input" id="scanPathInput" value="." placeholder="输入本地项目路径，例如 /Users/.../my-app" /><button type="button" class="btn btn-primary" id="scanNowBtn">扫描并生成</button></div>' +
          '<div id="compileMsg" style="margin-top:10px;font-size:13px;color:var(--muted);"></div>') +
      '</div>';

    requestAnimationFrame(() => syncSeg(document.getElementById('composeSeg'), false));
    body.querySelectorAll('[data-compose-kind]').forEach(btn => {
      btn.onclick = () => { state.composeKind = btn.dataset.composeKind; renderStage(); };
    });

    if (!isScan) {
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
    } else {
      document.getElementById('scanNowBtn').onclick = async () => {
        const repoPath = document.getElementById('scanPathInput').value.trim();
        if (!repoPath) return;
        document.getElementById('compileMsg').textContent = '正在扫描模块与依赖…';
        const res = await fetch('/api/scan', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ repoPath }),
        }).then(r => r.json());
        if (!res.ok) {
          document.getElementById('compileMsg').textContent = res.error || '扫描失败';
          return;
        }
        toast('已扫描 ' + res.nodeCount + ' 个模块、' + res.edgeCount + ' 条依赖');
        state.activeWorkId = res.work.id;
        state.tab = 'works';
        syncTabs(true);
        await fetchAll();
      };
    }
  }
}

document.querySelectorAll('.nav-tab[data-tab]').forEach(btn => {
  btn.onclick = () => { state.tab = btn.dataset.tab; state.tasting = false; state.stripManualOpen = false; syncTabs(true); renderRail(); renderStage(); };
});
document.getElementById('newComposeBtn').onclick = () => { state.tab = 'compose'; state.tasting = false; renderRail(); renderStage(); };
document.getElementById('layoutPillBtn').onclick = () => {
  const wrap = document.getElementById('dirStripWrap');
  const isClosed = wrap.classList.contains('is-closed');
  state.stripManualOpen = isClosed;
  if (!isClosed) state.tasting = false;
  renderStage();
};
document.getElementById('tastingBtn').onclick = () => { state.tasting = !state.tasting; state.stripManualOpen = true; renderStage(); };
document.querySelectorAll('[data-dir-pick]').forEach(btn => {
  btn.onclick = () => {
    state.previewDirId = btn.dataset.dirPick;
    state.tasting = false;
    state.stripManualOpen = true;
    renderStage();
  };
});
document.getElementById('lockDirBtn').onclick = async () => {
  const w = state.works.find(x => x.id === state.activeWorkId);
  if (!w) return;
  const d = getActiveDirMeta(w);
  const res = await fetch('/api/apply-style', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ workId: w.id, layout: d.layout, register: d.reg, theme: d.theme, lock: true }),
  }).then(r => r.json());
  if (res.ok) {
    state.tasting = false;
    state.stripManualOpen = false;
    state.previewDirId = null;
    toast('已锁定「' + d.short + '」版式，随时可点右上角胶囊切换');
    await fetchAll();
  }
};
document.addEventListener('keydown', (e) => {
  if (state.tab !== 'works') return;
  const tag = (e.target && e.target.tagName) || '';
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
  const wrap = document.getElementById('dirStripWrap');
  if (wrap.classList.contains('is-closed')) return;
  if (e.key === '1' || e.key === '2' || e.key === '3') {
    const picked = DIRECTIONS[Number(e.key) - 1];
    if (picked) {
      state.previewDirId = picked.id;
      state.tasting = false;
      state.stripManualOpen = true;
      renderStage();
    }
  }
});
document.getElementById('exportToggleBtn').onclick = (e) => {
  e.stopPropagation();
  const menu = document.getElementById('exportMenu');
  setExportOpen(!menu.classList.contains('is-open'));
};
document.addEventListener('click', (e) => {
  const menu = document.getElementById('exportMenu');
  const btn = document.getElementById('exportToggleBtn');
  if (menu.classList.contains('is-open') && !menu.contains(e.target) && e.target !== btn) setExportOpen(false);
});
document.querySelectorAll('[data-exp]').forEach(item => {
  item.onclick = async () => {
    setExportOpen(false);
    const fmt = item.dataset.exp;
    const wid = state.activeWorkId;
    if (!wid) return;
    if (fmt === 'html') {
      const a = document.createElement('a');
      a.href = '/works/' + encodeURIComponent(wid) + '.html';
      a.download = wid + '.html';
      a.click();
      toast('已开始下载离线单文件 HTML');
      return;
    }
    toast(fmt === 'audit' ? '正在执行真实浏览器设计体检…' : '正在生成导出文件…');
    const res = await fetch('/api/export', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ workId: wid, format: fmt }),
    }).then(r => r.json());
    if (!res.ok) { toast(res.error || '导出失败'); return; }
    if (fmt === 'audit') {
      const dl = res.report?.desktop?.designLint || {};
      toast(res.report?.ok ? ('体检通过 · 对比度 ' + dl.bodyContrast + ':1 · 零重叠') : '体检发现待修项，详情已记录');
    } else if (res.downloadUrl) {
      const a = document.createElement('a');
      a.href = res.downloadUrl;
      a.download = res.filename || '';
      a.click();
      toast('导出完成：' + res.filename);
    }
  };
});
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
  const extraSourceDirs = options.sourceDirs || [];

  const server = http.createServer(async (req, res) => {
    const u = new URL(req.url || '/', `http://${host}:${port}`);
    const pathname = decodeURIComponent(u.pathname);
    const corsOrigin = resolveCorsOrigin(req, pathname);
    if (corsOrigin === null) {
      sendJson(res, 403, { ok: false, error: 'Cross-origin access to local SkyShow Studio is forbidden.' });
      return;
    }

    if (req.method === 'OPTIONS') {
      sendJson(res, 204, {}, corsOrigin);
      return;
    }

    try {
      if (pathname === '/' && req.method === 'GET') {
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
        res.end(renderStudioHtml());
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

      if (pathname === '/api/taste' && req.method === 'POST') {
        const body = await readJsonBody(req);
        const updated = addTasteNote(body.text, body.scope || 'global');
        sendJson(res, 200, { ok: true, config: updated });
        return;
      }

      if (pathname.startsWith('/api/taste/') && req.method === 'DELETE') {
        const id = pathname.slice('/api/taste/'.length);
        const updated = removeTasteNote(id);
        sendJson(res, 200, { ok: true, config: updated });
        return;
      }

      if (pathname === '/api/ledger' && req.method === 'GET') {
        sendJson(res, 200, { ok: true, ledger: readLedger(20) });
        return;
      }

      if (pathname === '/api/works' && req.method === 'GET') {
        const works = listWorks().map((w) => {
          const { srcPath } = findWorkFiles(w.id, extraStaticDirs, extraSourceDirs);
          return { ...w, hasSource: Boolean(srcPath) };
        });
        sendJson(res, 200, { ok: true, works }, corsOrigin);
        return;
      }

      if (pathname.startsWith('/api/works/') && req.method === 'DELETE') {
        const workId = pathname.slice('/api/works/'.length).replace(/[^a-zA-Z0-9_-]/g, '');
        const r = deleteWork(workId);
        sendJson(res, 200, { ok: r.ok, works: r.works }, corsOrigin);
        return;
      }

      if (pathname.startsWith('/api/works/') && pathname.endsWith('/source') && req.method === 'GET') {
        const workId = pathname.slice('/api/works/'.length, -'/source'.length).replace(/[^a-zA-Z0-9_-]/g, '');
        const { srcPath } = findWorkFiles(workId, extraStaticDirs, extraSourceDirs);
        if (!srcPath) { sendJson(res, 404, { ok: false, error: 'Source not found' }, corsOrigin); return; }
        sendJson(res, 200, { ok: true, workId, source: fs.readFileSync(srcPath, 'utf8') }, corsOrigin);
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
        sendJson(res, 200, { ok: true, id: saved.id, receivedAt: saved.receivedAt }, corsOrigin);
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
        recordLedgerEntry({
          id: result.ir.id,
          title: result.ir.meta.title,
          mode: result.ir.style.mode,
          register: result.ir.style.register,
          theme: result.ir.style.theme,
          blockTypes: result.ir.blocks.map((b) => b.type),
        });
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

      if (pathname === '/api/scan' && req.method === 'POST') {
        const body = await readJsonBody(req);
        const targetDir = path.resolve(body.repoPath || '.');
        if (!fs.existsSync(targetDir)) {
          sendJson(res, 400, { ok: false, error: `目录不存在: ${body.repoPath}` });
          return;
        }
        const scanned = scanCodebase(targetDir);
        const actualPort = server.address()?.port || port;
        const result = compileManuscript(scanned.manuscript, {
          bridgeUrl: `http://${host}:${actualPort}/api/respond`,
        });
        const home = ensureHomeDir();
        const htmlPath = path.join(home, 'works', `${result.ir.id}.html`);
        const srcPath = path.join(home, 'works', `${result.ir.id}.skyshow.md`);
        fs.writeFileSync(htmlPath, result.html, 'utf8');
        fs.writeFileSync(srcPath, scanned.manuscript, 'utf8');
        recordLedgerEntry({
          id: result.ir.id,
          title: result.ir.meta.title,
          mode: result.ir.style.mode,
          register: result.ir.style.register,
          theme: result.ir.style.theme,
        });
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
          nodeCount: scanned.nodeCount,
          edgeCount: scanned.edgeCount,
          hasCycle: scanned.hasCycle,
        });
        return;
      }

      if (pathname === '/api/apply-style' && req.method === 'POST') {
        const body = await readJsonBody(req);
        const safeId = String(body.workId || '').replace(/[^a-zA-Z0-9_-]/g, '');
        const { work, htmlPath, srcPath } = findWorkFiles(safeId, extraStaticDirs, extraSourceDirs);
        if (!srcPath) {
          sendJson(res, 404, { ok: false, error: '未找到该作品源稿' });
          return;
        }
        const src = fs.readFileSync(srcPath, 'utf8');
        const parsed = parseManuscript(src);
        const patched = {
          frontmatter: {
            ...(parsed.frontmatter || {}),
            ...(body.layout ? { layout: body.layout } : {}),
            register: body.register,
            theme: body.theme,
          },
          blocks: parsed.blocks,
        };
        const actualPort = server.address()?.port || port;
        const resComp = compileManuscript(patched, {
          workId: safeId,
          baseDir: path.dirname(srcPath),
          bridgeUrl: `http://${host}:${actualPort}/api/respond`,
          disableLedger: true,
        });
        const targetHtml = htmlPath || path.join(ensureHomeDir(), 'works', `${safeId}.html`);
        fs.writeFileSync(targetHtml, resComp.html, 'utf8');
        recordLedgerEntry({
          id: safeId,
          title: resComp.ir.meta.title,
          mode: resComp.ir.style.mode,
          layout: resComp.ir.style.layout,
          register: body.register,
          theme: body.theme,
        });
        const updated = registerWork({
          ...(work || {}),
          id: safeId,
          title: resComp.ir.meta.title,
          mode: resComp.ir.style.mode,
          layout: resComp.ir.style.layout,
          register: body.register,
          theme: body.theme,
          directionLocked: body.lock !== false,
          htmlPath: targetHtml,
          srcPath,
        });
        sendJson(res, 200, { ok: true, work: updated });
        return;
      }

      if (pathname === '/api/export' && req.method === 'POST') {
        const body = await readJsonBody(req);
        const safeId = String(body.workId || '').replace(/[^a-zA-Z0-9_-]/g, '');
        const fmt = body.format || 'pdf';
        const { htmlPath, srcPath } = findWorkFiles(safeId, extraStaticDirs, extraSourceDirs);
        if (!htmlPath) {
          sendJson(res, 404, { ok: false, error: '未找到作品文件' });
          return;
        }
        const exportDir = path.join(ensureHomeDir(), 'exports');
        fs.mkdirSync(exportDir, { recursive: true });

        if (fmt === 'audit') {
          const report = await auditHtmlPage(htmlPath);
          sendJson(res, 200, { ok: true, report });
          return;
        }
        if (fmt === 'md') {
          if (!srcPath) { sendJson(res, 400, { ok: false, error: '该作品缺少源稿，无法生成摘要' }); return; }
          const ir = normalizeIR(parseManuscript(fs.readFileSync(srcPath, 'utf8')));
          const filename = `${safeId}.md`;
          fs.writeFileSync(path.join(exportDir, filename), exportMarkdownSummary(ir), 'utf8');
          sendJson(res, 200, { ok: true, filename, downloadUrl: `/exports/${encodeURIComponent(filename)}` });
          return;
        }
        if (fmt === 'pptx') {
          if (!srcPath) { sendJson(res, 400, { ok: false, error: '该作品缺少源稿，无法生成 PPTX' }); return; }
          const ir = normalizeIR(parseManuscript(fs.readFileSync(srcPath, 'utf8')));
          const filename = `${safeId}.pptx`;
          exportEditablePptx(ir, path.join(exportDir, filename));
          sendJson(res, 200, { ok: true, filename, downloadUrl: `/exports/${encodeURIComponent(filename)}` });
          return;
        }
        if (fmt === 'png') {
          const filename = `${safeId}.png`;
          const r = await exportPng(htmlPath, path.join(exportDir, filename), { fullPage: true });
          if (!r.available) { sendJson(res, 503, { ok: false, error: r.reason }); return; }
          sendJson(res, 200, { ok: true, filename, downloadUrl: `/exports/${encodeURIComponent(filename)}` });
          return;
        }
        if (fmt === 'pdf' || fmt === 'deck-pdf') {
          const filename = `${safeId}${fmt === 'deck-pdf' ? '-deck' : ''}.pdf`;
          const r = await exportPdf(htmlPath, path.join(exportDir, filename), { mode: fmt === 'deck-pdf' ? 'deck' : 'read' });
          if (!r.available) { sendJson(res, 503, { ok: false, error: r.reason }); return; }
          sendJson(res, 200, { ok: true, filename, downloadUrl: `/exports/${encodeURIComponent(filename)}` });
          return;
        }
        sendJson(res, 400, { ok: false, error: `不支持的导出格式: ${fmt}` });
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
          ledgerCount: readLedger(100).length,
        });
        return;
      }

      // Live 3-Direction Tasting Endpoint (/works/<id>.tasting/<dir>.html)
      const tastingMatch = pathname.match(/^\/works\/([a-zA-Z0-9_-]+)\.tasting\/([a-z0-9-]+)\.html$/);
      if (tastingMatch && req.method === 'GET') {
        const [, safeId, dirId] = tastingMatch;
        const { srcPath } = findWorkFiles(safeId, extraStaticDirs, extraSourceDirs);
        if (!srcPath) { sendJson(res, 404, { ok: false, error: 'Source not found' }); return; }
        const set = compileTastingSet(fs.readFileSync(srcPath, 'utf8'), { workId: `${safeId}_${dirId}`, baseDir: path.dirname(srcPath) });
        const picked = set.find((x) => x.id === dirId) || set[0];
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
        res.end(picked.html);
        return;
      }

      if (pathname.startsWith('/exports/') && req.method === 'GET') {
        const fname = path.basename(pathname);
        const fpath = path.join(ensureHomeDir(), 'exports', fname);
        if (fs.existsSync(fpath)) {
          const ext = path.extname(fname).toLowerCase();
          const mime =
            ext === '.pdf'
              ? 'application/pdf'
              : ext === '.pptx'
              ? 'application/vnd.openxmlformats-officedocument.presentationml.presentation'
              : ext === '.png'
              ? 'image/png'
              : 'text/markdown; charset=utf-8';
          res.writeHead(200, {
            'Content-Type': mime,
            'Content-Disposition': `attachment; filename="${fname}"`,
            'Cache-Control': 'no-store',
          });
          res.end(fs.readFileSync(fpath));
          return;
        }
      }

      if (pathname.startsWith('/works/') && pathname.endsWith('.html')) {
        const id = path.basename(pathname, '.html');
        const safeId = id.replace(/[^a-zA-Z0-9_-]/g, '');
        const { htmlPath } = findWorkFiles(safeId, extraStaticDirs, extraSourceDirs);
        if (htmlPath) {
          res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
          res.end(fs.readFileSync(htmlPath, 'utf8'));
          return;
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
