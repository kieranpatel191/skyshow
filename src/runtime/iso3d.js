/**
 * SkyShow 3-Tone Ink-Line Industrial Isometric 3D Engine (Pure 2D Canvas, 0 CDN, 60fps).
 * Inspired by SIMULAB's orthographic ink-line shading + physical instrument craftsmanship:
 * - True directional 3-tone shading + crisp architectural ink edges + cast floor shadows
 * - Boxes, shaded cylinders, face-painted live analog gauges & LCD readouts
 * - Preset 1: `espresso-machine` — real stainless espresso machine, 0-15 Bar live analog pressure gauge,
 *   cylindrical grouphead, portafilter with handle, 0.1g digital scale with live timer/grams,
 *   glass cup filling dynamically with espresso + tiger-stripe crema, animated pour stream,
 *   plus "萃一杯 (Pull Shot)" interactive extraction & 3-shot verdict tally!
 * - Preset 2: `server-rack` / `cutaway-machine` — dual-active primary/standby database cylinders,
 *   local NVMe WAL flash module, circuit-breaker indicator, live traffic packet streams, exploded cutaway!
 */

export function getIso3DEngineSnippet() {
  return `
function mount3DScene(container, getParams) {
  const canvas = container.querySelector('[data-scene3d-canvas]');
  if (!canvas) return null;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const preset = container.dataset.scenePreset || (getParams && getParams().preset) || 'espresso-machine';
  const DEFAULT_AZ = 0.72;
  const DEFAULT_EL = 0.46;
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
  let intro = prefersReducedMotion() ? 1 : 0;
  let inViewport = true;
  let rafId = null;

  // Interactive Pull-Shot state for Espresso Lab (starts at 1.0 steady completed shot matching KPIs!)
  let shotActive = false;
  let shotProgress = 1.0;
  let shotClock = 0;
  const tally = [];

  const cutBtn = container.querySelector('[data-3d-cutaway]');
  const resetBtn = container.querySelector('[data-3d-reset]');
  const pullBtn = container.querySelector('[data-3d-pull]');
  const tallyEl = container.querySelector('[data-3d-tally]');
  const hintEl = container.querySelector('[data-3d-hint]');

  function syncResetVisibility() {
    const modified = exploded || Math.abs(az - DEFAULT_AZ) > 0.04 || Math.abs(el - DEFAULT_EL) > 0.04;
    resetBtn?.classList.toggle('is-hidden', !modified);
  }

  function renderTally() {
    if (!tallyEl) return;
    if (!tally.length) { tallyEl.innerHTML = ''; return; }
    tallyEl.innerHTML = tally.slice(-3).map((it, idx) =>
      '<span class="sky-tally-chip" data-tone="' + it.tone + '">#' + (idx + 1) + ' 研磨 ' + it.grind + ' · ' + it.time + 's · EY ' + it.ey + '% (' + it.verdict + ')</span>'
    ).join('');
  }

  pullBtn?.addEventListener('click', () => {
    shotActive = true;
    shotProgress = 0;
    shotClock = 0;
    ensureLoop();
  });

  cutBtn?.addEventListener('click', () => {
    exploded = !exploded;
    cutBtn.textContent = exploded ? '合拢装配' : '剖面展开';
    syncResetVisibility();
    ensureLoop();
  });

  resetBtn?.addEventListener('click', () => {
    az = DEFAULT_AZ; el = DEFAULT_EL; velAz = 0; velEl = 0; exploded = false;
    if (cutBtn) cutBtn.textContent = '剖面展开';
    syncResetVisibility();
    drawFrame(false);
  });

  canvas.addEventListener('pointerdown', (e) => {
    dragging = true; velAz = 0; velEl = 0; lastX = e.clientX; lastY = e.clientY;
    hintEl?.classList.add('is-dismissed');
    canvas.setPointerCapture?.(e.pointerId);
    ensureLoop();
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    const dx = (e.clientX - lastX) * 0.01;
    const dy = (e.clientY - lastY) * 0.008;
    az += dx;
    el = Math.max(0.18, Math.min(1.08, el + dy));
    velAz = dx * 0.65; velEl = dy * 0.55;
    lastX = e.clientX; lastY = e.clientY;
    syncResetVisibility();
    if (prefersReducedMotion()) drawFrame(false);
  });
  const stopDrag = () => { dragging = false; };
  canvas.addEventListener('pointerup', stopDrag);
  canvas.addEventListener('pointercancel', stopDrag);

  function proj(x, y, z, cx, cy, sc) {
    const ca = Math.cos(az), sa = Math.sin(az);
    const ce = Math.cos(el), se = Math.sin(el);
    const rx = x * ca - z * sa;
    const rz = x * sa + z * ca;
    const ry = y * ce - rz * se;
    return [cx + rx * sc, cy - ry * sc, rz];
  }

  function polyFill(pts, fill, stroke, lw = 1.1) {
    ctx.beginPath();
    for (let i = 0; i < pts.length; i++) {
      if (i === 0) ctx.moveTo(pts[i][0], pts[i][1]);
      else ctx.lineTo(pts[i][0], pts[i][1]);
    }
    ctx.closePath();
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke && lw > 0) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.lineJoin = 'round'; ctx.stroke(); }
  }

  function drawIsoBox(cx, cy, sc, x0, y0, z0, w, h, d, tones, ink, lw = 1.15) {
    const hw = w / 2, hd = d / 2;
    const p = [
      proj(x0 - hw, y0, z0 - hd, cx, cy, sc),
      proj(x0 + hw, y0, z0 - hd, cx, cy, sc),
      proj(x0 + hw, y0, z0 + hd, cx, cy, sc),
      proj(x0 - hw, y0, z0 + hd, cx, cy, sc),
      proj(x0 - hw, y0 + h, z0 - hd, cx, cy, sc),
      proj(x0 + hw, y0 + h, z0 - hd, cx, cy, sc),
      proj(x0 + hw, y0 + h, z0 + hd, cx, cy, sc),
      proj(x0 - hw, y0 + h, z0 + hd, cx, cy, sc),
    ];
    // Sort side faces by average depth (painter's algorithm)
    const faces = [
      { idxs: [0, 1, 5, 4], col: tones.mid },
      { idxs: [1, 2, 6, 5], col: tones.dark },
      { idxs: [2, 3, 7, 6], col: tones.mid },
      { idxs: [3, 0, 4, 7], col: tones.dark },
    ].map(f => ({ ...f, z: f.idxs.reduce((s, i) => s + p[i][2], 0) / 4 }))
     .sort((a, b) => a.z - b.z);

    for (const f of faces) polyFill(f.idxs.map(i => p[i]), f.col, ink, lw);
    polyFill([p[4], p[5], p[6], p[7]], tones.light, ink, lw);
    return p;
  }

  function drawIsoCyl(cx, cy, sc, x0, y0, z0, r, h, tones, ink, segs = 20, lw = 1.1) {
    const bot = [];
    const top = [];
    for (let i = 0; i < segs; i++) {
      const a = (Math.PI * 2 * i) / segs;
      bot.push(proj(x0 + Math.cos(a) * r, y0, z0 + Math.sin(a) * r, cx, cy, sc));
      top.push(proj(x0 + Math.cos(a) * r, y0 + h, z0 + Math.sin(a) * r, cx, cy, sc));
    }
    const quads = [];
    for (let i = 0; i < segs; i++) {
      const n = (i + 1) % segs;
      const zAvg = (bot[i][2] + bot[n][2] + top[i][2] + top[n][2]) / 4;
      quads.push({ i, n, zAvg, shade: i / segs });
    }
    quads.sort((a, b) => a.zAvg - b.zAvg);
    for (const q of quads) {
      const col = q.zAvg > 0 ? tones.mid : tones.dark;
      polyFill([bot[q.i], bot[q.n], top[q.n], top[q.i]], col, null, 0);
    }
    // Crisp side silhouettes
    const xs = top.map((pt, i) => ({ x: pt[0], i })).sort((a, b) => a.x - b.x);
    const leftI = xs[0].i, rightI = xs[xs.length - 1].i;
    ctx.strokeStyle = ink; ctx.lineWidth = lw;
    ctx.beginPath(); ctx.moveTo(bot[leftI][0], bot[leftI][1]); ctx.lineTo(top[leftI][0], top[leftI][1]); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(bot[rightI][0], bot[rightI][1]); ctx.lineTo(top[rightI][0], top[rightI][1]); ctx.stroke();
    polyFill(top, tones.light, ink, lw);
  }

  function drawEspressoMachine(w, h, params, pal) {
    const cx = w * 0.48;
    const cy = h * 0.61;
    const sc = Math.min(w, h) * 0.235;
    const sp = explodeFactor * 0.42;
    const drop = (1 - intro) * 1.4;

    const steel = pal.isDark
      ? { light: '#545C69', mid: '#3A404B', dark: '#272B33' }
      : { light: '#E9E6DF', mid: '#D1CCC2', dark: '#B4AEA2' };
    const chrome = pal.isDark
      ? { light: '#7A8392', mid: '#565E6B', dark: '#393F48' }
      : { light: '#F5F4F0', mid: '#DCD9D1', dark: '#BDB9AF' };
    const brass = { light: '#E3B86B', mid: '#C49243', dark: '#8F6422' };
    const wood = { light: '#7E5035', mid: '#5C3721', dark: '#3E2314' };
    const glass = pal.isDark
      ? { light: 'rgba(210,225,245,0.22)', mid: 'rgba(170,190,220,0.16)', dark: 'rgba(120,145,180,0.12)' }
      : { light: 'rgba(255,255,255,0.68)', mid: 'rgba(220,228,236,0.42)', dark: 'rgba(180,192,206,0.34)' };

    // Cast floor shadow
    const shPts = [
      proj(-1.25, -0.92, -0.95, cx, cy, sc),
      proj(1.55, -0.92, -0.95, cx, cy, sc),
      proj(1.55, -0.92, 1.15, cx, cy, sc),
      proj(-1.25, -0.92, 1.15, cx, cy, sc),
    ];
    polyFill(shPts, pal.isDark ? 'rgba(0,0,0,0.42)' : 'rgba(23,22,20,0.08)', null, 0);

    // 1. Base Drip Tray + Slotted Chrome Grill
    drawIsoBox(cx, cy, sc, 0.1, -0.92, 0.1, 2.2, 0.24, 1.8, steel, pal.ink, 1.15);
    ctx.strokeStyle = pal.ink; ctx.lineWidth = 0.7; ctx.globalAlpha = 0.35;
    for (let g = -0.65; g <= 0.75; g += 0.22) {
      const a = proj(0.25, -0.67, g, cx, cy, sc);
      const b = proj(1.05, -0.67, g, cx, cy, sc);
      ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
    }
    ctx.globalAlpha = 1;

    // 2. Main Rear Boiler Tower + Brushed-Steel Specular Chamfer Highlight
    drawIsoBox(cx, cy, sc, -0.52, -0.68, 0.0, 0.96, 1.92, 1.66, steel, pal.ink, 1.2);
    const sheenA = proj(-0.06, -0.62, 0.83, cx, cy, sc);
    const sheenB = proj(-0.06, 1.20, 0.83, cx, cy, sc);
    ctx.save();
    ctx.strokeStyle = pal.isDark ? 'rgba(255,255,255,0.18)' : 'rgba(255,255,255,0.72)';
    ctx.lineWidth = 2.0;
    ctx.beginPath(); ctx.moveTo(sheenA[0], sheenA[1]); ctx.lineTo(sheenB[0], sheenB[1]); ctx.stroke();
    ctx.restore();
    // Top Cup Warmer Rail
    drawIsoBox(cx, cy, sc, -0.52, 1.24 + sp * 0.6 + drop * 0.4, 0.0, 0.88, 0.08, 1.56, chrome, pal.ink, 1.0);

    // 3. Digital 0.1g Precision Scale sitting on Drip Tray
    const scaleY = -0.68 + sp * 0.08;
    drawIsoBox(cx, cy, sc, 0.56, scaleY, 0.06, 0.88, 0.14, 0.92, { light: '#2A2E35', mid: '#1D2026', dark: '#14161A' }, pal.ink, 1.0);

    // 4. Transparent Glass Cup + Live Espresso & Tiger-Stripe Crema!
    const ey = Number(params.ey ?? 20);
    const flowT = Number(params.flow ?? 28);
    const dose = Number(params.dose ?? 18);
    const grind = Number(params.grind ?? 4.5);
    const temp = Number(params.temp ?? 93);

    // Derive hydraulic bar pressure from grind resistance (fine = high pressure, coarse = low pressure)
    const bar = Math.max(2.5, Math.min(13.5, 9.0 + (4.5 - grind) * 1.15 + (dose - 18) * 0.35));
    const fillFrac = Math.max(0.12, Math.min(0.92, shotProgress * 0.88));
    const coffeeCol = ey < 18
      ? { light: '#C9893C', mid: '#A86722', dark: '#7A4614' } // pale sour
      : ey > 22
      ? { light: '#3D2114', mid: '#26130B', dark: '#170B06' } // dark bitter burnt
      : { light: '#7A3E1D', mid: '#562911', dark: '#381909' }; // balanced rich espresso
    const cremaCol = ey < 18
      ? { light: '#E3C389', mid: '#C8A162', dark: '#9C783F' }
      : ey > 22
      ? { light: '#6B4226', mid: '#4C2C18', dark: '#301A0D' }
      : { light: '#DDA059', mid: '#BD7E3B', dark: '#8C5924' };

    const cupBaseY = scaleY + 0.14;
    // Espresso liquid cylinder inside cup
    drawIsoCyl(cx, cy, sc, 0.56, cupBaseY + 0.03, 0.06, 0.27, 0.44 * fillFrac, coffeeCol, pal.ink, 18, 0.6);
    // Crema foam cap on top of liquid + tiger-stripe mottling in sweet zone
    const cremaTopY = cupBaseY + 0.03 + 0.44 * fillFrac;
    if (fillFrac > 0.15) {
      drawIsoCyl(cx, cy, sc, 0.56, cremaTopY, 0.06, 0.27, 0.075, cremaCol, pal.ink, 18, 0.6);
      if (ey >= 17 && ey <= 23 && fillFrac > 0.28) {
        ctx.save();
        ctx.fillStyle = coffeeCol.dark;
        ctx.globalAlpha = 0.42;
        for (let m = 0; m < 5; m++) {
          const ang = m * 1.25 + 0.4;
          const rOff = 0.08 + (m % 2) * 0.075;
          const mp = proj(0.56 + Math.cos(ang) * rOff, cremaTopY + 0.078, 0.06 + Math.sin(ang) * rOff, cx, cy, sc);
          ctx.beginPath();
          ctx.ellipse(mp[0], mp[1], 3.2, 1.6, ang * 0.3, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
    }
    // Glass outer shell + vertical specular sheen
    drawIsoCyl(cx, cy, sc, 0.56, cupBaseY, 0.06, 0.31, 0.52, glass, pal.ink, 20, 1.0);
    const glTop = proj(0.75, cupBaseY + 0.47, 0.24, cx, cy, sc);
    const glBot = proj(0.75, cupBaseY + 0.07, 0.24, cx, cy, sc);
    ctx.save();
    ctx.strokeStyle = pal.isDark ? 'rgba(255,255,255,0.28)' : 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 1.6;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(glTop[0], glTop[1]); ctx.lineTo(glBot[0], glBot[1]); ctx.stroke();
    ctx.restore();
    // Delicate rising steam wisps above warm cup (scales subtly with temp, paused in reduced motion)
    if (fillFrac > 0.32 && !prefersReducedMotion()) {
      const heatAmp = Math.max(0.45, Math.min(1.25, (temp - 84) / 11));
      ctx.save();
      ctx.strokeStyle = pal.isDark ? 'rgba(235,240,248,0.24)' : 'rgba(115,96,80,0.16)';
      ctx.lineWidth = 1.25;
      ctx.lineCap = 'round';
      for (let st = 0; st < 3; st++) {
        const phase = (tick * 0.38 * heatAmp + st * 0.33) % 1;
        const basePt = proj(0.46 + st * 0.11, cupBaseY + 0.54 + phase * 0.34, 0.06, cx, cy, sc);
        const alpha = Math.sin(phase * Math.PI) * 0.85;
        ctx.globalAlpha = Math.max(0, alpha);
        ctx.beginPath();
        ctx.moveTo(basePt[0], basePt[1]);
        ctx.quadraticCurveTo(
          basePt[0] + Math.sin(tick * 1.4 + st * 2) * 4.5,
          basePt[1] - 7,
          basePt[0] + Math.cos(tick * 1.1 + st) * 3.2,
          basePt[1] - 14
        );
        ctx.stroke();
      }
      ctx.restore();
    }

    // 5. Overhanging Grouphead Housing + Live 0-15 Bar Analog Pressure Gauge!
    const headY = 0.72 + sp * 0.95 + drop * 0.5;
    drawIsoBox(cx, cy, sc, 0.35, headY, 0.0, 1.12, 0.54, 1.18, chrome, pal.ink, 1.2);
    // Cylindrical Brass/Steel Group Collar + Portafilter Basket
    const pfY = headY - 0.28 - sp * 0.28;
    drawIsoCyl(cx, cy, sc, 0.56, pfY + 0.12, 0.06, 0.32, 0.22, brass, pal.ink, 20, 1.1);
    drawIsoCyl(cx, cy, sc, 0.56, pfY - 0.08, 0.06, 0.28, 0.22, steel, pal.ink, 20, 1.1);
    // Angled Wood Portafilter Handle extending forward-right
    drawIsoBox(cx, cy, sc, 1.08, pfY - 0.02, 0.34, 0.72, 0.13, 0.16, wood, pal.ink, 1.05);

    // 6. Live Extraction Pour Stream (thickness & rhythm driven by grind!)
    const streamTop = proj(0.56, pfY - 0.08, 0.06, cx, cy, sc);
    const streamBot = proj(0.56, cupBaseY + 0.05 + 0.44 * fillFrac, 0.06, cx, cy, sc);
    const streamW = ey < 18 ? 4.4 : ey > 22 ? 1.5 : 2.9;
    ctx.save();
    ctx.strokeStyle = cremaCol.mid;
    ctx.lineWidth = streamW;
    ctx.lineCap = 'round';
    if (ey > 22) ctx.setLineDash([4, 5]); // choking droplets when too fine!
    ctx.beginPath();
    ctx.moveTo(streamTop[0], streamTop[1]);
    ctx.lineTo(streamBot[0], streamBot[1]);
    ctx.stroke();
    // Moving highlight droplets along stream
    ctx.setLineDash([]);
    ctx.fillStyle = cremaCol.light;
    const rate = Math.max(0.3, Math.min(2.2, 42 / Math.max(10, flowT)));
    for (let i = 0; i < 4; i++) {
      const f = (tick * rate + i * 0.25) % 1;
      const dx = streamTop[0] + (streamBot[0] - streamTop[0]) * f;
      const dy = streamTop[1] + (streamBot[1] - streamTop[1]) * f;
      ctx.beginPath(); ctx.arc(dx, dy, Math.max(1.6, streamW * 0.55), 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();

    // 7. Crisp Floating Precision Analog 0-15 Bar Pressure Gauge (Top-Left Instrument Dial)
    const gx = 54, gy = 54, gr = 36;
    ctx.save();
    ctx.fillStyle = pal.isDark ? '#181C22' : '#FFFDF8';
    ctx.strokeStyle = pal.ink; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.arc(gx, gy, gr, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    // Green 8-10 bar sweet arc
    const barToAng = (b) => Math.PI * 0.75 + (Math.max(0, Math.min(15, b)) / 15) * Math.PI * 1.5;
    ctx.strokeStyle = pal.ok; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(gx, gy, gr - 7, barToAng(8), barToAng(10.2)); ctx.stroke();
    // Major ticks 0, 3, 6, 9, 12, 15
    ctx.strokeStyle = pal.muted; ctx.lineWidth = 1;
    for (let b = 0; b <= 15; b += 3) {
      const a = barToAng(b);
      ctx.beginPath();
      ctx.moveTo(gx + Math.cos(a) * (gr - 11), gy + Math.sin(a) * (gr - 11));
      ctx.lineTo(gx + Math.cos(a) * (gr - 4), gy + Math.sin(a) * (gr - 4));
      ctx.stroke();
    }
    // Live Gauge Needle
    const na = barToAng(bar);
    ctx.strokeStyle = bar > 10.5 ? pal.danger : bar < 7.5 ? pal.warn : pal.accent;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(gx, gy);
    ctx.lineTo(gx + Math.cos(na) * (gr - 10), gy + Math.sin(na) * (gr - 10));
    ctx.stroke();
    ctx.fillStyle = pal.ink;
    ctx.beginPath(); ctx.arc(gx, gy, 3, 0, Math.PI * 2); ctx.fill();
    ctx.font = '600 10px ui-monospace, monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = pal.ink;
    ctx.fillText(bar.toFixed(1) + ' BAR', gx, gy + 21);
    ctx.restore();

    // 8. Digital Scale LCD Overlay (Warm Roasted Espresso Charcoal — harmonious on parchment & clear of floor shadow!)
    const liveGrams = (36 * shotProgress).toFixed(1);
    const liveSec = (flowT * shotProgress).toFixed(1);
    ctx.save();
    ctx.fillStyle = pal.isDark ? '#191412' : '#2C221D';
    ctx.strokeStyle = pal.isDark ? 'rgba(242,232,220,0.16)' : 'rgba(60,40,28,0.22)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.roundRect?.(16, h - 50, 144, 38, 6) || ctx.rect(16, h - 50, 144, 38);
    ctx.fill(); ctx.stroke();
    ctx.font = '600 11px ui-monospace, monospace';
    ctx.fillStyle = shotActive ? '#F5C451' : '#6BE0A8';
    ctx.fillText(liveSec + 's   ' + liveGrams + 'g' + (shotActive ? ' ●' : ''), 26, h - 29);
    ctx.font = '10px -apple-system, sans-serif';
    ctx.fillStyle = '#C4B5A9';
    ctx.fillText('水温 ' + temp + '°C · 粉量 ' + dose + 'g', 26, h - 17);
    ctx.restore();

    // 9. Clean Architectural Callout Leaders on Right
    ctx.font = '11px -apple-system, "PingFang SC", sans-serif';
    const callouts = [
      { pt: proj(0.88, headY + 0.28, 0.0, cx, cy, sc), txt: '恒温冲煮头 · ' + temp + '°C' },
      { pt: proj(0.84, pfY + 0.02, 0.06, cx, cy, sc), txt: '粉饼阻力 · ' + grind + ' 档' },
      { pt: proj(0.86, cupBaseY + 0.25, 0.06, cx, cy, sc), txt: '油脂液面 · EY ' + ey + '%' },
    ];
    for (const c of callouts) {
      const lx = Math.min(w - 112, Math.max(c.pt[0] + 18, w * 0.68));
      ctx.strokeStyle = pal.line; ctx.lineWidth = 0.9;
      ctx.beginPath(); ctx.moveTo(c.pt[0], c.pt[1]); ctx.lineTo(lx - 4, c.pt[1]); ctx.stroke();
      ctx.fillStyle = pal.ink; ctx.textAlign = 'left';
      ctx.fillText(c.txt, lx, c.pt[1] + 4);
    }

    // Advance active Pull-Shot simulation
    if (shotActive && !prefersReducedMotion()) {
      shotClock += 0.016;
      const simDur = Math.max(1.2, Math.min(3.4, flowT / 11));
      shotProgress = Math.min(1, shotClock / simDur);
      if (shotProgress >= 1) {
        shotActive = false;
        tally.push({
          grind,
          time: flowT,
          ey,
          tone: ey < 18 ? 'warn' : ey > 22 ? 'danger' : 'ok',
          verdict: ey < 18 ? '偏酸' : ey > 22 ? '偏苦' : '黄金平衡',
        });
        renderTally();
      }
    }
  }

  function drawGenericMachine(w, h, params, pal) {
    // Industrial Dual-Active Server Rack & Local NVMe WAL Chamber (true 3-tone shading, unoccluded cylinders!)
    const cx = w * 0.42, cy = h * 0.56, sc = Math.min(w, h) * 0.23, sp = explodeFactor * 0.42;
    const chassis = pal.isDark ? { light: '#4E5766', mid: '#343B47', dark: '#222730' } : { light: '#EFECE5', mid: '#D6D2C8', dark: '#B7B2A7' };
    const slate = pal.isDark ? { light: '#3D4C64', mid: '#293549', dark: '#192130' } : { light: '#DCE5F5', mid: '#BACAE6', dark: '#92A6CC' };
    const primaryTone =
      params.tone === 'danger'
        ? { light: '#E37A68', mid: '#B53D29', dark: '#7D2618' }
        : params.tone === 'warn'
        ? { light: '#E3AA5C', mid: '#B5701F', dark: '#7D4A10' }
        : { light: '#56B38E', mid: '#278260', dark: '#16543D' };
    const statusCol = params.tone === 'danger' ? pal.danger : params.tone === 'warn' ? pal.warn : pal.ok;

    // Cast ground shadow
    const sh = [proj(-1.25,-0.98,-0.9,cx,cy,sc), proj(1.3,-0.98,-0.9,cx,cy,sc), proj(1.3,-0.98,1.0,cx,cy,sc), proj(-1.25,-0.98,1.0,cx,cy,sc)];
    polyFill(sh, pal.isDark ? 'rgba(0,0,0,0.34)' : 'rgba(29,32,51,0.08)', null);

    // Base plinth + NVMe Local WAL Flash Tray with pulsing front activity LEDs
    drawIsoBox(cx, cy, sc, 0, -0.94 - sp * 0.35, 0, 2.0, 0.24, 1.32, chassis, pal.ink, 1.1);
    drawIsoBox(cx, cy, sc, 0, -0.68 - sp * 0.18, 0.08, 1.78, 0.24, 1.06, slate, pal.accent, 1.1);
    for (let s = -1; s <= 1; s++) {
      drawIsoBox(cx, cy, sc, s * 0.46, -0.62 - sp * 0.18, 0.62, 0.3, 0.1, 0.06, { light: pal.accent, mid: pal.accent, dark: pal.accent }, pal.ink, 0.7);
      const ledPt = proj(s * 0.46 + 0.1, -0.57 - sp * 0.18, 0.66, cx, cy, sc);
      const pulse = 0.45 + 0.55 * Math.abs(Math.sin(tick * 1.8 + s * 1.3));
      ctx.save();
      ctx.fillStyle = statusCol;
      ctx.globalAlpha = pulse;
      ctx.beginPath(); ctx.arc(ledPt[0], ledPt[1], 2.2, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }

    // Elevated rear API Gateway / Circuit Breaker Bridge (positioned back at z=-0.42 so DB cylinders stay 100% visible!)
    drawIsoBox(cx, cy, sc, 0, 0.68 + sp * 0.55, -0.36, 1.92, 0.24, 0.62, chassis, pal.ink, 1.15);
    // Live LED indicator pill on front of gateway bridge
    drawIsoBox(cx, cy, sc, -0.58, 0.76 + sp * 0.55, -0.04, 0.22, 0.08, 0.05, primaryTone, pal.ink, 0.7);

    // Tall Primary (3-tone shaded!) & Standby Database Cylinders prominently in foreground
    drawIsoCyl(cx, cy, sc, -0.52, -0.36 + sp * 0.12, 0.16, 0.36, 0.86, primaryTone, pal.ink, 22, 1.15);
    drawIsoCyl(cx, cy, sc, 0.52, -0.36 + sp * 0.12, 0.16, 0.36, 0.86, chassis, pal.ink, 22, 1.15);

    // Animated replication / traffic packets with soft glow halo arcing cleanly between Primary -> Standby
    for (let i = 0; i < 6; i++) {
      const p = (tick * 0.8 + i / 6) % 1;
      const px = -0.52 + p * 1.04;
      const py = 0.54 + Math.sin(p * Math.PI) * 0.22 + sp * 0.22;
      const pt = proj(px, py, 0.18, cx, cy, sc);
      ctx.save();
      ctx.fillStyle = statusCol;
      ctx.globalAlpha = 0.22;
      ctx.beginPath(); ctx.arc(pt[0], pt[1], 6.0, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;
      ctx.beginPath(); ctx.arc(pt[0], pt[1], 2.9, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }

    // Callout leaders with generous right margin
    ctx.font = '600 10.5px -apple-system, "PingFang SC", sans-serif';
    const callouts = [
      { pt: proj(0.92, 0.80 + sp * 0.55, -0.3, cx, cy, sc), txt: params.topLabel || '接入路由与熔断层' },
      { pt: proj(0.88, 0.12 + sp * 0.12, 0.16, cx, cy, sc), txt: params.midLabel || '主/备账本圆柱舱' },
      { pt: proj(0.90, -0.56 - sp * 0.18, 0.1, cx, cy, sc), txt: params.botLabel || 'NVMe WAL 队列' },
    ];
    for (const c of callouts) {
      const lx = Math.min(w - 144, Math.max(c.pt[0] + 14, w * 0.64));
      ctx.strokeStyle = pal.line; ctx.lineWidth = 0.9;
      ctx.beginPath(); ctx.moveTo(c.pt[0], c.pt[1]); ctx.lineTo(lx - 4, c.pt[1]); ctx.stroke();
      ctx.fillStyle = pal.ink; ctx.textAlign = 'left';
      ctx.fillText(c.txt, lx, c.pt[1] + 4);
    }
  }

  function toneRamp(tone, pal) {
    if (tone === 'danger') return { light: '#E5806E', mid: '#B53D29', dark: '#7D2618' };
    if (tone === 'warn') return { light: '#E6AF62', mid: '#B5701F', dark: '#7D4A10' };
    if (tone === 'ok') return { light: '#58B691', mid: '#278260', dark: '#16543D' };
    if (tone === 'accent') return pal.isDark ? { light: '#6B8CE8', mid: '#3B5FC4', dark: '#233B82' } : { light: '#7A99EB', mid: '#385CC2', dark: '#1E3BA5' };
    return pal.isDark ? { light: '#4E5766', mid: '#343B47', dark: '#222730' } : { light: '#EFECE5', mid: '#D6D2C8', dark: '#B7B2A7' };
  }

  function drawTokenBucket(w, h, params, pal) {
    const cx = w * 0.42, cy = h * 0.56, sc = Math.min(w, h) * 0.24, sp = explodeFactor * 0.4;
    const fillFrac = Math.max(0.08, Math.min(0.96, params.flowNorm ?? 0.62));
    const liqTone = toneRamp(params.tone === 'danger' ? 'danger' : params.tone === 'warn' ? 'warn' : 'ok', pal);
    const glass = pal.isDark ? { light: 'rgba(195,212,240,0.20)', mid: 'rgba(150,175,215,0.14)', dark: 'rgba(110,130,170,0.22)' } : { light: 'rgba(255,255,255,0.72)', mid: 'rgba(218,228,242,0.44)', dark: 'rgba(182,196,216,0.52)' };
    const brass = { light: '#E8BC7C', mid: '#B57B32', dark: '#7D501B' };
    // Base tray + shadow
    drawIsoBox(cx, cy, sc, 0, -0.96 - sp * 0.2, 0, 1.8, 0.16, 1.3, toneRamp('neutral', pal), pal.ink, 1.1);
    // Intake valve header above bucket
    drawIsoBox(cx, cy, sc, 0, 0.92 + sp * 0.55, 0, 1.05, 0.22, 0.65, brass, pal.ink, 1.1);
    // Falling token droplets
    for (let i = 0; i < 4; i++) {
      const p = (tick * 1.15 + i * 0.25) % 1;
      const dy = 0.80 + sp * 0.4 - p * (0.95 + (1 - fillFrac) * 0.7);
      const pt = proj(0, dy, 0, cx, cy, sc);
      ctx.fillStyle = pal.accent;
      ctx.beginPath(); ctx.arc(pt[0], pt[1], 3.2, 0, Math.PI * 2); ctx.fill();
    }
    // Live metered liquid inside cylindrical chamber
    drawIsoCyl(cx, cy, sc, 0, -0.82, 0, 0.52, Math.max(0.12, fillFrac * 1.25), liqTone, pal.ink, 24, 0.9);
    // Outer translucent glass cylinder rim
    drawIsoCyl(cx, cy, sc, 0, -0.84, 0, 0.58, 1.32, glass, pal.ink, 24, 1.2);
    // Output drain spigot on right
    drawIsoBox(cx, cy, sc, 0.76, -0.58, 0, 0.42, 0.14, 0.18, brass, pal.ink, 1.0);
    // Callouts
    ctx.font = '600 10.5px -apple-system, "PingFang SC", sans-serif';
    const labels = [
      { pt: proj(0.54, 0.96 + sp * 0.55, 0, cx, cy, sc), txt: params.topLabel || '令牌补充速率' },
      { pt: proj(0.60, -0.25 + fillFrac * 0.4, 0, cx, cy, sc), txt: params.midLabel || ('桶内余量 ' + Math.round(fillFrac * 100) + '%') },
      { pt: proj(0.95, -0.58, 0, cx, cy, sc), txt: params.botLabel || '出流放行口' },
    ];
    for (const c of labels) {
      const lx = Math.min(w - 132, Math.max(c.pt[0] + 14, w * 0.64));
      ctx.strokeStyle = pal.line; ctx.lineWidth = 0.9;
      ctx.beginPath(); ctx.moveTo(c.pt[0], c.pt[1]); ctx.lineTo(lx - 4, c.pt[1]); ctx.stroke();
      ctx.fillStyle = pal.ink; ctx.textAlign = 'left';
      ctx.fillText(c.txt, lx, c.pt[1] + 4);
    }
  }

  function drawPipelineStage(w, h, params, pal) {
    const cx = w * 0.43, cy = h * 0.55, sc = Math.min(w, h) * 0.22, sp = explodeFactor * 0.42;
    const base = toneRamp('neutral', pal);
    const active = toneRamp(params.tone || 'accent', pal);
    // Substrate board
    drawIsoBox(cx, cy, sc, 0, -0.86 - sp * 0.3, 0, 2.25, 0.18, 1.3, base, pal.ink, 1.1);
    // 3 Pipeline compute chambers (Stage 1 / KV-HBM Cylinder / Stage 3)
    drawIsoBox(cx, cy, sc, -0.78, -0.42 + sp * 0.15, 0, 0.56, 0.56, 0.82, toneRamp('accent', pal), pal.ink, 1.15);
    drawIsoCyl(cx, cy, sc, 0, -0.44 + sp * 0.35, 0, 0.36, 0.78, active, pal.ink, 22, 1.15);
    drawIsoBox(cx, cy, sc, 0.78, -0.42 + sp * 0.15, 0, 0.56, 0.56, 0.82, toneRamp('ok', pal), pal.ink, 1.15);
    // Glowing data packets streaming Stage 1 -> Stage 2 -> Stage 3
    for (let i = 0; i < 6; i++) {
      const p = (tick * 0.9 + i / 6) % 1;
      const px = -0.82 + p * 1.64;
      const py = 0.26 + Math.sin(p * Math.PI * 2) * 0.08 + sp * 0.28;
      const pt = proj(px, py, 0.12, cx, cy, sc);
      ctx.save();
      ctx.fillStyle = pal.accent;
      ctx.globalAlpha = 0.25; ctx.beginPath(); ctx.arc(pt[0], pt[1], 6, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1; ctx.beginPath(); ctx.arc(pt[0], pt[1], 2.8, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
    ctx.font = '600 10.5px -apple-system, "PingFang SC", sans-serif';
    const labels = [
      { pt: proj(0.0, 0.42 + sp * 0.35, 0, cx, cy, sc), txt: params.midLabel || '核心缓存 / 张量舱' },
      { pt: proj(1.06, -0.15 + sp * 0.15, 0, cx, cy, sc), txt: params.botLabel || '流式输出级' },
    ];
    for (const c of labels) {
      const lx = Math.min(w - 140, Math.max(c.pt[0] + 12, w * 0.65));
      ctx.strokeStyle = pal.line; ctx.lineWidth = 0.9;
      ctx.beginPath(); ctx.moveTo(c.pt[0], c.pt[1]); ctx.lineTo(lx - 4, c.pt[1]); ctx.stroke();
      ctx.fillStyle = pal.ink; ctx.textAlign = 'left';
      ctx.fillText(c.txt, lx, c.pt[1] + 4);
    }
  }

  function drawBatteryCell(w, h, params, pal) {
    const cx = w * 0.42, cy = h * 0.56, sc = Math.min(w, h) * 0.24, sp = explodeFactor * 0.44;
    const soc = Math.max(0.08, Math.min(0.98, params.flowNorm ?? 0.72));
    // Anode base, Electrolyte separator, Cathode core, Positive cap
    drawIsoCyl(cx, cy, sc, 0, -0.82 - sp * 0.3, 0, 0.62, 0.42, toneRamp('neutral', pal), pal.ink, 24, 1.15);
    drawIsoCyl(cx, cy, sc, 0, -0.36, 0, 0.60, 0.26, toneRamp('warn', pal), pal.ink, 24, 1.1);
    drawIsoCyl(cx, cy, sc, 0, -0.06 + sp * 0.28, 0, 0.62, 0.32 + soc * 0.45, toneRamp(params.tone || 'ok', pal), pal.ink, 24, 1.15);
    drawIsoCyl(cx, cy, sc, 0, 0.32 + soc * 0.45 + sp * 0.55, 0, 0.24, 0.18, toneRamp('accent', pal), pal.ink, 18, 1.1);
    ctx.font = '600 10.5px -apple-system, "PingFang SC", sans-serif';
    const labels = [
      { pt: proj(0.62, 0.18 + sp * 0.28, 0, cx, cy, sc), txt: params.topLabel || ('正极活性层 (' + Math.round(soc * 100) + '%)') },
      { pt: proj(0.62, -0.22, 0, cx, cy, sc), txt: params.midLabel || '隔膜与电解质' },
      { pt: proj(0.62, -0.62 - sp * 0.3, 0, cx, cy, sc), txt: params.botLabel || '负极集流体' },
    ];
    for (const c of labels) {
      const lx = Math.min(w - 144, Math.max(c.pt[0] + 14, w * 0.63));
      ctx.strokeStyle = pal.line; ctx.lineWidth = 0.9;
      ctx.beginPath(); ctx.moveTo(c.pt[0], c.pt[1]); ctx.lineTo(lx - 4, c.pt[1]); ctx.stroke();
      ctx.fillStyle = pal.ink; ctx.textAlign = 'left';
      ctx.fillText(c.txt, lx, c.pt[1] + 4);
    }
  }

  function drawCustomAssembly(w, h, params, pal, layers) {
    // True Declarative 3D Cutaway Engine: crisp 3-tone architectural stack filling canvas cleanly!
    const count = Math.max(1, Math.min(6, layers.length));
    const cx = w * 0.34, cy = h * 0.52, sc = Math.min(w, h) * (count >= 5 ? 0.22 : count === 4 ? 0.25 : 0.28);
    const gap = 0.56 + explodeFactor * 0.34;
    const totalSpan = (count - 1) * gap;
    const baseY = -totalSpan / 2;

    // Ground shadow
    const sh = [proj(-1.12, baseY - 0.32, -0.82, cx, cy, sc), proj(1.12, baseY - 0.32, -0.82, cx, cy, sc), proj(1.12, baseY - 0.32, 0.82, cx, cy, sc), proj(-1.12, baseY - 0.32, 0.82, cx, cy, sc)];
    polyFill(sh, pal.isDark ? 'rgba(0,0,0,0.32)' : 'rgba(29,32,51,0.08)', null);

    // Draw bottom-to-top (layers[count-1] at bottom, layers[0] at top for intuitive architectural hierarchy!)
    const callouts = [];
    for (let idx = count - 1; idx >= 0; idx--) {
      const layer = layers[idx];
      const stackIdx = count - 1 - idx;
      const ly = baseY + stackIdx * gap;
      const ramp = toneRamp(layer.tone || (idx === 0 ? 'accent' : idx === count - 1 ? 'ok' : 'neutral'), pal);
      const shape = String(layer.shape || 'slab').toLowerCase();

      if (shape === 'cylinder' || shape === 'store' || shape === 'db' || shape === 'tank') {
        drawIsoCyl(cx, cy, sc, -0.40, ly - 0.14, 0, 0.35, 0.38, ramp, pal.ink, 22, 1.15);
        drawIsoCyl(cx, cy, sc, 0.40, ly - 0.14, 0, 0.35, 0.38, toneRamp('neutral', pal), pal.ink, 22, 1.15);
      } else if (shape === 'chamber' || shape === 'core' || shape === 'rack') {
        drawIsoBox(cx, cy, sc, 0, ly, 0, 1.66, 0.34, 1.06, ramp, pal.ink, 1.15);
        for (let k = -1; k <= 1; k++) {
          const led = proj(k * 0.42, ly + 0.04, 0.55, cx, cy, sc);
          ctx.fillStyle = pal.isDark ? '#F5F7FA' : pal.ink;
          ctx.globalAlpha = 0.35 + 0.5 * Math.abs(Math.sin(tick * 2 + k + idx));
          ctx.beginPath(); ctx.arc(led[0], led[1], 2.2, 0, Math.PI * 2); ctx.fill();
          ctx.globalAlpha = 1;
        }
      } else if (shape === 'chip' || shape === 'valve') {
        drawIsoBox(cx, cy, sc, 0, ly, 0, 1.28, 0.24, 0.96, ramp, pal.ink, 1.15);
      } else {
        drawIsoBox(cx, cy, sc, 0, ly, 0, 1.78, 0.24, 1.14, ramp, pal.ink, 1.15);
      }

      // Anchor from upper-right edge of each layer so leader lines never skim across lower tiers
      const anchor = proj(0.86, ly + 0.14, -0.18, cx, cy, sc);
      callouts.push({ pt: anchor, idx, label: layer.label || layer.name || layer.id, detail: layer.detail || '', tone: layer.tone || 'neutral' });
    }

    // Vertical pulse packets flowing across stack layers
    if (count >= 2) {
      for (let pIdx = 0; pIdx < 4; pIdx++) {
        const t = (tick * 0.75 + pIdx * 0.25) % 1;
        const py = baseY + (1 - t) * totalSpan + 0.12;
        const pt = proj(0, py, 0.62, cx, cy, sc);
        ctx.fillStyle = pal.accent;
        ctx.beginPath(); ctx.arc(pt[0], pt[1], 2.8, 0, Math.PI * 2); ctx.fill();
      }
    }

    // Generously spaced right-aligned leader callouts with stepped elbow leaders
    const ordered = callouts.sort((a, b) => a.idx - b.idx);
    const topBand = Math.max(36, h * 0.18);
    const botBand = h - Math.max(40, h * 0.18);
    const stepY = count > 1 ? Math.max(44, (botBand - topBand) / (count - 1)) : 0;
    const lx = Math.max(w * 0.60, Math.min(w - 168, w * 0.63));
    const elbowX = lx - 16;
    ordered.forEach((c, i) => {
      const ty = count === 1 ? h * 0.5 : Math.min(h - 24, topBand + i * stepY);
      const dotColor = c.tone === 'ok' ? pal.ok : c.tone === 'warn' ? pal.warn : c.tone === 'danger' ? pal.danger : pal.accent;
      ctx.strokeStyle = pal.line; ctx.lineWidth = 1.0;
      ctx.beginPath();
      ctx.moveTo(c.pt[0], c.pt[1]);
      ctx.lineTo(elbowX, ty);
      ctx.lineTo(lx - 6, ty);
      ctx.stroke();
      ctx.fillStyle = dotColor;
      ctx.beginPath(); ctx.arc(c.pt[0], c.pt[1], 2.6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = pal.ink; ctx.textAlign = 'left';
      ctx.font = '600 11.5px -apple-system, "PingFang SC", sans-serif';
      ctx.fillText(String(c.label).slice(0, 16), lx, ty + 3.5);
      if (c.detail) {
        ctx.fillStyle = pal.muted;
        ctx.font = '400 10px -apple-system, "PingFang SC", sans-serif';
        ctx.fillText(String(c.detail).slice(0, 20), lx, ty + 17);
      }
    });
  }

  let cachedPal = null;
  let destroyed = false;
  let parsedCustomLayers = null;
  if (container.dataset.scene3dJson) {
    try {
      const parsedCfg = JSON.parse(container.dataset.scene3dJson);
      if (Array.isArray(parsedCfg?.layers) && parsedCfg.layers.length) parsedCustomLayers = parsedCfg.layers;
    } catch {}
  }
  function readPalette() {
    const style = getComputedStyle(document.documentElement);
    const isDark = document.documentElement.dataset.theme === 'dark';
    cachedPal = {
      isDark,
      ink: isDark ? '#DCE1EA' : '#1D2033',
      muted: style.getPropertyValue('--muted').trim() || '#6B665D',
      accent: style.getPropertyValue('--accent').trim() || '#1E3BA5',
      ok: style.getPropertyValue('--ok').trim() || '#1F6F54',
      warn: style.getPropertyValue('--warn').trim() || '#A66318',
      danger: style.getPropertyValue('--danger').trim() || '#B53D29',
      line: style.getPropertyValue('--line-strong').trim() || 'rgba(0,0,0,0.22)',
    };
    return cachedPal;
  }

  let mo = null;
  if (typeof MutationObserver !== 'undefined') {
    mo = new MutationObserver(() => {
      cachedPal = null;
      if (!destroyed) drawFrame(false);
    });
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'data-register'] });
  }

  function drawFrame(loop = true) {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const rect = canvas.getBoundingClientRect();
    const w = Math.max(280, Math.round(rect.width || 520));
    const h = Math.max(240, Math.round(rect.height || 290));
    if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
      canvas.width = w * dpr; canvas.height = h * dpr;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    const pal = cachedPal || readPalette();

    const reduced = prefersReducedMotion();
    if (!dragging && !reduced) {
      az += velAz; el = Math.max(0.18, Math.min(1.08, el + velEl));
      velAz *= 0.9; velEl *= 0.9;
      if (Math.abs(velAz) < 0.0004) velAz = 0;
      if (Math.abs(velEl) < 0.0004) velEl = 0;
    }
    intro = reduced ? 1 : Math.min(1, intro + 0.06);
    const targetExp = exploded ? 1 : 0;
    explodeFactor = reduced ? targetExp : explodeFactor + (targetExp - explodeFactor) * 0.14;
    if (!reduced) tick += 0.032;

    const params = getParams ? getParams() : {};
    const customLayers = Array.isArray(params.layers) && params.layers.length ? params.layers : parsedCustomLayers;
    if (customLayers && customLayers.length && (preset === 'custom' || !['espresso-machine', 'server-rack', 'token-bucket', 'pipeline-stage', 'battery-cell'].includes(preset))) {
      drawCustomAssembly(w, h, params, pal, customLayers);
    } else if (preset === 'espresso-machine') {
      drawEspressoMachine(w, h, params, pal);
    } else if (preset === 'token-bucket') {
      drawTokenBucket(w, h, params, pal);
    } else if (preset === 'pipeline-stage') {
      drawPipelineStage(w, h, params, pal);
    } else if (preset === 'battery-cell') {
      drawBatteryCell(w, h, params, pal);
    } else {
      drawGenericMachine(w, h, params, pal);
    }

    if (loop && inViewport && !document.hidden && !reduced) {
      rafId = requestAnimationFrame(() => drawFrame(true));
    } else {
      rafId = null;
    }
  }

  function ensureLoop() {
    if (prefersReducedMotion()) { drawFrame(false); return; }
    if (!rafId && inViewport && !document.hidden) rafId = requestAnimationFrame(() => drawFrame(true));
  }

  let io = null;
  if ('IntersectionObserver' in window) {
    io = new IntersectionObserver((entries) => {
      if (destroyed) return;
      inViewport = entries[0]?.isIntersecting ?? true;
      if (inViewport) ensureLoop();
      else if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
    }, { threshold: 0.05 });
    io.observe(canvas);
  }
  const onVisChange = () => {
    if (destroyed) return;
    if (!document.hidden && inViewport) ensureLoop();
    else if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
  };
  document.addEventListener('visibilitychange', onVisChange);

  drawFrame(false);
  ensureLoop();
  return {
    redraw: () => { if (!destroyed) { cachedPal = null; drawFrame(false); } },
    destroy: () => {
      destroyed = true;
      if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
      io?.disconnect();
      mo?.disconnect();
      document.removeEventListener('visibilitychange', onVisChange);
    },
  };
}
`;
}
