import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

function runMcpSession(requests, skyHome) {
  return new Promise((resolve, reject) => {
    const proc = spawn(process.execPath, [path.join(ROOT, 'bin', 'skyshow.mjs'), 'mcp'], {
      env: { ...process.env, SKYSHOW_HOME: skyHome },
      stdio: ['pipe', 'pipe', 'pipe'],
    });
    const responses = [];
    let buf = '';
    proc.stdout.setEncoding('utf8');
    proc.stdout.on('data', (chunk) => {
      buf += chunk;
      let nl;
      while ((nl = buf.indexOf('\n')) !== -1) {
        const line = buf.slice(0, nl).trim();
        buf = buf.slice(nl + 1);
        if (line) responses.push(JSON.parse(line));
      }
      if (responses.length >= requests.filter((r) => r.id !== undefined).length) {
        proc.kill();
      }
    });
    proc.on('close', () => resolve(responses));
    proc.on('error', reject);
    for (const req of requests) {
      proc.stdin.write(JSON.stringify(req) + '\n');
    }
    proc.stdin.end();
  });
}

test('MCP stdio server handles initialize, preferences, compile, scan_repo & works list', async () => {
  const skyHome = fs.mkdtempSync(path.join(os.tmpdir(), 'skyshow-mcp-'));
  try {
    const manuscript = fs.readFileSync(path.join(ROOT, 'examples', '01-skyshow-explainer.skyshow.md'), 'utf8');
    const res = await runMcpSession(
      [
        { jsonrpc: '2.0', id: 1, method: 'initialize', params: {} },
        { jsonrpc: '2.0', id: 2, method: 'tools/list', params: {} },
        {
          jsonrpc: '2.0',
          id: 3,
          method: 'tools/call',
          params: { name: 'skyshow_set_preferences', arguments: { preferredMode: 'plan', defaultRegister: 'swiss' } },
        },
        { jsonrpc: '2.0', id: 4, method: 'tools/call', params: { name: 'skyshow_get_preferences', arguments: {} } },
        {
          jsonrpc: '2.0',
          id: 5,
          method: 'tools/call',
          params: { name: 'skyshow_compile', arguments: { manuscript, workId: 'mcp-demo' } },
        },
        { jsonrpc: '2.0', id: 6, method: 'tools/call', params: { name: 'skyshow_list_works', arguments: {} } },
      ],
      skyHome
    );

    assert.equal(res.length, 6);
    assert.equal(res[0].result.serverInfo.name, 'skyshow');
    assert.equal(res[1].result.tools.length, 8);

    const prefs = JSON.parse(res[3].result.content[0].text);
    assert.equal(prefs.config.preferredMode, 'plan');
    assert.equal(prefs.config.defaultRegister, 'swiss');

    const compiled = JSON.parse(res[4].result.content[0].text);
    assert.equal(compiled.ok, true);
    assert.ok(fs.existsSync(compiled.htmlPath));

    const listed = JSON.parse(res[5].result.content[0].text);
    assert.equal(listed.works.length, 1);
    assert.equal(listed.works[0].id, 'mcp-demo');
  } finally {
    fs.rmSync(skyHome, { recursive: true, force: true });
  }
});
