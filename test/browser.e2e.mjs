/**
 * L3 Real Google Chrome CDP End-to-End Verification & Visual Capture Suite.
 * Audits all 5 flagship examples + self-scanned repo + live Studio Workbench
 * across 1440px desktop & 390px mobile viewports and verifies interactive states.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { compileManuscript } from '../src/core/compiler.mjs';
import { scanCodebase } from '../src/adapters/codebase-scanner.mjs';
import { auditHtmlPage, withHeadlessChrome } from '../src/adapters/browser-audit.mjs';
import { startStudioServer } from '../src/studio/server.mjs';
import { registerWork } from '../src/core/config.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const SHOTS_DIR = path.join(ROOT, 'test-artifacts', 'shots');
fs.mkdirSync(SHOTS_DIR, { recursive: true });

async function main() {
  const prevHome = process.env.SKYSHOW_HOME;
  const tempHome = fs.mkdtempSync(path.join(os.tmpdir(), 'skyshow-e2e-'));
  process.env.SKYSHOW_HOME = tempHome;
  const distDir = path.join(ROOT, 'dist', 'examples');
  fs.mkdirSync(distDir, { recursive: true });

  const studio = await startStudioServer({ port: 0, staticDirs: [distDir] });
  const results = [];

  try {
    const exampleFiles = fs.readdirSync(path.join(ROOT, 'examples')).filter((f) => f.endsWith('.skyshow.md')).sort();
    for (const f of exampleFiles) {
      const id = f.replace(/\.skyshow\.md$/, '');
      const src = fs.readFileSync(path.join(ROOT, 'examples', f), 'utf8');
      const compiled = compileManuscript(src, { workId: id, bridgeUrl: `${studio.url}/api/respond` });
      assert.equal(compiled.ok, true, `${f} compile failed`);
      const outPath = path.join(distDir, `${id}.html`);
      fs.writeFileSync(outPath, compiled.html, 'utf8');
      registerWork({
        id,
        title: compiled.ir.meta.title,
        subtitle: compiled.ir.meta.subtitle,
        mode: compiled.ir.style.mode,
        register: compiled.ir.style.register,
        theme: compiled.ir.style.theme,
        htmlPath: outPath,
      });

      const audit = await auditHtmlPage(`${studio.url}/works/${id}.html`, {
        screenshotDir: SHOTS_DIR,
        name: id,
        captureMobile: id === '01-skyshow-explainer' || id === '04-espresso-causal-lab',
      });
      assert.equal(audit.available, true, 'Expected local Chrome for L3 audit');
      assert.equal(audit.ok, true, `L3 Audit failed for ${id}: ${JSON.stringify(audit)}`);
      assert.equal(audit.interactions.themeToggled, true, `${id}: theme toggle failed`);
      assert.equal(audit.interactions.deckEntered, true, `${id}: deck toggle failed`);
      if (id.includes('payment')) {
        assert.equal(audit.interactions.topologyToggleOff, true, 'Second click on topology node must cleanly toggle off');
        assert.ok(audit.interactions.topologyActiveNodes >= 2, 'Topology replay must activate nodes');
      }
      if (id.includes('espresso')) {
        assert.equal(audit.interactions.sandboxReactive, true, 'Sandbox slider must recompute live output');
        assert.equal(audit.desktop.canvasCount, 1, '3D cutaway canvas must render');
        assert.ok(audit.interactions.frameMedianMs <= 34, `Sandbox frame pacing degraded: ${audit.interactions.frameMedianMs}ms`);
      }
      if (id.includes('decision-plan')) {
        assert.ok(audit.interactions.askAnswered >= 1, 'Plan ask selection must mark answered');
        assert.equal(audit.interactions.schemaRevertWorks, true, 'Schema edit + revert must work cleanly');
      }
      assert.equal(audit.interactions.popoverTogglesCleanly, true, `${id}: Appearance popover must open & toggle off`);
      assert.ok((audit.interactions.cls ?? 0) <= 0.05, `${id}: Unexpected layout shift CLS=${audit.interactions.cls}`);
      results.push({ id, ok: audit.ok, desktopOverflow: audit.desktop.overflow, mobileOverflow: audit.mobile.overflow, interactions: audit.interactions });
    }

    // Also audit self-scanned SkyShow repo architecture
    const scanned = scanCodebase(ROOT);
    const selfCompiled = compileManuscript(scanned.manuscript, { workId: '06-skyshow-self-arch' });
    const selfPath = path.join(distDir, '06-skyshow-self-arch.html');
    fs.writeFileSync(selfPath, selfCompiled.html, 'utf8');
    const selfAudit = await auditHtmlPage(`${studio.url}/works/06-skyshow-self-arch.html`, {
      screenshotDir: SHOTS_DIR,
      name: '06-skyshow-self-arch',
    });
    assert.equal(selfAudit.ok, true, `Self-arch L3 audit failed: ${JSON.stringify(selfAudit)}`);
    results.push({ id: '06-skyshow-self-arch', ok: selfAudit.ok, desktopOverflow: selfAudit.desktop.overflow, mobileOverflow: selfAudit.mobile.overflow });

    // Audit Studio Workbench UI + ZERO-button instant auto-save + reduced-motion + Respond bridge
    const studioCheck = await withHeadlessChrome(async ({ send, evalJs, navigate, setViewport, screenshot }) => {
      await setViewport(1440, 900, 2);
      await navigate(`${studio.url}/`);
      await screenshot(path.join(SHOTS_DIR, 'studio-works.png'));

      // Open Settings tab, click mode card ONCE -> verify INSTANT auto-save (no Save button!)
      const savedPref = await evalJs(`(async () => {
        document.querySelector('[data-tab="settings"]').click();
        await new Promise(r => setTimeout(r, 150));
        document.querySelector('[data-pick-mode="plan"]').click();
        await new Promise(r => setTimeout(r, 300));
        const res = await fetch('/api/config').then(r => r.json());
        return { mode: res.config.preferredMode, hasSaveBtn: Boolean(document.getElementById('saveCfgBtn')) };
      })()`);
      await screenshot(path.join(SHOTS_DIR, 'studio-settings.png'));

      // Emulate OS prefers-reduced-motion: reduce and verify CSS transition collapses cleanly
      await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
      await navigate(`${studio.url}/works/04-espresso-causal-lab.html`);
      const reducedMotionOk = await evalJs(`(() => {
        const dur = getComputedStyle(document.body).transitionDuration;
        return parseFloat(dur) <= 0.001 && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      })()`);
      await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }] });

      // Navigate to 03-feature-decision-plan, select option, add & undo comment, then send Respond
      await navigate(`${studio.url}/works/03-feature-decision-plan.html`);
      const sentStats = await evalJs(`(async () => {
        document.querySelector('.sky-opt input').click();
        // Test inline comment + remove + Undo
        document.querySelector('[data-comment-target]')?.click();
        const inp = document.querySelector('.sky-inline-comment-box input');
        inp.value = '把默认重试改成 2 次';
        document.querySelector('[data-save-cmt]').click();
        const added = document.querySelectorAll('.sky-comment-pill').length;
        document.querySelector('.sky-comment-pill button').click(); // remove
        const removed = document.querySelectorAll('.sky-comment-pill').length;
        document.querySelector('.sky-toast-undo')?.click(); // undo!
        const restored = document.querySelectorAll('.sky-comment-pill').length;

        document.querySelector('[data-open-respond]').click();
        document.querySelector('[data-send-respond]').click();
        await new Promise(r => setTimeout(r, 500));
        const fb = await fetch('/api/feedback').then(r => r.json());
        return { added, removed, restored, sentCount: fb.feedback.length };
      })()`);
      return { savedPref, reducedMotionOk, sentStats };
    });

    assert.equal(studioCheck.savedPref.mode, 'plan', 'Studio instant auto-save failed');
    assert.equal(studioCheck.savedPref.hasSaveBtn, false, 'Studio must not require a manual Save button');
    assert.equal(studioCheck.reducedMotionOk, true, 'prefers-reduced-motion: reduce must collapse transitions');
    assert.equal(studioCheck.sentStats.added, 1);
    assert.equal(studioCheck.sentStats.removed, 0);
    assert.equal(studioCheck.sentStats.restored, 1, 'Undo comment removal must restore cleanly');
    assert.equal(studioCheck.sentStats.sentCount, 1, 'Live browser Respond -> Studio webhook roundtrip failed');

    console.log(JSON.stringify({ ok: true, L3_chrome_verified: true, results, studioCheck, shotsDir: SHOTS_DIR }, null, 2));
  } finally {
    studio.server.closeAllConnections?.();
    studio.server.close();
    if (prevHome === undefined) delete process.env.SKYSHOW_HOME;
    else process.env.SKYSHOW_HOME = prevHome;
    fs.rmSync(tempHome, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
