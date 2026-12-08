/**
 * Zero-Dependency Native Chrome CDP Browser Audit & Screenshot Sensor (L3 Evidence).
 * Drives system Google Chrome via Node 22 built-in WebSocket + DevTools Protocol.
 * Gracefully degrades when Chrome is unavailable (never breaks core compilation).
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import crypto from 'node:crypto';
import { spawn } from 'node:child_process';
import { pathToFileURL } from 'node:url';

const CHROME_CANDIDATES = [
  process.env.SKYSHOW_CHROME,
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Chromium.app/Contents/MacOS/Chromium',
  '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
  process.env.PROGRAMFILES && path.join(process.env.PROGRAMFILES, 'Google', 'Chrome', 'Application', 'chrome.exe'),
  process.env['PROGRAMFILES(X86)'] && path.join(process.env['PROGRAMFILES(X86)'], 'Google', 'Chrome', 'Application', 'chrome.exe'),
  process.env.LOCALAPPDATA && path.join(process.env.LOCALAPPDATA, 'Google', 'Chrome', 'Application', 'chrome.exe'),
  process.env.PROGRAMFILES && path.join(process.env.PROGRAMFILES, 'Microsoft', 'Edge', 'Application', 'msedge.exe'),
  process.env['PROGRAMFILES(X86)'] && path.join(process.env['PROGRAMFILES(X86)'], 'Microsoft', 'Edge', 'Application', 'msedge.exe'),
].filter(Boolean);

/**
 * Minimal zero-dep RFC6455 text WebSocket client for Node 20 fallback (when global WebSocket is unavailable).
 */
function openCdpWebSocket(wsUrl) {
  if (typeof globalThis.WebSocket === 'function') {
    const ws = new globalThis.WebSocket(wsUrl);
    return new Promise((resolve, reject) => {
      ws.addEventListener('open', () => resolve({
        send: (data) => ws.send(data),
        onMessage: (fn) => ws.addEventListener('message', (e) => fn(String(e.data))),
        close: () => { try { ws.close(); } catch {} },
      }), { once: true });
      ws.addEventListener('error', reject, { once: true });
    });
  }
  return new Promise((resolve, reject) => {
    const u = new URL(wsUrl);
    const key = crypto.randomBytes(16).toString('base64');
    const req = http.request({
      host: u.hostname,
      port: Number(u.port) || 80,
      path: `${u.pathname}${u.search}`,
      headers: {
        Connection: 'Upgrade',
        Upgrade: 'websocket',
        'Sec-WebSocket-Version': '13',
        'Sec-WebSocket-Key': key,
      },
    });
    req.on('error', reject);
    req.on('upgrade', (_res, socket, head) => {
      const listeners = [];
      let buf = Buffer.isBuffer(head) ? head : Buffer.alloc(0);
      let fragChunks = [];
      const processFrames = () => {
        while (buf.length >= 2) {
          const fin = (buf[0] & 0x80) !== 0;
          const opcode = buf[0] & 0x0f;
          const masked = (buf[1] & 0x80) !== 0;
          let len = buf[1] & 0x7f;
          let off = 2;
          if (len === 126) {
            if (buf.length < 4) return;
            len = buf.readUInt16BE(2);
            off = 4;
          } else if (len === 127) {
            if (buf.length < 10) return;
            len = Number(buf.readBigUInt64BE(2));
            off = 10;
          }
          const total = off + (masked ? 4 : 0) + len;
          if (buf.length < total) return;
          let payload = buf.subarray(off + (masked ? 4 : 0), total);
          if (masked) {
            const mask = buf.subarray(off, off + 4);
            payload = Buffer.from(payload);
            for (let i = 0; i < payload.length; i++) payload[i] ^= mask[i & 3];
          }
          buf = buf.subarray(total);
          if (opcode === 0x8) { socket.end(); return; }
          if (opcode === 0x9) {
            // Pong
            const pong = Buffer.alloc(6 + payload.length);
            pong[0] = 0x8a; pong[1] = 0x80 | Math.min(125, payload.length);
            payload.copy(pong, 6, 0, Math.min(125, payload.length));
            socket.write(pong);
            continue;
          }
          if (opcode === 0x1 || opcode === 0x0) {
            fragChunks.push(payload);
            if (fin) {
              const text = Buffer.concat(fragChunks).toString('utf8');
              fragChunks = [];
              for (const fn of listeners) fn(text);
            }
          }
        }
      };
      socket.on('data', (chunk) => {
        buf = Buffer.concat([buf, chunk]);
        processFrames();
      });
      if (buf.length) processFrames();
      resolve({
        send: (text) => {
          const data = Buffer.from(String(text), 'utf8');
          const mask = crypto.randomBytes(4);
          let hdr;
          if (data.length < 126) {
            hdr = Buffer.alloc(6);
            hdr[0] = 0x81; hdr[1] = 0x80 | data.length;
            mask.copy(hdr, 2);
          } else if (data.length < 65536) {
            hdr = Buffer.alloc(8);
            hdr[0] = 0x81; hdr[1] = 0x80 | 126;
            hdr.writeUInt16BE(data.length, 2);
            mask.copy(hdr, 4);
          } else {
            hdr = Buffer.alloc(14);
            hdr[0] = 0x81; hdr[1] = 0x80 | 127;
            hdr.writeBigUInt64BE(BigInt(data.length), 2);
            mask.copy(hdr, 10);
          }
          const out = Buffer.alloc(data.length);
          for (let i = 0; i < data.length; i++) out[i] = data[i] ^ mask[i & 3];
          socket.write(Buffer.concat([hdr, out]));
        },
        onMessage: (fn) => listeners.push(fn),
        close: () => { try { socket.destroy(); } catch {} },
      });
    });
    req.end();
  });
}

export function findChromeBinary() {
  for (const p of CHROME_CANDIDATES) {
    if (fs.existsSync(p)) return p;
  }
  return null;
}

export async function withHeadlessChrome(fn) {
  const bin = findChromeBinary();
  if (!bin) {
    return { available: false, reason: '未在本机检测到 Chrome/Chromium 可执行文件，已安全跳过无头浏览器探针。' };
  }
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'skyshow-cdp-'));
  const proc = spawn(
    bin,
    [
      '--headless=new',
      '--disable-gpu',
      '--no-sandbox',
      '--disable-extensions',
      '--remote-debugging-port=0',
      `--user-data-dir=${userDataDir}`,
      'about:blank',
    ],
    { stdio: ['ignore', 'pipe', 'pipe'] }
  );

  let wsUrl = null;
  let stderrBuf = '';
  try {
    wsUrl = await new Promise((resolve, reject) => {
      const timeout = setTimeout(() => reject(new Error(`Chrome CDP startup timeout: ${stderrBuf.slice(-300)}`)), 10000);
      proc.stderr.on('data', (chunk) => {
        stderrBuf += chunk.toString('utf8');
        const m = stderrBuf.match(/DevTools listening on (ws:\/\/[^\s]+)/);
        if (m) {
          clearTimeout(timeout);
          resolve(m[1]);
        }
      });
      proc.on('exit', (code) => {
        clearTimeout(timeout);
        reject(new Error(`Chrome exited early (${code}): ${stderrBuf.slice(-200)}`));
      });
    });

    const httpBase = wsUrl.replace(/^ws:/, 'http:').replace(/\/devtools\/browser\/.*$/, '');
    const listRes = await fetch(`${httpBase}/json/list`);
    const targets = await listRes.json();
    const pageTarget = targets.find((t) => t.type === 'page') || targets[0];
    if (!pageTarget?.webSocketDebuggerUrl) {
      throw new Error('No debuggable Chrome page target found');
    }

    const ws = await openCdpWebSocket(pageTarget.webSocketDebuggerUrl);

    let seq = 1;
    const pending = new Map();
    const events = [];
    const eventWaiters = new Map();

    ws.onMessage((raw) => {
      const msg = JSON.parse(raw);
      if (msg.id && pending.has(msg.id)) {
        const { resolve, reject } = pending.get(msg.id);
        pending.delete(msg.id);
        if (msg.error) reject(new Error(msg.error.message || JSON.stringify(msg.error)));
        else resolve(msg.result);
      } else if (msg.method) {
        events.push(msg);
        const w = eventWaiters.get(msg.method);
        if (w) {
          eventWaiters.delete(msg.method);
          w.forEach((fn) => fn(msg.params));
        }
      }
    });

    const waitEvent = (name, timeoutMs = 4000) =>
      new Promise((resolve) => {
        const timer = setTimeout(() => resolve(null), timeoutMs);
        const list = eventWaiters.get(name) || [];
        list.push((p) => { clearTimeout(timer); resolve(p); });
        eventWaiters.set(name, list);
      });

    const send = (method, params = {}) =>
      new Promise((resolve, reject) => {
        const id = seq++;
        pending.set(id, { resolve, reject });
        ws.send(JSON.stringify({ id, method, params }));
      });

    await send('Page.enable');
    await send('Runtime.enable');

    const evalJs = async (expression) => {
      const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
      if (r.exceptionDetails) {
        const desc = r.exceptionDetails.exception?.description || r.exceptionDetails.text || JSON.stringify(r.exceptionDetails);
        throw new Error(desc);
      }
      return r.result?.value;
    };

    const navigate = async (targetUrl) => {
      const loaded = waitEvent('Page.loadEventFired', 3500);
      await send('Page.navigate', { url: targetUrl });
      await loaded;
      await new Promise((r) => setTimeout(r, 220));
    };

    const setViewport = async (width, height, deviceScaleFactor = 2) => {
      await send('Emulation.setDeviceMetricsOverride', {
        width,
        height,
        deviceScaleFactor,
        mobile: width < 500,
      });
      await new Promise((r) => setTimeout(r, 150));
    };

    const screenshot = async (outPath, fullPage = false) => {
      let clip;
      if (fullPage) {
        const metrics = await send('Page.getLayoutMetrics');
        const h = Math.min(12000, Math.ceil(metrics.contentSize?.height || 900));
        const w = Math.ceil(metrics.contentSize?.width || 1440);
        clip = { x: 0, y: 0, width: w, height: h, scale: 1 };
      }
      const { data } = await send('Page.captureScreenshot', {
        format: 'png',
        ...(clip ? { clip, captureBeyondViewport: true } : {}),
      });
      fs.mkdirSync(path.dirname(outPath), { recursive: true });
      fs.writeFileSync(outPath, Buffer.from(data, 'base64'));
      return outPath;
    };

    const result = await fn({ send, evalJs, navigate, setViewport, screenshot, events });
    ws.close();
    return { available: true, ...result };
  } finally {
    try { proc.kill('SIGKILL'); } catch {}
    try { fs.rmSync(userDataDir, { recursive: true, force: true }); } catch {}
  }
}

export async function auditHtmlPage(targetPathOrUrl, options = {}) {
  const url = /^https?:\/\//.test(targetPathOrUrl)
    ? targetPathOrUrl
    : pathToFileURL(path.resolve(targetPathOrUrl)).href;

  return withHeadlessChrome(async ({ evalJs, navigate, setViewport, screenshot, events }) => {
    await setViewport(1440, 900, 2);
    await navigate(url);

    const desktop = await evalJs(`(() => {
      const overflow = document.documentElement.scrollWidth - window.innerWidth;
      const isVisible = (el) => {
        const s = getComputedStyle(el);
        return s.display !== 'none' && s.visibility !== 'hidden' && el.offsetParent !== null || el.tagName === 'svg' && el.closest('.sky-slide:not(.is-current-slide)') === null;
      };
      const svgs = [...document.querySelectorAll('svg.sky-topo-svg')].filter(s => document.body.dataset.view !== 'deck' || s.closest('.is-current-slide')).map(s => {
        const r = s.getBoundingClientRect();
        return { w: Math.round(r.width), h: Math.round(r.height) };
      });
      const canvases = [...document.querySelectorAll('canvas')].filter(c => document.body.dataset.view !== 'deck' || c.closest('.is-current-slide')).map(c => {
        const r = c.getBoundingClientRect();
        return { w: Math.round(r.width), h: Math.round(r.height) };
      });
      const title = document.querySelector('h1')?.textContent?.trim() || document.title;
      // Objective Design Lint facts (font floor, WCAG contrast, broken images, SVG pill overlaps)
      const parseRgb = (str) => {
        const m = String(str || '').match(/rgba?\\((\\d+),\\s*(\\d+),\\s*(\\d+)/);
        return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : [0, 0, 0];
      };
      const lum = ([r, g, b]) => {
        const toLin = (c) => {
          const v = c / 255;
          return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
        };
        return 0.2126 * toLin(r) + 0.7152 * toLin(g) + 0.0722 * toLin(b);
      };
      const bodyStyle = getComputedStyle(document.body);
      const bodyFontPx = parseFloat(bodyStyle.fontSize) || 0;
      const l1 = lum(parseRgb(bodyStyle.color));
      const l2 = lum(parseRgb(bodyStyle.backgroundColor));
      const bodyContrast = Number(((Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05)).toFixed(2));
      const imgs = [...document.querySelectorAll('img')];
      const brokenImages = imgs.filter(img => !img.complete || img.naturalWidth === 0).length;
      const missingFigures = document.querySelectorAll('.sky-figure-missing').length;
      let pillOverlaps = 0;
      document.querySelectorAll('svg.sky-topo-svg').forEach(svg => {
        if (document.body.dataset.view === 'deck' && !svg.closest('.is-current-slide')) return;
        const nodes = [...svg.querySelectorAll('.sky-node-box')].map(el => el.getBoundingClientRect());
        const pills = [...svg.querySelectorAll('.sky-edge-pill')].map(el => el.getBoundingClientRect());
        for (const p of pills) {
          for (const n of nodes) {
            const ix = Math.max(0, Math.min(p.right, n.right) - Math.max(p.left, n.left));
            const iy = Math.max(0, Math.min(p.bottom, n.bottom) - Math.max(p.top, n.top));
            if (ix > 4 && iy > 4) pillOverlaps++;
          }
        }
      });
      return {
        title,
        overflow,
        initialView: document.body.dataset.view,
        svgCount: svgs.length,
        svgsValid: svgs.every(s => s.w > 100 && s.h > 80),
        canvasCount: canvases.length,
        canvasesValid: canvases.every(c => c.w > 150 && c.h > 120),
        register: document.documentElement.dataset.register,
        theme: document.documentElement.dataset.theme,
        designLint: {
          bodyFontPx,
          bodyContrast,
          brokenImages,
          missingFigures,
          pillOverlaps,
          ok: bodyFontPx >= 14 && bodyContrast >= 4.5 && brokenImages === 0 && missingFigures === 0 && pillOverlaps === 0,
        },
      };
    })()`);

    const shots = {};
    if (options.screenshotDir) {
      const base = options.name || 'page';
      shots.desktop = await screenshot(path.join(options.screenshotDir, `${base}-desktop.png`), false);
      if (options.fullPage) {
        await evalJs(`document.querySelector('[data-float-bar]')?.classList.add('is-hidden')`);
        shots.full = await screenshot(path.join(options.screenshotDir, `${base}-full.png`), true);
      }
    }

    // Exercise interactive controls + measure frame pacing & CLS + toggle-off UX
    const interactions = await evalJs(`(async () => {
      const checks = {};
      // 0. Measure CLS during interactions
      let cls = 0;
      try {
        const po = new PerformanceObserver((list) => {
          for (const entry of list.getEntries()) {
            if (!entry.hadRecentInput) cls += entry.value;
          }
        });
        po.observe({ type: 'layout-shift', buffered: true });
      } catch {}

      // 1. Appearance Popover open -> swatch switch -> theme switch -> toggle-off
      const popBtn = document.querySelector('[data-appearance-toggle]');
      const popEl = document.querySelector('[data-appearance-popover]');
      if (popBtn && popEl) {
        popBtn.click();
        const opened = popEl.classList.contains('is-open');
        const tBtn = document.querySelector('[data-theme-toggle]');
        const before = document.documentElement.dataset.theme;
        tBtn?.click();
        checks.themeToggled = document.documentElement.dataset.theme !== before;
        tBtn?.click(); // restore
        popBtn.click(); // second click closes popover
        checks.popoverTogglesCleanly = opened && !popEl.classList.contains('is-open');
      }

      // 2. Deck directional switch + scaleX progress
      const dBtn = document.querySelector('[data-view-btn="deck"]');
      if (dBtn) {
        dBtn.click();
        checks.deckEntered = document.body.dataset.view === 'deck';
        document.querySelector('[data-deck-next]')?.click();
        checks.deckCounter = document.querySelector('[data-deck-counter]')?.textContent?.trim() || '';
        document.querySelector('[data-view-btn="read"]')?.click();
        const allSvgsInRead = [...document.querySelectorAll('svg.sky-topo-svg')].map(s => s.getBoundingClientRect());
        checks.allSvgsValidInRead = allSvgsInRead.every(r => r.width > 100 && r.height > 80);
        const canvasDrawn = [...document.querySelectorAll('canvas')].map(c => {
          try {
            const ctx = c.getContext('2d');
            const d = ctx.getImageData(0, 0, c.width, c.height).data;
            let nonZero = 0;
            for (let i = 3; i < d.length; i += 16) if (d[i] > 0) nonZero++;
            return nonZero;
          } catch { return 0; }
        });
        checks.canvasesDrawn = canvasDrawn.every(n => n > 100);
      }

      // 3. Topology replay + click-same-node toggle-off
      const topoNode = document.querySelector('.sky-node');
      if (topoNode) {
        topoNode.dispatchEvent(new MouseEvent('click', { bubbles: true }));
        const focused = document.querySelectorAll('.sky-node.is-active').length;
        topoNode.dispatchEvent(new MouseEvent('click', { bubbles: true }));
        const cleared = document.querySelectorAll('.sky-node.is-active').length;
        checks.topologyToggleOff = focused >= 1 && cleared === 0;
      }
      const topoNext = document.querySelector('[data-topo-next]');
      if (topoNext) {
        topoNext.click();
        checks.topologyActiveNodes = document.querySelectorAll('.sky-node.is-active').length;
      }

      // 4. Sandbox chapter glide + 0ms manual slider override + live rAF frame pacing check
      const slider = document.querySelector('[data-sb-ctrl]');
      if (slider) {
        const outEl = document.querySelector('[data-sb-out]');
        const beforeOut = outEl?.textContent;
        slider.value = slider.min;
        slider.dispatchEvent(new Event('input', { bubbles: true }));
        const afterMin = outEl?.textContent;
        slider.value = slider.max;
        slider.dispatchEvent(new Event('input', { bubbles: true }));
        const afterMax = outEl?.textContent;
        checks.sandboxReactive = beforeOut !== afterMin || afterMin !== afterMax;

        // Sample 18 real animation frames while chapter glides + 3D runs
        document.querySelector('[data-sb-chap="0"]')?.click();
        const deltas = [];
        await new Promise((resolve) => {
          let last = performance.now();
          let count = 0;
          function tick(now) {
            deltas.push(now - last);
            last = now;
            if (++count >= 18) resolve();
            else requestAnimationFrame(tick);
          }
          requestAnimationFrame(tick);
        });
        const sorted = [...deltas].sort((a, b) => a - b);
        const medianMs = sorted[Math.floor(sorted.length / 2)] || 16.7;
        checks.frameMedianMs = Number(medianMs.toFixed(1));
        checks.fpsEstimate = Math.round(1000 / Math.max(8, medianMs));
      }

      // 5. Plan ask selection + Schema dirty/revert + Comment add/remove/undo
      const opt = document.querySelector('.sky-opt input');
      if (opt) {
        opt.click();
        checks.askAnswered = document.querySelectorAll('.sky-ask.is-answered').length;
      }
      const ta = document.querySelector('.sky-schema-edit');
      if (ta) {
        const orig = ta.value;
        ta.value = orig + '\\n-- edited';
        ta.dispatchEvent(new Event('input', { bubbles: true }));
        const revBtn = document.querySelector('[data-schema-revert]');
        const dirtyShown = revBtn && !revBtn.classList.contains('is-hidden');
        revBtn?.click();
        checks.schemaRevertWorks = Boolean(dirtyShown && ta.value === orig && revBtn.classList.contains('is-hidden'));
      }

      checks.cls = Number(cls.toFixed(4));
      return checks;
    })()`);

    // Mobile 390px viewport check
    await setViewport(390, 844, 2);
    const mobile = await evalJs(`(() => ({
      overflow: document.documentElement.scrollWidth - window.innerWidth,
      barHeight: Math.round(document.querySelector('.sky-bar')?.getBoundingClientRect().height || 0)
    }))()`);

    if (options.screenshotDir && options.captureMobile) {
      const base = options.name || 'page';
      shots.mobile = await screenshot(path.join(options.screenshotDir, `${base}-mobile.png`), false);
    }

    const pageErrors = events
      .filter((e) => e.method === 'Runtime.exceptionThrown')
      .map((e) => e.params?.exceptionDetails?.text || 'Uncaught exception');

    const ok =
      pageErrors.length === 0 &&
      desktop.overflow <= 4 &&
      mobile.overflow <= 4 &&
      desktop.svgsValid &&
      desktop.canvasesValid &&
      (desktop.designLint?.ok ?? true);

    return { ok, desktop, mobile, interactions, pageErrors, shots };
  });
}
