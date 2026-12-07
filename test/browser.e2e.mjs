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
import { compileManuscript, compileStageFragment } from '../src/core/compiler.mjs';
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

  const studio = await startStudioServer({
    port: 0,
    staticDirs: [distDir],
    sourceDirs: [path.join(ROOT, 'examples')],
  });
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
        srcPath: path.join(ROOT, 'examples', f),
      });

      const audit = await auditHtmlPage(`${studio.url}/works/${id}.html`, {
        screenshotDir: SHOTS_DIR,
        name: id,
        fullPage: ['02-payment-architecture', '03-feature-decision-plan', '04-espresso-causal-lab', '06-tcp-protocol-deepdive'].includes(id),
        captureMobile: id === '01-skyshow-explainer' || id === '04-espresso-causal-lab' || id === '06-tcp-protocol-deepdive',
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
      assert.equal(audit.desktop.designLint?.ok, true, `${id}: Design Lint failed: ${JSON.stringify(audit.desktop.designLint)}`);
      assert.equal(audit.interactions.popoverTogglesCleanly, true, `${id}: Appearance popover must open & toggle off`);
      assert.ok((audit.interactions.cls ?? 0) <= 0.05, `${id}: Unexpected layout shift CLS=${audit.interactions.cls}`);
      results.push({ id, ok: audit.ok, desktopOverflow: audit.desktop.overflow, mobileOverflow: audit.mobile.overflow, designLint: audit.desktop.designLint, interactions: audit.interactions });
    }

    // Also audit self-scanned SkyShow repo architecture
    const scanned = scanCodebase(ROOT);
    const selfCompiled = compileManuscript(scanned.manuscript, { workId: '07-skyshow-self-arch' });
    const selfPath = path.join(distDir, '07-skyshow-self-arch.html');
    fs.writeFileSync(selfPath, selfCompiled.html, 'utf8');
    const selfAudit = await auditHtmlPage(`${studio.url}/works/07-skyshow-self-arch.html`, {
      screenshotDir: SHOTS_DIR,
      name: '07-skyshow-self-arch',
    });
    assert.equal(selfAudit.ok, true, `Self-arch L3 audit failed: ${JSON.stringify(selfAudit)}`);
    results.push({ id: '07-skyshow-self-arch', ok: selfAudit.ok, desktopOverflow: selfAudit.desktop.overflow, mobileOverflow: selfAudit.mobile.overflow });

    // Audit Studio Workbench UI + ZERO-button instant auto-save + reduced-motion + Respond bridge
    const studioCheck = await withHeadlessChrome(async ({ send, evalJs, navigate, setViewport, screenshot }) => {
      await setViewport(1440, 900, 2);
      await navigate(`${studio.url}/`);
      await screenshot(path.join(SHOTS_DIR, 'studio-works.png'));

      // Open Settings tab, click mode card ONCE -> verify INSTANT auto-save + restored cfgAutoLearn inside More Details
      const savedPref = await evalJs(`(async () => {
        document.querySelector('[data-tab="settings"]').click();
        await new Promise(r => setTimeout(r, 150));
        document.querySelector('[data-pick-mode="plan"]').click();
        document.getElementById('toggleAdvBtn').click();
        await new Promise(r => setTimeout(r, 250));
        const res = await fetch('/api/config').then(r => r.json());
        return {
          mode: res.config.preferredMode,
          hasSaveBtn: Boolean(document.getElementById('saveCfgBtn')),
          hasAutoLearn: Boolean(document.getElementById('cfgAutoLearn')),
          swatchCount: document.querySelectorAll('.swatch-card').length,
        };
      })()`);
      await screenshot(path.join(SHOTS_DIR, 'studio-settings.png'));

      // Verify 1:1 Live Direction Filmstrip (auto-shown for unlocked works, switches 1/2/3 live, opens 3-col side-by-side, and folds on Lock!)
      const tastingCheck = await evalJs(`(async () => {
        document.querySelector('[data-tab="works"]').click();
        await new Promise(r => setTimeout(r, 200));
        const items = [...document.querySelectorAll('.work-item')];
        const target = items.find(el => el.textContent.includes('意式浓缩')) || items[0];
        target?.click();
        await new Promise(r => setTimeout(r, 250));
        const stripAutoVisible = !document.getElementById('dirStripWrap').classList.contains('is-closed');
        // Click direction 2 (broadsheet-swiss) in 1:1 live canvas
        document.querySelector('[data-dir-pick="broadsheet-swiss"]').click();
        await new Promise(r => setTimeout(r, 450));
        const switchedSrc = document.getElementById('previewFrame')?.getAttribute('src') || '';
        return { stripAutoVisible, switchedSrc };
      })()`);
      await screenshot(path.join(SHOTS_DIR, 'studio-filmstrip.png'));

      const sideBySide = await evalJs(`(async () => {
        document.getElementById('tastingBtn').click();
        await new Promise(r => setTimeout(r, 650));
        const cols = document.querySelectorAll('.tasting-col iframe').length;
        return { cols };
      })()`);
      await screenshot(path.join(SHOTS_DIR, 'studio-tasting-3dir.png'));

      // Lock direction -> strip folds away cleanly
      const lockCheck = await evalJs(`(async () => {
        document.getElementById('lockDirBtn').click();
        await new Promise(r => setTimeout(r, 350));
        const foldedAfterLock = document.getElementById('dirStripWrap').classList.contains('is-closed');
        return { foldedAfterLock };
      })()`);
      tastingCheck.cols = sideBySide.cols;
      tastingCheck.foldedAfterLock = lockCheck.foldedAfterLock;

      // Also verify all 3 structural tasting pages directly in real Chrome (Design Lint + 0px overflow)
      const dirReports = [];
      for (const dirId of ['monograph-editorial', 'broadsheet-swiss', 'cockpit-rams']) {
        await setViewport(1440, 900, 2);
        await navigate(`${studio.url}/works/04-espresso-causal-lab.tasting/${dirId}.html`);
        const info = await evalJs(`(() => ({
          layout: document.documentElement.dataset.layout,
          overflow: document.documentElement.scrollWidth - window.innerWidth,
          hasBroadsheet: Boolean(document.querySelector('.sky-broadsheet-grid')),
          hasCockpit: Boolean(document.querySelector('.sky-cockpit-wrap')),
          hasCurveChart: Boolean(document.querySelector('.sky-chart-svg')),
          casesCount: document.querySelectorAll('.sky-case').length,
        }))()`);
        dirReports.push({ dirId, ...info });
      }
      tastingCheck.dirReports = dirReports;

      // Verify real native Chrome PDF + Zero-Dep Editable PPTX export via /api/export
      const pdfExport = await evalJs(`(async () => {
        const res = await fetch('/api/export', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ workId: '01-skyshow-explainer', format: 'pdf' }),
        }).then(r => r.json());
        if (!res.ok) return { ok: false };
        const buf = await fetch(res.downloadUrl).then(r => r.arrayBuffer());
        const head = new TextDecoder().decode(new Uint8Array(buf.slice(0, 5)));
        const pRes = await fetch('/api/export', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ workId: '04-espresso-causal-lab', format: 'pptx' }),
        }).then(r => r.json());
        const pBuf = pRes.ok ? await fetch(pRes.downloadUrl).then(r => r.arrayBuffer()) : new ArrayBuffer(0);
        const pBytes = new Uint8Array(pBuf);
        return { ok: true, head, bytes: buf.byteLength, pptxOk: pRes.ok && pBytes[0] === 0x50 && pBytes[1] === 0x4b, pptxBytes: pBuf.byteLength };
      })()`);

      // Verify 3-state Plan Tree depth pill + Call-Stack Jump + Diff Code + Composer Live Goto & Pin Jump
      await navigate(`${studio.url}/works/03-feature-decision-plan.html`);
      const planPill = await evalJs(`(() => {
        const root = document.querySelector('[data-plan-root]');
        document.querySelector('[data-plan-depth="overview"]')?.click();
        const ovCollapsed = root.querySelectorAll('.sky-claim[data-depth="1"].is-collapsed').length;
        // Click composer main CTA -> genuinely transitions to Scheduled Queue (pane 1)!
        document.querySelector('[data-mock-goto="1"]')?.click();
        const mockGotoWorked = document.querySelector('[data-mock-pane="1"]')?.classList.contains('is-active');
        // Click call-stack jump -> auto-expands collapsed diff claim!
        const jumpBtn = document.querySelector('[data-call-jump="server/scheduled/worker.ts:41"]');
        jumpBtn?.click();
        const jumpedTarget = document.querySelector('[data-claim-at="server/scheduled/worker.ts:41"]');
        const jumpExpanded = Boolean(jumpedTarget && !jumpedTarget.classList.contains('is-collapsed'));
        document.querySelector('[data-plan-depth="all"]')?.click();
        const allCollapsed = root.querySelectorAll('.sky-claim.is-collapsed').length;
        const diffLines = document.querySelectorAll('.sky-code-line[data-diff="add"]').length;
        return { ovCollapsed, allCollapsed, mockPaneActive: mockGotoWorked, jumpExpanded, diffLines };
      })()`);

      // Verify v1.5 TCP 12-col Bento side-by-side + Packet-Loss Scenario + A->B Route Probe
      await navigate(`${studio.url}/works/06-tcp-protocol-deepdive.html`);
      const bentoCheck = await evalJs(`(() => {
        const secA = document.querySelector('#sec_tcp_handshake')?.getBoundingClientRect();
        const secB = document.querySelector('#sec_why_three')?.getBoundingClientRect();
        const sideBySide = Boolean(secA && secB && Math.abs(secA.top - secB.top) < 24 && secB.left >= secA.right - 2);
        // Click packet-loss scenario on 3-way handshake
        const hsWrap = document.querySelector('[data-topology="tcp_handshake"]');
        hsWrap?.querySelector('[data-topo-scenario="1"]')?.click();
        const scenarioFaulted = Boolean(hsWrap?.querySelector('.sky-node.is-fault'));
        // Test A->B Route Probe on TCP state-machine
        const fsmWrap = document.querySelector('[data-topology="tcp_fsm"]');
        fsmWrap?.querySelector('[data-topo-probe]')?.click();
        fsmWrap?.querySelector('[data-node-id="closed"]')?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
        fsmWrap?.querySelector('[data-node-id="time_wait"]')?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
        const probeText = fsmWrap?.querySelector('[data-topo-inspector]')?.textContent || '';
        return { sideBySide, scenarioFaulted, probeOk: probeText.includes('最短路径') && probeText.includes('TIME_WAIT') };
      })()`);

      // Verify Espresso Cross-Block Living Resonance (Bidirectional Curve Scrubbing + Reverse Symptom Card -> Machine!)
      await navigate(`${studio.url}/works/04-espresso-causal-lab.html`);
      const espressoV1 = await evalJs(`(async () => {
        const pullBtn = document.querySelector('[data-3d-pull]');
        const phBefore = document.querySelector('[data-ph-lbl]')?.textContent || '';
        // 1) Bidirectional Curve Scrubbing: click on the 0-45s SVG curve near ~38s -> inverse-dials grind slider & sandbox!
        const svg = document.querySelector('[data-chart-bind="espresso_lab"] .sky-chart-svg');
        const grindBefore = Number(document.querySelector('[data-sb-ctrl="grind"]')?.value || 0);
        if (svg) {
          const r = svg.getBoundingClientRect();
          const clickX = r.left + r.width * 0.84;
          const clickY = r.top + r.height * 0.5;
          svg.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, clientX: clickX, clientY: clickY, pointerId: 1 }));
          svg.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, clientX: clickX, clientY: clickY, pointerId: 1 }));
        }
        const grindAfterScrub = Number(document.querySelector('[data-sb-ctrl="grind"]')?.value || 0);
        const scrubHint = document.querySelector('[data-chart-scrub-hint]')?.textContent || '';
        // 2) Click "复现酸水" on defect card -> dials machine to sour shot & shifts SVG curve playhead!
        document.querySelector('[data-resonate-sb="espresso_lab"]')?.click();
        await new Promise(r => setTimeout(r, 420));
        const phAfter = document.querySelector('[data-ph-lbl]')?.textContent || '';
        const resonatingCount = document.querySelectorAll('.sky-case.is-resonating').length;
        const liveBarText = document.querySelector('[data-chart-live-bar]')?.textContent || '';
        // 3) Check 3D drag hint dismissal on pointerdown
        const c3d = document.querySelector('[data-scene3d-canvas]');
        c3d?.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, clientX: 200, clientY: 200, pointerId: 2 }));
        c3d?.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, clientX: 200, clientY: 200, pointerId: 2 }));
        const hintDismissed = Boolean(document.querySelector('[data-3d-hint]')?.classList.contains('is-dismissed'));
        return {
          hasPullBtn: Boolean(pullBtn),
          canvasOk: document.querySelector('[data-scene3d-canvas]')?.width > 400,
          playheadSynced: phBefore.includes('当前') && phAfter !== phBefore,
          curveScrubInverseWorked: grindAfterScrub !== grindBefore && scrubHint.includes('已联动反推'),
          hintDismissed,
          resonatingCount,
          liveBarOk: liveBarText.includes('%'),
        };
      })()`);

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
        document.querySelector('[data-comment-target]')?.click();
        const inp = document.querySelector('.sky-inline-comment-box input');
        inp.value = '把默认重试改成 2 次';
        document.querySelector('[data-save-cmt]').click();
        const added = document.querySelectorAll('.sky-comment-pill').length;
        document.querySelector('.sky-comment-pill button').click();
        const removed = document.querySelectorAll('.sky-comment-pill').length;
        document.querySelector('.sky-toast-undo')?.click();
        const restored = document.querySelectorAll('.sky-comment-pill').length;

        document.querySelector('[data-open-respond]').click();
        document.querySelector('[data-send-respond]').click();
        await new Promise(r => setTimeout(r, 500));
        const fb = await fetch('/api/feedback').then(r => r.json());
        return { added, removed, restored, sentCount: fb.feedback.length };
      })()`);
      // Verify MCP App Shell in real Chrome across 480px Antigravity Side Pane & 1280px Global Studio!
      const appShellPath = path.join(ROOT, 'dist', 'app-shell.html');
      let mcpAppCheck = { skipped: true };
      if (fs.existsSync(appShellPath)) {
        const espSrc = fs.readFileSync(path.join(ROOT, 'examples', '04-espresso-causal-lab.skyshow.md'), 'utf8');
        const espFrag = compileStageFragment(espSrc, { workId: '04-espresso-causal-lab', disableLedger: true });
        const mockWorks = exampleFiles.map((f) => {
          const id = f.replace(/\.skyshow\.md$/, '');
          const c = compileStageFragment(fs.readFileSync(path.join(ROOT, 'examples', f), 'utf8'), { workId: id, disableLedger: true });
          return { id, title: c.meta.title, mode: c.meta.mode, register: c.meta.register, layout: c.meta.layout };
        });

        await setViewport(480, 900, 2);
        await navigate(`file://${appShellPath}`);
        const sidePaneMetrics = await evalJs(`(async () => {
          window.__SKYSHOW_TEST_MOUNT__(${JSON.stringify({
            mainHtml: espFrag.mainHtml,
            meta: espFrag.meta,
            hasBento: espFrag.hasBento,
            works: mockWorks,
            hostCaps: { message: true, updateModelContext: true },
          }).replace(/</g, '\\u003c')});
          await new Promise(r => setTimeout(r, 320));
          const railHidden = getComputedStyle(document.querySelector('.shell-rail')).display === 'none';
          const overflow = document.documentElement.scrollWidth - window.innerWidth;
          const rRight = document.querySelector('.sky-sb-right')?.getBoundingClientRect();
          const rLeft = document.querySelector('.sky-sb-left')?.getBoundingClientRect();
          const machineAboveSliders = Boolean(rRight && rLeft && rRight.top < rLeft.top);
          return { railHidden, overflow, machineAboveSliders };
        })()`);
        await screenshot(path.join(SHOTS_DIR, 'mcp-app-sidepane-espresso.png'));

        // Scroll right onto the 3D Espresso Sandbox at 480px so visual review verifies 3D-above-sliders & 0px overflow!
        await evalJs(`(async () => {
          const sb = document.querySelector('.sky-sandbox');
          sb?.scrollIntoView({ behavior: 'instant', block: 'start' });
          await new Promise(r => setTimeout(r, 240));
        })()`);
        await screenshot(path.join(SHOTS_DIR, 'mcp-app-sidepane-sandbox.png'));

        const sidePaneSettings = await evalJs(`(async () => {
          document.getElementById('menuOpenSettingsBtn')?.click();
          await new Promise(r => setTimeout(r, 180));
          const hasTrig = document.querySelectorAll('[data-set-trig]').length === 2;
          const swatches = document.querySelectorAll('[data-set-reg]').length;
          const hasBackBtn = getComputedStyle(document.getElementById('topBackCanvasBtn')).display !== 'none';
          const scrollReset = document.getElementById('shellMainScroll')?.scrollTop === 0;
          const overflow = document.documentElement.scrollWidth - window.innerWidth;
          return { hasTrig, swatches, hasBackBtn, scrollReset, overflow };
        })()`);
        await screenshot(path.join(SHOTS_DIR, 'mcp-app-sidepane-settings.png'));

        await setViewport(1280, 860, 2);
        await navigate(`file://${appShellPath}`);
        const globalStudio = await evalJs(`(async () => {
          window.__SKYSHOW_TEST_MOUNT__(${JSON.stringify({
            mainHtml: espFrag.mainHtml,
            meta: espFrag.meta,
            hasBento: espFrag.hasBento,
            works: mockWorks,
            hostCaps: { message: false, updateModelContext: false },
          }).replace(/</g, '\\u003c')});
          await new Promise(r => setTimeout(r, 320));
          const railVisible = getComputedStyle(document.querySelector('.shell-rail')).display !== 'none';
          const overflow = document.documentElement.scrollWidth - window.innerWidth;
          return { railVisible, overflow };
        })()`);
        await screenshot(path.join(SHOTS_DIR, 'mcp-app-global-studio.png'));
        mcpAppCheck = { sidePaneMetrics, sidePaneSettings, globalStudio };
      }

      return { savedPref, tastingCheck, pdfExport, planPill, bentoCheck, espressoV1, reducedMotionOk, sentStats, mcpAppCheck };
    });

    assert.equal(studioCheck.savedPref.mode, 'plan', 'Studio instant auto-save failed');
    assert.equal(studioCheck.savedPref.hasSaveBtn, false, 'Studio must not require a manual Save button');
    assert.equal(studioCheck.savedPref.hasAutoLearn, true, 'Restored autoLearnPriority toggle must exist in More Details');
    assert.equal(studioCheck.savedPref.swatchCount, 8, 'Studio Settings must expose all 8 registers (auto + 7 bespoke palettes) in a balanced 4x2 grid');
    assert.equal(studioCheck.tastingCheck.stripAutoVisible, true, '1:1 direction filmstrip must open automatically for unlocked works');
    assert.ok(studioCheck.tastingCheck.switchedSrc.includes('broadsheet-swiss'), 'Clicking direction 2 must switch 1:1 preview live');
    assert.equal(studioCheck.tastingCheck.cols, 3, 'Side-by-side tasting must render 3 live frames');
    assert.equal(studioCheck.tastingCheck.foldedAfterLock, true, 'Locking direction must cleanly fold away the filmstrip');
    assert.deepEqual(
      studioCheck.tastingCheck.dirReports.map((d) => ({ layout: d.layout, overflow: d.overflow, curve: d.hasCurveChart, cases: d.casesCount })),
      [
        { layout: 'monograph', overflow: 0, curve: true, cases: 4 },
        { layout: 'broadsheet', overflow: 0, curve: true, cases: 4 },
        { layout: 'cockpit', overflow: 0, curve: true, cases: 4 },
      ],
      'All 3 structural layouts must render rich curves + 4 cases cleanly with 0px overflow'
    );
    assert.equal(studioCheck.tastingCheck.dirReports[1].hasBroadsheet, true, 'Broadsheet must render real 2-col grid');
    assert.equal(studioCheck.tastingCheck.dirReports[2].hasCockpit, true, 'Cockpit must render real hero-first cockpit');
    assert.equal(studioCheck.pdfExport.ok, true, 'Native Chrome PDF export must succeed');
    assert.equal(studioCheck.pdfExport.head, '%PDF-', 'Exported PDF must have valid %PDF- binary header');
    assert.equal(studioCheck.pdfExport.pptxOk, true, 'Native zero-dep editable PPTX export must produce valid PK ZIP OOXML');
    assert.equal(studioCheck.planPill.mockPaneActive, true, 'Interactive UI mockup tabs must switch cleanly');
    assert.equal(studioCheck.planPill.jumpExpanded, true, 'Call-stack jump must auto-expand & locate matching diff claim');
    assert.ok(studioCheck.planPill.diffLines >= 5, 'Plan tree must render syntax-highlighted diff lines');
    assert.ok(studioCheck.planPill.ovCollapsed >= 1 && studioCheck.planPill.allCollapsed === 0, '3-state plan pill must control overview/all cleanly');
    assert.equal(studioCheck.bentoCheck.sideBySide, true, 'TCP 12-col Bento panels A (span=8) and B (span=4) must align side-by-side on desktop');
    assert.equal(studioCheck.bentoCheck.scenarioFaulted, true, 'TCP packet-loss scenario button must mark faulted node');
    assert.equal(studioCheck.bentoCheck.probeOk, true, 'A->B Route Probe must trace shortest path on TCP state machine');
    assert.equal(studioCheck.espressoV1.hasPullBtn, true, 'Espresso lab must expose interactive Pull Shot button');
    assert.equal(studioCheck.espressoV1.canvasOk, true, 'Espresso 3D canvas must render at retina resolution');
    assert.equal(studioCheck.espressoV1.playheadSynced, true, 'Dragging/resonating Espresso sandbox must move live SVG playhead on 0-45s curve');
    assert.equal(studioCheck.espressoV1.curveScrubInverseWorked, true, 'Clicking/dragging directly on 0-45s curve must inverse-solve and dial Sandbox sliders!');
    assert.equal(studioCheck.espressoV1.hintDismissed, true, '3D drag hint pill must fade out once user interacts with 3D canvas');
    assert.ok(studioCheck.espressoV1.resonatingCount >= 1, 'Matching real-world symptom card must resonate live');
    assert.equal(studioCheck.espressoV1.liveBarOk, true, 'Curve live flavor composition readout must display percentages');
    assert.equal(studioCheck.reducedMotionOk, true, 'prefers-reduced-motion: reduce must collapse transitions');
    assert.equal(studioCheck.sentStats.added, 1);
    assert.equal(studioCheck.sentStats.removed, 0);
    assert.equal(studioCheck.sentStats.restored, 1, 'Undo comment removal must restore cleanly');
    assert.equal(studioCheck.sentStats.sentCount, 1, 'Live browser Respond -> Studio webhook roundtrip failed');
    assert.equal(studioCheck.mcpAppCheck.sidePaneMetrics.railHidden, true, 'Side pane (480px) must hide left rail for 100% canvas focus');
    assert.equal(studioCheck.mcpAppCheck.sidePaneMetrics.overflow, 0, 'Side pane (480px) must have 0px horizontal overflow');
    assert.equal(studioCheck.mcpAppCheck.sidePaneMetrics.machineAboveSliders, true, 'Side pane (480px) must stack 3D machine ABOVE sliders for hand-eye ergonomics');
    assert.equal(studioCheck.mcpAppCheck.sidePaneSettings.hasTrig, true, 'Side pane Settings must expose proactive/explicit triggerPolicy toggle');
    assert.equal(studioCheck.mcpAppCheck.sidePaneSettings.swatches, 8, 'Side pane Settings must expose all 8 visual swatches');
    assert.equal(studioCheck.mcpAppCheck.sidePaneSettings.hasBackBtn, true, 'Side pane Settings must display explicit Back to Canvas button');
    assert.equal(studioCheck.mcpAppCheck.sidePaneSettings.scrollReset, true, 'Switching from scrolled canvas into Settings must reset scrollTop to 0');
    assert.equal(studioCheck.mcpAppCheck.sidePaneSettings.overflow, 0, 'Side pane Settings must have 0px overflow');
    assert.equal(studioCheck.mcpAppCheck.globalStudio.railVisible, true, 'Global Studio (1280px) must reveal curatorial left rail');
    assert.equal(studioCheck.mcpAppCheck.globalStudio.overflow, 0, 'Global Studio (1280px) must have 0px overflow');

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
