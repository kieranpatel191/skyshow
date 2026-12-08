import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

function runMcpSession(requests, skyHome, extraArgs = [], extraEnv = {}) {
  return new Promise((resolve, reject) => {
    const proc = spawn(process.execPath, [path.join(ROOT, 'bin', 'skyshow.mjs'), 'mcp', ...extraArgs], {
      env: { ...process.env, SKYSHOW_HOME: skyHome, ...extraEnv },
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

test('MCP stdio server handles MCP Apps resources, entrypoints, app-only tools & live triggerPolicy rule sync', async () => {
  const skyHome = fs.mkdtempSync(path.join(os.tmpdir(), 'skyshow-mcp-'));
  const rulesPath = path.join(skyHome, 'rules', 'AGENTS.md');
  try {
    const manuscript = fs.readFileSync(path.join(ROOT, 'examples', '04-espresso-causal-lab.skyshow.md'), 'utf8');
    const res = await runMcpSession(
      [
        { jsonrpc: '2.0', id: 1, method: 'initialize', params: {} },
        { jsonrpc: '2.0', id: 2, method: 'resources/list', params: {} },
        { jsonrpc: '2.0', id: 3, method: 'resources/read', params: { uri: 'ui://skyshow/studio.html' } },
        { jsonrpc: '2.0', id: 4, method: 'tools/list', params: {} },
        {
          jsonrpc: '2.0',
          id: 5,
          method: 'tools/call',
          params: { name: 'skyshow_set_preferences', arguments: { preferredMode: 'plan', defaultRegister: 'swiss', triggerPolicy: 'explicit' } },
        },
        { jsonrpc: '2.0', id: 6, method: 'tools/call', params: { name: 'skyshow_get_preferences', arguments: {} } },
        {
          jsonrpc: '2.0',
          id: 7,
          method: 'tools/call',
          params: { name: 'skyshow_compile', arguments: { manuscript, workId: 'mcp-demo' } },
        },
        {
          jsonrpc: '2.0',
          id: 8,
          method: 'tools/call',
          params: { name: 'skyshow_app_save_state', arguments: { workId: 'mcp-demo', decisions: { q1: ['A'] }, comments: [{ target: 't', text: 'note' }] } },
        },
        {
          jsonrpc: '2.0',
          id: 9,
          method: 'tools/call',
          params: { name: 'skyshow_app_load_work', arguments: { workId: 'mcp-demo' } },
        },
        {
          jsonrpc: '2.0',
          id: 10,
          method: 'tools/call',
          params: { name: 'skyshow_app_save_config', arguments: { triggerPolicy: 'proactive' } },
        },
        { jsonrpc: '2.0', id: 11, method: 'tools/call', params: { name: 'skyshow_list_works', arguments: {} } },
      ],
      skyHome,
      [`--rules_path=${rulesPath}`]
    );

    assert.equal(res.length, 11);
    assert.equal(res[0].result.serverInfo.name, 'skyshow');
    assert.ok(res[0].result.capabilities.resources, 'MCP server must declare resources capability');

    // Verify ui:// resource & MIME type
    const resList = res[1].result.resources;
    assert.equal(resList[0].uri, 'ui://skyshow/studio.html');
    assert.equal(resList[0].mimeType, 'text/html;profile=mcp-app');

    const resRead = res[2].result.contents[0];
    assert.equal(resRead.mimeType, 'text/html;profile=mcp-app');
    assert.ok(resRead.text.includes('__SKYSHOW_BOOT__'), 'Bundled MCP App shell must contain runtime boot hook');
    assert.ok(Buffer.byteLength(resRead.text, 'utf8') < 10 * 1024 * 1024, 'App shell HTML must be < 10 MiB');

    // Verify SINGLE unified entrypoint (only skyshow_compile owns aux_pane + global -> ZERO duplicate menu items!)
    const tools = res[3].result.tools;
    const compileTool = tools.find((t) => t.name === 'skyshow_compile');
    const inlineTool = tools.find((t) => t.name === 'skyshow_render_inline');
    const appLoadTool = tools.find((t) => t.name === 'skyshow_app_load_work');
    const allWithEntrypoints = tools.filter((t) => t._meta?.['com.google.antigravity/ui']?.entrypoints?.length);
    assert.equal(allWithEntrypoints.length, 1, 'Exactly ONE tool should own UI entrypoints so the + menu never duplicates SkyShow');
    assert.equal(compileTool._meta.ui.resourceUri, 'ui://skyshow/studio.html');
    assert.ok(compileTool._meta['com.google.antigravity/ui'].entrypoints.some((e) => e.type === 'aux_pane'));
    assert.ok(compileTool._meta['com.google.antigravity/ui'].entrypoints.some((e) => e.type === 'global'));
    assert.equal(inlineTool._meta.ui.resourceUri, 'ui://skyshow/studio.html');
    assert.deepEqual(appLoadTool._meta.ui.visibility, ['app']);

    // Verify preferences & triggerPolicy rule sync (explicit -> proactive!)
    const prefs = JSON.parse(res[5].result.content[0].text);
    assert.equal(prefs.config.preferredMode, 'plan');
    assert.equal(prefs.config.defaultRegister, 'swiss');
    assert.equal(prefs.config.triggerPolicy, 'explicit');

    // Verify compile returns compact structuredContent + disk artifact
    const compiled = res[6].result.structuredContent;
    assert.equal(compiled.ok, true);
    assert.equal(compiled.workId, 'mcp-demo');
    assert.ok(fs.existsSync(compiled.htmlPath));

    // Verify app-only load restores savedDraft & stage fragment cleanly
    const loaded = res[8].result.structuredContent;
    assert.equal(loaded.ok, true);
    assert.ok(loaded.mainHtml.includes('sky-sandbox'), 'App load must return compiled stage HTML fragment');
    assert.deepEqual(loaded.savedDraft.decisions, { q1: ['A'] });

    // Verify rule-sync file was updated back to proactive on step 10!
    const ruleMd = fs.readFileSync(rulesPath, 'utf8');
    assert.ok(ruleMd.includes('安静主动直出'), 'Saving triggerPolicy=proactive must live-sync rules/AGENTS.md');

    const listed = JSON.parse(res[10].result.content[0].text);
    assert.equal(listed.works.length, 1);
    assert.equal(listed.works[0].id, 'mcp-demo');
  } finally {
    fs.rmSync(skyHome, { recursive: true, force: true });
  }
});

test('Slice 2 MCP: skyshow_get_manuscript + skyshow_patch preserves draft state & non-destructive layout keeps bespoke register', async () => {
  const skyHome = fs.mkdtempSync(path.join(os.tmpdir(), 'skyshow-mcp-s2-'));
  try {
    const manuscript = fs.readFileSync(path.join(ROOT, 'examples', '04-espresso-causal-lab.skyshow.md'), 'utf8');
    const res = await runMcpSession(
      [
        { jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18' } },
        { jsonrpc: '2.0', id: 2, method: 'tools/call', params: { name: 'skyshow_compile', arguments: { manuscript, workId: 'esp-live' } } },
        { jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: 'skyshow_app_save_state', arguments: { workId: 'esp-live', decisions: { d1: ['Keep'] }, comments: [{ id: 'c1', target: 'lab', text: '别丢我' }] } } },
        { jsonrpc: '2.0', id: 4, method: 'tools/call', params: { name: 'skyshow_get_manuscript', arguments: { workId: 'esp-live' } } },
        {
          jsonrpc: '2.0',
          id: 5,
          method: 'tools/call',
          params: {
            name: 'skyshow_patch',
            arguments: {
              workId: 'esp-live',
              operations: [
                { op: 'set_frontmatter', fields: { subtitle: '增量补丁后的新副标题' } },
                { op: 'append_block', content: ':::callout id="patch_note" tone="ok" title="热更新成功"\n局部新增区块且保留原有批注。\n:::' },
              ],
            },
          },
        },
        { jsonrpc: '2.0', id: 6, method: 'tools/call', params: { name: 'skyshow_app_load_work', arguments: { workId: 'esp-live', layout: 'broadsheet', persist: true } } },
        { jsonrpc: '2.0', id: 7, method: 'tools/call', params: { name: 'skyshow_app_delete_work', arguments: { workId: 'esp-live' } } },
      ],
      skyHome
    );

    assert.equal(res[0].result.protocolVersion, '2025-06-18');
    const gotSrc = res[3].result.structuredContent;
    assert.equal(gotSrc.ok, true);
    assert.ok(gotSrc.blocks.some((b) => b.id === 'espresso_lab'));

    const patched = res[4].result.structuredContent;
    assert.equal(patched.ok, true);
    assert.equal(patched.patched, true);
    assert.equal(patched.appliedCount, 2);
    assert.equal(patched.preservedDraft, true);

    const loaded = res[5].result.structuredContent;
    assert.equal(loaded.ok, true);
    assert.equal(loaded.meta.layout, 'broadsheet', 'Layout switched cleanly');
    assert.equal(loaded.meta.register, 'roastery', 'Non-destructive layout switch MUST preserve bespoke roastery register!');
    assert.ok(loaded.mainHtml.includes('热更新成功'), 'Patched block must appear in rendered HTML');
    assert.deepEqual(loaded.savedDraft.decisions, { d1: ['Keep'] }, 'User decisions must survive incremental patch!');
    assert.equal(loaded.savedDraft.comments[0].text, '别丢我', 'User comments must survive incremental patch!');

    const delRes = res[6].result.structuredContent;
    assert.equal(delRes.ok, true);
    assert.equal(delRes.works.length, 0);
  } finally {
    fs.rmSync(skyHome, { recursive: true, force: true });
  }
});
