/**
 * Build single-file, zero-CDN, strict-CSP-compliant MCP App Shell HTML (`dist/app-shell.html`).
 * Bundles `@modelcontextprotocol/ext-apps/app-with-deps` + `zod` + `src/mcp-app/shell.js`
 * together with SkyShow's shared stylesheet, expr evaluator, iso3d engine, and client runtime.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import esbuild from 'esbuild';
import { buildStylesheet } from '../src/themes/stylesheets.mjs';
import { getClientExprSnippet } from '../src/core/expr.mjs';
import { getIso3DEngineSnippet } from '../src/runtime/iso3d.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

function buildShellCss() {
  return `
/* === SkyShow MCP App Native Adaptive Shell (aux_pane / global / inline) === */
:root {
  --shell-bg: var(--color-background-primary, var(--bg));
  --shell-surface: var(--color-background-secondary, var(--surface));
  --shell-border: var(--color-border-primary, var(--line));
}
html, body { height: 100%; margin: 0; overflow: hidden; }
body { background: var(--bg); color: var(--ink); font-family: var(--font-sans); }

.shell-app {
  display: grid;
  grid-template-columns: 256px minmax(0, 1fr);
  height: 100vh;
  width: 100%;
  overflow: hidden;
}
/* Narrow Side Pane (<920px): ZERO left sidebar! 100% width goes to the interactive canvas! */
@media (max-width: 919px) {
  .shell-app { grid-template-columns: minmax(0, 1fr); }
  .shell-rail { display: none !important; }
  .shell-narrow-only { display: flex !important; }
}
.shell-narrow-only { display: none; }
.shell-back-btn {
  appearance: none; border: 0; background: transparent; color: var(--ink);
  font-family: inherit; font-size: 13px; font-weight: 600; padding: 4px 8px;
  border-radius: 5px; cursor: pointer; display: none; align-items: center; gap: 5px;
  transition: background-color var(--dur-micro) ease;
}
.shell-back-btn:hover { background: var(--surface); }
/* Inline Chat Card Surface: whisper-thin chrome + auto-height flow */
:root[data-surface="inline"],
:root[data-surface="inline"] body { height: auto; overflow: visible; }
:root[data-surface="inline"] .shell-app { display: block; height: auto; overflow: visible; }
:root[data-surface="inline"] .shell-rail { display: none !important; }
:root[data-surface="inline"] .shell-main-scroll { height: auto; overflow: visible; }
:root[data-surface="inline"] .shell-bar { height: 36px; padding: 0 12px; }
:root[data-surface="inline"] .shell-switcher-caret { display: none; }
:root[data-surface="inline"] #skyStageMount { padding: 14px 16px 28px; }

/* Curatorial Left Rail (Global Full-Page Studio >=920px) */
.shell-rail {
  background: var(--surface);
  border-right: 1px solid var(--line);
  display: flex;
  flex-direction: column;
  min-height: 0;
  overflow: hidden;
}
.shell-rail-head {
  padding: 12px 14px 8px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.shell-brand { display: inline-flex; align-items: center; gap: 7px; font-weight: 600; font-size: 13.5px; letter-spacing: -0.015em; }
.shell-brand-dot { width: 7px; height: 7px; border-radius: 2px; background: var(--accent); }
.shell-rail-badge { font-size: 10.5px; padding: 2px 7px; border-radius: 99px; background: var(--accent-soft); color: var(--accent); font-weight: 500; }
.shell-rail-nav { padding: 4px 10px 10px; border-bottom: 1px solid var(--line); }
.shell-rail-tabs { width: 100%; display: grid; grid-template-columns: repeat(3, 1fr); }
.shell-seg-btn {
  appearance: none; border: 0; background: transparent; color: var(--muted);
  font-family: inherit; font-size: 12px; font-weight: 500; padding: 5px 8px;
  border-radius: 4px; cursor: pointer; white-space: nowrap;
  transition: color var(--dur-fast) var(--ease-out);
}
.shell-seg-btn.is-active { color: var(--ink); }
.shell-rail-list { flex: 1; overflow-y: auto; padding: 8px; display: flex; flex-direction: column; gap: 3px; }
.shell-work-item {
  position: relative; appearance: none; border: 0; background: transparent;
  text-align: left; width: 100%; padding: 8px 10px 8px 13px; border-radius: 6px;
  cursor: pointer; color: var(--ink); font-family: inherit;
  transition: background-color var(--dur-fast) var(--ease-out), box-shadow var(--dur-fast) var(--ease-out);
}
.shell-work-item::before {
  content: ""; position: absolute; left: 4px; top: 9px; bottom: 9px; width: 2.5px; border-radius: 2px;
  background: var(--work-accent, var(--accent)); opacity: 0; transform: scaleY(0.4);
  transition: opacity var(--dur-fast) var(--ease-out), transform var(--dur-fast) var(--ease-spring);
}
.shell-work-item:hover { background: rgba(128, 128, 128, 0.08); }
.shell-work-item.is-active { background: var(--canvas); box-shadow: 0 1px 3px rgba(0,0,0,0.06), 0 0 0 0.5px var(--line); }
.shell-work-item.is-active::before { opacity: 1; transform: scaleY(1); }
.shell-work-title { font-size: 12.5px; font-weight: 500; line-height: 1.38; color: var(--ink); }
.shell-work-item.is-active .shell-work-title { font-weight: 600; }
.shell-work-meta { margin-top: 3px; font-size: 11px; color: var(--muted); display: flex; justify-content: space-between; align-items: center; gap: 6px; }
.shell-work-reg { display: inline-flex; align-items: center; gap: 4px; }
.shell-pip { width: 6px; height: 6px; border-radius: 2px; background: var(--work-accent, var(--accent)); display: inline-block; flex-shrink: 0; }

/* Main Stage Pane */
.shell-workspace {
  display: flex;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
  height: 100%;
  position: relative;
}
.shell-bar {
  height: 42px;
  padding: 0 12px;
  border-bottom: 1px solid var(--line);
  background: var(--bg);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-shrink: 0;
  position: relative;
  z-index: 50;
}
.shell-bar-left { display: flex; align-items: center; gap: 7px; min-width: 0; flex: 1; position: relative; }
.shell-switcher-trigger {
  appearance: none; border: 0; background: transparent; color: var(--ink);
  font-family: var(--font-display); font-size: 14px; font-weight: 600;
  padding: 4px 6px; border-radius: 5px; cursor: pointer;
  display: inline-flex; align-items: center; gap: 7px; min-width: 0; max-width: 100%;
  transition: background-color var(--dur-micro) ease;
}
.shell-switcher-trigger:hover { background: var(--surface); }
.shell-top-pip { width: 7px; height: 7px; border-radius: 2px; background: var(--accent); flex-shrink: 0; }
.shell-top-title { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.shell-switcher-caret { font-size: 10px; color: var(--muted); flex-shrink: 0; }
.shell-bar-right { display: flex; align-items: center; gap: 5px; flex-shrink: 0; position: relative; }
.shell-icon-btn {
  appearance: none; border: 1px solid var(--line); background: var(--canvas); color: var(--ink-soft);
  font-family: inherit; font-size: 11.5px; font-weight: 500; height: 28px; padding: 0 9px;
  border-radius: 5px; cursor: pointer; display: inline-flex; align-items: center; gap: 4px; white-space: nowrap;
  transition: border-color var(--dur-micro) ease, color var(--dur-micro) ease, background-color var(--dur-micro) ease;
}
.shell-icon-btn:hover { border-color: var(--line-strong); color: var(--ink); }
.shell-icon-btn[aria-expanded="true"],
.shell-icon-btn[aria-pressed="true"] { border-color: var(--accent); background: var(--accent-soft); color: var(--ink); }
.shell-top-settings { display: none; }

/* Popovers inside Shell Bar */
.shell-pop {
  position: absolute; top: calc(100% + 6px); right: 0; z-index: 70;
  width: 248px; max-width: calc(100vw - 24px); padding: 8px;
  background: var(--canvas); border: 1px solid var(--line-strong); border-radius: 8px;
  box-shadow: 0 14px 36px rgba(0, 0, 0, 0.16);
  opacity: 0; transform: translateY(-5px) scale(0.97); visibility: hidden; pointer-events: none;
  transition: opacity var(--dur-fast) var(--ease-out), transform var(--dur-fast) var(--ease-spring), visibility 0s linear var(--dur-fast);
}
.shell-pop-left { left: 0; right: auto; width: 286px; max-height: 68vh; overflow-y: auto; }
.shell-pop.is-open { opacity: 1; transform: translateY(0) scale(1); visibility: visible; pointer-events: auto; transition: opacity var(--dur-fast) var(--ease-out), transform var(--dur-fast) var(--ease-spring), visibility 0s; }
.shell-pop-title { font-size: 11px; font-weight: 600; color: var(--muted); padding: 4px 6px 6px; letter-spacing: 0.02em; }
.shell-pop-item {
  appearance: none; border: 0; background: transparent; width: 100%; text-align: left;
  padding: 7px 9px; border-radius: 5px; font-family: inherit; font-size: 12.5px; color: var(--ink-soft);
  cursor: pointer; display: flex; justify-content: space-between; align-items: center; gap: 8px;
}
.shell-pop-item:hover { background: var(--surface); color: var(--ink); }
.shell-pop-item.is-active { background: var(--accent-soft); color: var(--accent); font-weight: 600; }
.shell-pop-sep { height: 1px; background: var(--line); margin: 5px 4px; }

.shell-swatch-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 5px; padding: 2px; }
.shell-swatch-grid-8 { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 7px; }
@media (max-width: 620px) {
  .shell-swatch-grid-8 { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
.shell-swatch {
  appearance: none; border: 1px solid var(--line); background: var(--bg); color: var(--ink-soft);
  border-radius: 5px; padding: 7px 8px; cursor: pointer; display: flex; align-items: center; gap: 7px;
  font-family: inherit; font-size: 12px; text-align: left;
}
.shell-swatch:hover { border-color: var(--line-strong); color: var(--ink); }
.shell-swatch.is-selected { border-color: var(--accent); background: var(--accent-soft); color: var(--ink); font-weight: 600; }
.shell-swatch-dot {
  width: 22px; height: 18px; border-radius: 3px; border: 1px solid rgba(128,128,128,0.28);
  flex-shrink: 0; position: relative; overflow: hidden; display: flex; padding: 3px;
}
.shell-swatch-dot::before { content: ""; display: block; width: 10px; height: 2px; border-radius: 1px; background: var(--chip-ink, rgba(20,20,20,0.6)); }
.shell-swatch-dot::after { content: ""; position: absolute; right: 0; bottom: 0; width: 8px; height: 8px; background: var(--chip-accent); }

/* Scrollable Canvas Area */
.shell-main-scroll {
  flex: 1;
  overflow-y: auto;
  overflow-x: hidden;
  min-height: 0;
  position: relative;
}
#skyStageMount { padding-top: 18px; padding-bottom: 92px; }
/* Hide legacy floating bar inside MCP App since Shell owns the native Respond bar! */
.shell-app .sky-float-bar { display: none !important; }
.shell-app .sky-read-progress, .shell-app .sky-deck-progress { position: absolute; top: 40px; left: 0; width: 100%; height: 2px; z-index: 55; }

/* Native Bottom Respond Floating Bar (Hidden until user acts!) */
.shell-respond-bar {
  position: absolute;
  left: 14px;
  right: 14px;
  bottom: 12px;
  z-index: 60;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
  padding: 8px 12px;
  background: var(--canvas);
  border: 1px solid var(--line-strong);
  border-radius: 10px;
  box-shadow: 0 12px 32px rgba(0, 0, 0, 0.16);
  transform: translate3d(0, 24px, 0);
  opacity: 0;
  pointer-events: none;
  transition: transform var(--dur-base) var(--ease-spring), opacity var(--dur-fast) var(--ease-out);
}
.shell-respond-bar.is-visible { transform: translate3d(0, 0, 0); opacity: 1; pointer-events: auto; }
.shell-respond-status { font-size: 12.5px; font-weight: 500; color: var(--ink-soft); }
.shell-respond-btns { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }

/* Settings & Inbox Panels */
.shell-panel { max-width: 720px; margin: 0 auto; padding: 20px 18px 80px; }
.shell-panel-kicker { font-size: 11px; font-weight: 600; letter-spacing: 0.06em; color: var(--accent); margin-bottom: 8px; }
.shell-panel-head { display: flex; justify-content: space-between; align-items: baseline; gap: 10px; }
.shell-panel h2 { margin: 0 0 6px; font-family: var(--font-display); font-size: 20px; font-weight: 600; }
.shell-panel-desc { margin: 0 0 16px; font-size: 13px; color: var(--muted); line-height: 1.55; }
.shell-save-ok { font-size: 12px; color: var(--ok); opacity: 0; transition: opacity var(--dur-fast) ease; }
.shell-save-ok.is-show { opacity: 1; }
.shell-group { padding: 14px 0; border-top: 1px solid var(--line); }
.shell-group h3 { margin: 0 0 5px; font-size: 13.5px; font-weight: 600; }
.shell-group-note { margin: 0 0 9px; font-size: 12px; color: var(--muted); }
.shell-full-seg { display: grid; grid-template-columns: 1fr 1fr; width: 100%; }
.shell-inline-row { display: flex; align-items: center; justify-content: space-between; gap: 10px; flex-wrap: wrap; font-size: 12.5px; color: var(--ink-soft); }
.shell-choice-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(185px, 1fr)); gap: 8px; }
.shell-choice-card {
  appearance: none; border: 1px solid var(--line); background: var(--canvas); color: var(--ink);
  border-radius: 6px; padding: 9px 11px; text-align: left; font-family: inherit; cursor: pointer;
}
.shell-choice-card:hover { border-color: var(--line-strong); }
.shell-choice-card.is-selected { border-color: var(--accent); background: var(--accent-soft); }
.shell-choice-title { font-size: 12.5px; font-weight: 600; display: flex; justify-content: space-between; align-items: center; }
.shell-choice-desc { margin-top: 3px; font-size: 11.5px; color: var(--muted); line-height: 1.45; }
.shell-chip { font-size: 10px; padding: 1px 5px; border-radius: 3px; background: var(--accent-soft); color: var(--accent); }
.shell-taste-input-row { display: flex; gap: 7px; margin-bottom: 8px; }
.shell-input { flex: 1; border: 1px solid var(--line-strong); background: var(--canvas); color: var(--ink); font-family: inherit; font-size: 12.5px; padding: 6px 9px; border-radius: 5px; min-width: 0; }
.shell-input:focus { outline: none; border-color: var(--accent); }
.shell-taste-list { display: grid; gap: 6px; }
.shell-taste-row { display: flex; justify-content: space-between; align-items: center; gap: 8px; padding: 6px 9px; background: var(--canvas); border-radius: 5px; font-size: 12px; box-shadow: inset 0 0 0 0.5px var(--line); }
.shell-empty-mini { padding: 12px 8px; font-size: 12px; color: var(--muted); line-height: 1.5; }
.shell-fb-card { padding: 12px 14px; background: var(--canvas); border-left: 2.5px solid var(--accent); border-radius: 0 6px 6px 0; margin-bottom: 10px; box-shadow: 0 1px 2px rgba(0,0,0,0.03); }
.shell-fb-head { display: flex; justify-content: space-between; gap: 8px; font-size: 12.5px; margin-bottom: 6px; }
.shell-fb-head span { color: var(--muted); font-size: 11px; font-family: var(--font-mono); }
.shell-fb-card pre { margin: 0; padding: 8px 10px; background: var(--bg); border-radius: 4px; font-family: var(--font-mono); font-size: 11.5px; white-space: pre-wrap; color: var(--ink-soft); }
.shell-toast {
  position: fixed; top: 50px; right: 14px; z-index: 95; padding: 7px 12px; border-radius: 5px;
  background: var(--ink); color: var(--bg); font-size: 12.5px;
  opacity: 0; transform: translateY(-5px); pointer-events: none;
  transition: opacity var(--dur-fast) var(--ease-out), transform var(--dur-fast) var(--ease-spring);
}
.shell-toast.is-show { opacity: 1; transform: translateY(0); }
`;
}

async function build() {
  const bundled = await esbuild.build({
    entryPoints: [path.join(ROOT, 'src', 'mcp-app', 'shell.js')],
    bundle: true,
    write: false,
    format: 'iife',
    minify: true,
    target: ['es2022'],
  });
  const shellJs = bundled.outputFiles[0].text;
  const runtimeJs = [
    'window.__SKYSHOW_MANUAL_BOOT__ = true;',
    getClientExprSnippet(),
    getIso3DEngineSnippet(),
    fs.readFileSync(path.join(ROOT, 'src', 'runtime', 'client.js'), 'utf8'),
  ].join('\n');

  const css = `${buildStylesheet()}\n${buildShellCss()}`;

  const html = `<!doctype html>
<html lang="zh-CN" data-register="editorial" data-layout="monograph" data-theme="light">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>SkyShow</title>
  <style>${css}</style>
</head>
<body data-view="read">
  <div class="shell-app">
    <aside class="shell-rail">
      <div class="shell-rail-head">
        <span class="shell-brand"><span class="shell-brand-dot"></span>SkyShow</span>
        <span class="shell-rail-badge" id="railTriggerBadge">主动直出</span>
      </div>
      <div class="shell-rail-nav">
        <div class="sky-seg shell-rail-tabs" id="railSeg">
          <span class="sky-seg-thumb" data-seg-thumb aria-hidden="true"></span>
          <button type="button" class="shell-seg-btn is-active" data-shell-tab="canvas">画布</button>
          <button type="button" class="shell-seg-btn" data-shell-tab="settings">偏好</button>
          <button type="button" class="shell-seg-btn" data-shell-tab="inbox">回传<span id="railInboxBadge" style="margin-left:4px;font-size:10px;opacity:0.75;"></span></button>
        </div>
      </div>
      <div style="padding:6px 12px 4px;">
        <input type="search" id="railWorkFilter" placeholder="筛选作品…" style="width:100%;padding:5px 9px;font-size:12px;border:1px solid var(--line);border-radius:var(--radius-sm);background:var(--canvas);color:var(--ink);font-family:inherit;outline:none;" />
      </div>
      <div class="shell-rail-list" id="railWorkList"></div>
    </aside>

    <section class="shell-workspace">
      <div class="sky-read-progress" data-read-progress aria-hidden="true"></div>
      <div class="sky-deck-progress" data-deck-progress></div>
      <header class="shell-bar">
        <div class="shell-bar-left">
          <button type="button" class="shell-back-btn" id="topBackCanvasBtn">← 返回画布</button>
          <button type="button" class="shell-switcher-trigger" id="topSwitcherBtn" data-menu-btn="works" aria-expanded="false">
            <span class="shell-top-pip" id="topAccentPip"></span>
            <span class="shell-top-title" id="topWorkTitle">SkyShow</span>
            <span class="shell-switcher-caret">▾</span>
          </button>
          <div class="shell-pop shell-pop-left" data-menu-pop="works" role="menu">
            <div class="shell-pop-title">作品列表</div>
            <input type="search" id="switcherWorkFilter" placeholder="筛选作品…" style="width:100%;margin-bottom:6px;padding:5px 8px;font-size:12px;border:1px solid var(--line);border-radius:var(--radius-sm);background:var(--bg);color:var(--ink);font-family:inherit;outline:none;" />
            <div id="switcherWorkList"></div>
          </div>
        </div>
        <div class="shell-bar-right" id="shellCanvasTools">
          <button type="button" class="shell-icon-btn" data-menu-btn="layout" aria-expanded="false">骨架 ▾</button>
          <div class="shell-pop" data-menu-pop="layout" role="menu">
            <div class="shell-pop-title">结构骨架</div>
            <button type="button" class="shell-pop-item" data-live-layout="monograph"><span>1 · 博物社论</span><span style="font-size:11px;color:var(--muted);">单栏纵深</span></button>
            <button type="button" class="shell-pop-item" data-live-layout="broadsheet"><span>2 · 瑞士双栏</span><span style="font-size:11px;color:var(--muted);">左锚右图</span></button>
            <button type="button" class="shell-pop-item" data-live-layout="cockpit"><span>3 · 仪表展台</span><span style="font-size:11px;color:var(--muted);">主角前置</span></button>
            <div class="shell-pop-sep"></div>
            <button type="button" class="shell-pop-item" id="shellDeckToggleBtn">进入 16:9 幻灯片</button>
          </div>

          <button type="button" class="shell-icon-btn" data-menu-btn="appearance" aria-expanded="false">外观 ▾</button>
          <div class="shell-pop" data-menu-pop="appearance" role="dialog" aria-label="视觉气质">
            <div class="shell-pop-title">视觉气质</div>
            <div class="shell-swatch-grid" id="shellSwatchGrid"></div>
            <div class="shell-pop-sep"></div>
            <div class="shell-pop-title">字号与密度</div>
            <div style="display:flex;gap:4px;margin-bottom:6px;">
              <button type="button" class="shell-icon-btn" data-shell-font="md" style="flex:1;justify-content:center;">标准</button>
              <button type="button" class="shell-icon-btn" data-shell-font="lg" style="flex:1;justify-content:center;">偏大</button>
              <button type="button" class="shell-icon-btn" data-shell-font="xl" style="flex:1;justify-content:center;">演示</button>
            </div>
            <div style="display:flex;gap:4px;margin-bottom:6px;">
              <button type="button" class="shell-icon-btn" data-shell-density="compact" style="flex:1;justify-content:center;">紧凑</button>
              <button type="button" class="shell-icon-btn" data-shell-density="comfortable" style="flex:1;justify-content:center;">舒展</button>
            </div>
            <div class="shell-pop-sep"></div>
            <button type="button" class="shell-pop-item" id="shellThemeToggleBtn">切换深浅色</button>
          </div>

          <button type="button" class="shell-icon-btn" id="topRespondBtn" style="display:none;" title="整理并发送给 AI">
            <span>发回 AI</span>
            <span class="sky-badge" id="shellTopBadge" style="display:none;background:var(--accent);color:var(--accent-ink);">0</span>
          </button>

          <button type="button" class="shell-icon-btn" data-menu-btn="more" aria-expanded="false" title="导出与偏好">⋯</button>
          <div class="shell-pop" data-menu-pop="more" role="menu">
            <div class="shell-pop-title">导出作品</div>
            <button type="button" class="shell-pop-item" data-shell-export="html"><span>离线单文件 HTML</span></button>
            <button type="button" class="shell-pop-item" data-shell-export="pptx"><span>可编辑 PPTX (16:9)</span></button>
            <button type="button" class="shell-pop-item" data-shell-export="pdf"><span>矢量长页 PDF</span></button>
            <button type="button" class="shell-pop-item" data-shell-export="deck-pdf"><span>演示稿横屏 PDF</span></button>
            <button type="button" class="shell-pop-item" data-shell-export="png"><span>高清图片 PNG (2x)</span></button>
            <button type="button" class="shell-pop-item" data-shell-export="md"><span>文字摘要 Markdown</span></button>
            <div class="shell-pop-sep"></div>
            <div class="shell-pop-title">源稿与扫描</div>
            <button type="button" class="shell-pop-item" id="menuOpenSourceBtn"><span>查看 / 微调源稿…</span></button>
            <button type="button" class="shell-pop-item" id="menuOpenScanBtn"><span>扫描本地代码库…</span></button>
            <div class="shell-pop-sep shell-narrow-only"></div>
            <button type="button" class="shell-pop-item shell-narrow-only" id="menuOpenSettingsBtn"><span>偏好与触发策略…</span></button>
            <button type="button" class="shell-pop-item shell-narrow-only" id="menuOpenInboxBtn"><span>历史回传记录</span></button>
          </div>
        </div>
      </header>

      <div class="shell-main-scroll" id="shellMainScroll">
        <div id="canvasViewWrap">
          <main class="sky-main" id="skyStageMount"></main>
        </div>
        <div id="shellPanelWrap" style="display:none;"></div>
      </div>

      <div class="shell-respond-bar" id="shellRespondBar">
        <span class="shell-respond-status" id="shellRespondStatus">已就绪</span>
        <div class="shell-respond-btns">
          <button type="button" class="sky-btn sky-btn-ghost" id="shellPreviewRespondBtn" style="padding:4px 8px;font-size:11.5px;">预览</button>
          <button type="button" class="sky-btn" id="shellAttachBtn" style="padding:4px 9px;font-size:11.5px;">挂为上下文</button>
          <button type="button" class="sky-btn sky-btn-primary" id="shellSendBtn" style="padding:4px 10px;font-size:11.5px;">发给 AI</button>
          <button type="button" class="sky-btn sky-btn-primary" id="shellCopyBtn" style="padding:4px 10px;font-size:11.5px;display:none;">复制回执</button>
        </div>
      </div>
    </section>
  </div>

  <nav class="sky-deck-nav" aria-label="幻灯片翻页">
    <button type="button" class="sky-btn" data-deck-prev>上一页</button>
    <span style="font-size:12px;color:var(--muted);min-width:48px;text-align:center;" data-deck-counter>1 / 1</span>
    <button type="button" class="sky-btn sky-btn-primary" data-deck-next>下一页</button>
    <button type="button" class="sky-btn sky-btn-ghost" data-view-btn="read">返回长页</button>
  </nav>

  <div class="sky-drawer-mask" data-respond-modal role="dialog" aria-modal="true" aria-label="回传给 AI">
    <div class="sky-drawer">
      <h3>回传给 AI</h3>
      <p style="margin:0 0 10px;font-size:13px;color:var(--muted);">已整理好你在画布里的方案选择、Schema 改动与行级批注。</p>
      <pre data-respond-preview></pre>
      <div class="sky-drawer-actions">
        <button type="button" class="sky-btn sky-btn-ghost" data-close-respond>先不发</button>
        <button type="button" class="sky-btn" data-copy-respond>复制</button>
        <button type="button" class="sky-btn" data-attach-respond>挂为上下文</button>
        <button type="button" class="sky-btn sky-btn-primary" data-send-respond>发给 AI</button>
      </div>
    </div>
  </div>

  <div class="sky-toast" data-toast role="status" aria-live="polite"></div>
  <div class="shell-toast" id="shellToast" role="status" aria-live="polite"></div>

  <script>${runtimeJs.replace(/<\/script>/gi, '<\\/script>')}</script>
  <script>${shellJs.replace(/<\/script>/gi, '<\\/script>')}</script>
</body>
</html>`;

  const outPath = path.join(ROOT, 'dist', 'app-shell.html');
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, html, 'utf8');
  console.log(JSON.stringify({ ok: true, outPath, bytes: Buffer.byteLength(html, 'utf8') }));
}

build().catch((err) => {
  console.error(err);
  process.exit(1);
});
