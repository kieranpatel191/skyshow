import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { startStudioServer } from '../src/studio/server.mjs';

test('Studio HTTP server supports preference persistence, live compile, and Respond webhook loop', async () => {
  const prev = process.env.SKYSHOW_HOME;
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'skyshow-studio-'));
  process.env.SKYSHOW_HOME = dir;
  const studio = await startStudioServer({ port: 0 });
  try {
    // 1. Studio HTML page loads cleanly
    const homeRes = await fetch(`${studio.url}/`);
    assert.equal(homeRes.status, 200);
    const homeHtml = await homeRes.text();
    assert.ok(homeHtml.includes('SkyShow Studio'));

    // 2. Save workflow preferences via PUT /api/config
    const putRes = await fetch(`${studio.url}/api/config`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        preferredMode: 'sandbox',
        defaultRegister: 'editorial',
        defaultTheme: 'dark',
      }),
    });
    assert.equal(putRes.status, 200);
    const putData = await putRes.json();
    assert.equal(putData.config.preferredMode, 'sandbox');
    assert.equal(putData.config.defaultTheme, 'dark');

    // 3. Compile manuscript via POST /api/compile and fetch rendered HTML
    const compRes = await fetch(`${studio.url}/api/compile`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        workId: 'studio-live-1',
        source: `---\ntitle: Studio 测试作品\n---\n:::verdict\nlead: 编译并验证双轨回传\n:::\n:::ask id="q1" title="同意吗？"\n- 同意\n- 再看看\n:::`,
      }),
    });
    assert.equal(compRes.status, 200);
    const compData = await compRes.json();
    assert.equal(compData.ok, true);
    const pageRes = await fetch(compData.url);
    assert.equal(pageRes.status, 200);
    const pageHtml = await pageRes.text();
    assert.ok(pageHtml.includes('Studio 测试作品'));

    // 4. Submit Respond decision -> appears in /api/feedback
    const fbRes = await fetch(`${studio.url}/api/respond`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        workId: 'studio-live-1',
        title: 'Studio 测试作品',
        decisions: [{ id: 'q1', title: '同意吗？', selected: ['同意'] }],
        markdown: '# SkyShow 回传决策\n- 同意',
      }),
    });
    assert.equal(fbRes.status, 200);
    const inbox = await fetch(`${studio.url}/api/feedback?workId=studio-live-1`).then((r) => r.json());
    assert.equal(inbox.feedback.length, 1);
    assert.equal(inbox.feedback[0].decisions[0].selected[0], '同意');

    // 5. Structural tasting endpoint + Taste note + Sanitized diagnostics
    const tastingRes = await fetch(`${studio.url}/works/studio-live-1.tasting/cockpit-rams.html`);
    assert.equal(tastingRes.status, 200);
    const tastingHtml = await tastingRes.text();
    assert.ok(tastingHtml.includes('data-layout="cockpit"'));
    assert.ok(tastingHtml.includes('sky-cockpit-wrap'));

    const tasteRes = await fetch(`${studio.url}/api/taste`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: '字号不要太小', scope: 'global' }),
    }).then((r) => r.json());
    assert.equal(tasteRes.config.tasteNotes.length, 1);

    const diag = await fetch(`${studio.url}/api/diagnostics`).then((r) => r.json());
    assert.equal(diag.ok, true);
    assert.equal(diag.preferredMode, 'sandbox');
    assert.ok(diag.ledgerCount >= 1);

    // 6. Security: cross-origin browser requests must be rejected with 403 Forbidden
    const evilRes = await fetch(`${studio.url}/api/config`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Origin: 'https://evil.example' },
      body: JSON.stringify({ triggerPolicy: 'explicit' }),
    });
    assert.equal(evilRes.status, 403, 'Cross-origin requests to Studio must be rejected');

    // Local file:// (Origin: null) is permitted ONLY on POST /api/respond (rejected on /api/config)
    const nullCfgRes = await fetch(`${studio.url}/api/config`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Origin: 'null' },
      body: JSON.stringify({ triggerPolicy: 'explicit' }),
    });
    assert.equal(nullCfgRes.status, 403, 'Origin: null must be rejected on /api/config');
    const nullRespondRes = await fetch(`${studio.url}/api/respond`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: 'null' },
      body: JSON.stringify({ workId: 'studio-live-1', markdown: 'from file://' }),
    });
    assert.equal(nullRespondRes.status, 200, 'Origin: null must still work on POST /api/respond');
  } finally {
    studio.server.closeAllConnections?.();
    studio.server.close();
    if (prev === undefined) delete process.env.SKYSHOW_HOME;
    else process.env.SKYSHOW_HOME = prev;
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
