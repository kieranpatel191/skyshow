/**
 * SkyShow Zero-Dependency Stdio MCP Server (JSON-RPC 2.0).
 * Works across Antigravity, Claude Code, Codex, Cursor, Pi, OpenCode.
 */
import fs from 'node:fs';
import path from 'node:path';
import {
  loadConfig,
  saveConfig,
  recordModeUsage,
  addTasteNote,
  listWorks,
  registerWork,
  listFeedback,
  ensureHomeDir,
  MODE_META,
  REGISTER_META,
} from '../core/config.mjs';
import { readLedger, recordLedgerEntry } from '../core/ledger.mjs';
import { parseManuscript } from '../core/parser.mjs';
import { normalizeIR } from '../core/ir.mjs';
import { validateIR } from '../core/validator.mjs';
import { compileManuscript } from '../core/compiler.mjs';
import { scanCodebase } from '../adapters/codebase-scanner.mjs';

const TOOLS = [
  {
    name: 'skyshow_get_preferences',
    description: 'Read user preferred workflow mode, enabled capabilities, default aesthetic register/theme, and learned usage stats from ~/.skyshow/config.json. Always call before authoring a new SkyShow page.',
    inputSchema: { type: 'object', properties: {} },
  },
  {
    name: 'skyshow_set_preferences',
    description: 'Update user preferred workflow mode, enabled capabilities, aesthetic register, theme, or respond mode.',
    inputSchema: {
      type: 'object',
      properties: {
        preferredMode: { type: 'string', enum: ['smart', 'explainer', 'topology', 'plan', 'sandbox', 'deck'] },
        defaultRegister: { type: 'string', enum: ['auto', 'editorial', 'swiss', 'rams', 'daylight'] },
        defaultTheme: { type: 'string', enum: ['light', 'dark', 'system'] },
        respondMode: { type: 'string', enum: ['bridge_first', 'copy_only'] },
        autoLearnPriority: { type: 'boolean' },
      },
    },
  },
  {
    name: 'skyshow_validate',
    description: 'Pre-flight validate a compact .skyshow.md manuscript (topology integrity, safe sandbox formulas, unique ask IDs, anti-slop rules) before compiling.',
    inputSchema: {
      type: 'object',
      required: ['manuscript'],
      properties: { manuscript: { type: 'string' } },
    },
  },
  {
    name: 'skyshow_compile',
    description: 'Compile a compact .skyshow.md semantic manuscript (~1/8 tokens) into a validated, 100% offline single-file interactive HTML page and register it in SkyShow Studio.',
    inputSchema: {
      type: 'object',
      required: ['manuscript'],
      properties: {
        manuscript: { type: 'string' },
        workId: { type: 'string' },
        outputPath: { type: 'string' },
        bridgeUrl: { type: 'string' },
      },
    },
  },
  {
    name: 'skyshow_scan_repo',
    description: 'Scan a local code repository to produce an evidence-grounded architecture topology & diagnosis manuscript, optionally compiling straight to interactive HTML.',
    inputSchema: {
      type: 'object',
      required: ['repoPath'],
      properties: {
        repoPath: { type: 'string' },
        compile: { type: 'boolean' },
        outputPath: { type: 'string' },
      },
    },
  },
  {
    name: 'skyshow_read_feedback',
    description: 'Read structured user decisions, Schema edits, inline comments, and sandbox snapshots submitted via the Respond button in SkyShow HTML pages.',
    inputSchema: {
      type: 'object',
      properties: { workId: { type: 'string' } },
    },
  },
  {
    name: 'skyshow_list_works',
    description: 'List compiled SkyShow works registered in local Studio library.',
    inputSchema: { type: 'object', properties: {} },
  },
  {
    name: 'skyshow_add_taste_note',
    description: 'Record a verbatim user aesthetic preference note scoped to global or a specific mode so future SkyShow pages honor the user taste automatically.',
    inputSchema: {
      type: 'object',
      required: ['text'],
      properties: {
        text: { type: 'string' },
        scope: { type: 'string', enum: ['global', 'explainer', 'topology', 'plan', 'sandbox', 'deck'] },
      },
    },
  },
];

export function handleToolCall(name, args = {}) {
  if (name === 'skyshow_get_preferences') {
    return {
      config: loadConfig(),
      recentLedger: readLedger(8),
      modes: MODE_META,
      registers: REGISTER_META,
    };
  }
  if (name === 'skyshow_add_taste_note') {
    return { ok: true, config: addTasteNote(args.text, args.scope || 'global') };
  }
  if (name === 'skyshow_set_preferences') {
    return { ok: true, config: saveConfig(args) };
  }
  if (name === 'skyshow_validate') {
    const parsed = parseManuscript(args.manuscript || '');
    const ir = normalizeIR(parsed);
    const validation = validateIR(ir);
    return { ok: validation.ok, validation, resolvedStyle: ir.style };
  }
  if (name === 'skyshow_compile') {
    const res = compileManuscript(args.manuscript || '', {
      workId: args.workId,
      bridgeUrl: args.bridgeUrl || '',
    });
    if (!res.ok) {
      return { ok: false, validation: res.validation };
    }
    const home = ensureHomeDir();
    const htmlPath = args.outputPath
      ? path.resolve(args.outputPath)
      : path.join(home, 'works', `${res.ir.id}.html`);
    const srcPath = path.join(home, 'works', `${res.ir.id}.skyshow.md`);
    fs.mkdirSync(path.dirname(htmlPath), { recursive: true });
    fs.writeFileSync(htmlPath, res.html, 'utf8');
    fs.writeFileSync(srcPath, String(args.manuscript || ''), 'utf8');
    recordModeUsage(res.ir.style.mode);
    recordLedgerEntry({
      id: res.ir.id,
      title: res.ir.meta.title,
      mode: res.ir.style.mode,
      register: res.ir.style.register,
      theme: res.ir.style.theme,
      blockTypes: res.ir.blocks.map((b) => b.type),
    });
    const work = registerWork({
      id: res.ir.id,
      title: res.ir.meta.title,
      subtitle: res.ir.meta.subtitle,
      mode: res.ir.style.mode,
      register: res.ir.style.register,
      theme: res.ir.style.theme,
      htmlPath,
      srcPath,
      compileMs: res.compileMs,
    });
    return {
      ok: true,
      work,
      htmlPath,
      compileMs: res.compileMs,
      validation: res.validation,
    };
  }
  if (name === 'skyshow_scan_repo') {
    const scanned = scanCodebase(args.repoPath);
    if (args.compile) {
      const compiled = handleToolCall('skyshow_compile', {
        manuscript: scanned.manuscript,
        outputPath: args.outputPath,
      });
      return { ...scanned, compiled };
    }
    return scanned;
  }
  if (name === 'skyshow_read_feedback') {
    return { ok: true, feedback: listFeedback(args.workId || null) };
  }
  if (name === 'skyshow_list_works') {
    return { ok: true, works: listWorks() };
  }
  throw new Error(`Unknown tool: ${name}`);
}

export function handleJsonRpc(msg) {
  const { id, method, params } = msg;
  if (method === 'initialize') {
    return {
      jsonrpc: '2.0',
      id,
      result: {
        protocolVersion: '2024-11-05',
        capabilities: { tools: {} },
        serverInfo: { name: 'skyshow', version: '0.1.0' },
      },
    };
  }
  if (method === 'notifications/initialized') {
    return null;
  }
  if (method === 'tools/list') {
    return { jsonrpc: '2.0', id, result: { tools: TOOLS } };
  }
  if (method === 'tools/call') {
    try {
      const out = handleToolCall(params?.name, params?.arguments || {});
      return {
        jsonrpc: '2.0',
        id,
        result: {
          content: [{ type: 'text', text: JSON.stringify(out, null, 2) }],
          isError: out?.ok === false,
        },
      };
    } catch (err) {
      return {
        jsonrpc: '2.0',
        id,
        result: {
          content: [{ type: 'text', text: JSON.stringify({ ok: false, error: err.message }) }],
          isError: true,
        },
      };
    }
  }
  return {
    jsonrpc: '2.0',
    id,
    error: { code: -32601, message: `Method not found: ${method}` },
  };
}

export function startMcpStdioServer() {
  let buf = '';
  let useContentLength = false;

  const emit = (obj) => {
    if (!obj) return;
    const str = JSON.stringify(obj);
    if (useContentLength) {
      process.stdout.write(`Content-Length: ${Buffer.byteLength(str, 'utf8')}\r\n\r\n${str}`);
    } else {
      process.stdout.write(str + '\n');
    }
  };

  process.stdin.setEncoding('utf8');
  process.stdin.on('data', (chunk) => {
    buf += chunk;
    while (true) {
      if (buf.startsWith('Content-Length:')) {
        useContentLength = true;
        const sep = buf.indexOf('\r\n\r\n');
        if (sep === -1) break;
        const m = buf.slice(0, sep).match(/Content-Length:\s*(\d+)/i);
        const len = m ? Number(m[1]) : 0;
        const rest = buf.slice(sep + 4);
        if (Buffer.byteLength(rest, 'utf8') < len) break;
        const payload = Buffer.from(rest, 'utf8').subarray(0, len).toString('utf8');
        buf = Buffer.from(rest, 'utf8').subarray(len).toString('utf8');
        try {
          emit(handleJsonRpc(JSON.parse(payload)));
        } catch {}
      } else {
        const nl = buf.indexOf('\n');
        if (nl === -1) break;
        const line = buf.slice(0, nl).trim();
        buf = buf.slice(nl + 1);
        if (!line) continue;
        try {
          emit(handleJsonRpc(JSON.parse(line)));
        } catch {}
      }
    }
  });
}
