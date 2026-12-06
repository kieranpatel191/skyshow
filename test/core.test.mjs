import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { safeEvalExpr, extractExprIdentifiers } from '../src/core/expr.mjs';
import {
  loadConfig,
  saveConfig,
  migrateConfig,
  recordModeUsage,
  resolveEffectiveStyle,
} from '../src/core/config.mjs';
import { parseManuscript } from '../src/core/parser.mjs';
import { normalizeIR } from '../src/core/ir.mjs';
import { validateIR } from '../src/core/validator.mjs';
import { compileManuscript } from '../src/core/compiler.mjs';
import { scanCodebase } from '../src/adapters/codebase-scanner.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

function withTempHome(fn) {
  const prev = process.env.SKYSHOW_HOME;
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'skyshow-test-'));
  process.env.SKYSHOW_HOME = dir;
  try {
    return fn(dir);
  } finally {
    if (prev === undefined) delete process.env.SKYSHOW_HOME;
    else process.env.SKYSHOW_HOME = prev;
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

test('Safe expression evaluator computes math & rejects unsafe/unknown calls', () => {
  const v = safeEvalExpr('clamp(round(11 + (10 - grind) * 3.1 + (dose - 18) * 1.4, 1), 8, 65)', {
    grind: 4.5,
    dose: 18,
  });
  assert.equal(v, 28.1);
  assert.equal(safeEvalExpr('ey < 18 ? 1 : 0', { ey: 16.5 }), 1);
  assert.equal(safeEvalExpr('10 / 0', {}), 0); // Safe div-by-zero
  assert.deepEqual(extractExprIdentifiers('round(ey * dose / 36, 2)').sort(), ['dose', 'ey']);

  // Negative mutation tests
  assert.throws(() => safeEvalExpr('eval(1)', {}), /Unknown function/);
  assert.throws(() => safeEvalExpr('unknown_var + 1', {}), /Undefined variable/);
  assert.throws(() => safeEvalExpr('1 + * 2', {}), /Unexpected/);
});

test('Zero-data-loss config migration & preference-first resolution', () => {
  withTempHome((dir) => {
    // 1. Unknown user fields survive migration
    const migrated = migrateConfig({ customTeamTag: 'sopc-vip', preferredMode: 'plan' });
    assert.equal(migrated.customTeamTag, 'sopc-vip');
    assert.equal(migrated.preferredMode, 'plan');

    // 2. Corrupt config file is backed up instead of silently destroyed
    const cfgPath = path.join(dir, 'config.json');
    fs.writeFileSync(cfgPath, '{not valid json!!!', 'utf8');
    const recovered = loadConfig();
    assert.equal(recovered.schemaVersion, 1);
    const backups = fs.readdirSync(dir).filter((f) => f.includes('.corrupt.'));
    assert.equal(backups.length, 1);

    // 3. Explicit preferredMode takes priority over smart guessing
    const pinned = saveConfig({ preferredMode: 'sandbox', defaultRegister: 'rams' });
    const resolved = resolveEffectiveStyle({ mode: 'auto', register: 'auto' }, [{ type: 'prose', markdown: 'hi' }], pinned);
    assert.equal(resolved.mode, 'sandbox');
    assert.equal(resolved.register, 'rams');

    // 4. Smart mode learns from repeated usage
    saveConfig({ preferredMode: 'smart', favoriteMode: 'explainer', autoLearnPriority: true });
    recordModeUsage('plan');
    const afterTwo = recordModeUsage('plan');
    assert.equal(afterTwo.favoriteMode, 'plan');
  });
});

test('Pre-flight validator blocks negative mutations (dangling edge, dup ask, bad var, XSS)', () => {
  // 1. Dangling topology edge
  const badTopo = `---\ntitle: Bad Topo\n---\n:::topology id="t1" kind="flow"\nnodes:\n  - id: a | label: A\nedges:\n  - from: a | to: missing_node | verb: 调用\n:::`;
  const r1 = compileManuscript(badTopo);
  assert.equal(r1.ok, false);
  assert.ok(r1.validation.errors.some((e) => e.code === 'E02_DANGLING_EDGE'));

  // 2. Duplicate ask ID
  const dupAsk = `---\ntitle: Dup Ask\n---\n:::ask id="same"\n- A\n- B\n:::\n:::ask id="same"\n- C\n- D\n:::`;
  const r2 = compileManuscript(dupAsk);
  assert.equal(r2.ok, false);
  assert.ok(r2.validation.errors.some((e) => e.code === 'E05_DUP_ASK_ID'));

  // 3. Unknown sandbox variable
  const badFormula = `---\ntitle: Bad Formula\n---\n:::sandbox id="s1"\ncontrols:\n  - id: x | min: 0 | max: 10 | default: 5\nformulas:\n  - id: y | expr: x + ghost_var\n:::`;
  const r3 = compileManuscript(badFormula);
  assert.equal(r3.ok, false);
  assert.ok(r3.validation.errors.some((e) => e.code === 'E06_UNKNOWN_VAR'));

  // 4. Unsafe script payload blocked
  const xss = `---\ntitle: XSS Test\n---\n:::verdict\nlead: hello <script>alert(1)</script>\n:::`;
  const r4 = compileManuscript(xss);
  assert.equal(r4.ok, false);
  assert.ok(r4.validation.errors.some((e) => e.code === 'E07_UNSAFE_PAYLOAD'));
});

test('All 5 flagship examples compile offline in <150ms with zero external CDN links', () => {
  const examplesDir = path.join(ROOT, 'examples');
  const files = fs.readdirSync(examplesDir).filter((f) => f.endsWith('.skyshow.md')).sort();
  assert.equal(files.length, 5);

  for (const f of files) {
    const src = fs.readFileSync(path.join(examplesDir, f), 'utf8');
    const res = compileManuscript(src, { workId: f.replace(/\.skyshow\.md$/, '') });
    assert.equal(res.ok, true, `${f} failed: ${JSON.stringify(res.validation.errors)}`);
    assert.ok(res.compileMs < 150, `${f} compile too slow: ${res.compileMs}ms`);
    assert.ok(res.html.includes('<!doctype html>'));
    assert.ok(!/<script[^>]+src=["']https?:/i.test(res.html), `${f} must have zero external script CDNs`);
    assert.ok(!/<link[^>]+href=["']https?:/i.test(res.html), `${f} must have zero external stylesheet CDNs`);
  }
});

test('Self-scan of SkyShow codebase produces valid DAG architecture with real file:line refs', () => {
  const scanned = scanCodebase(ROOT);
  assert.ok(scanned.nodeCount >= 8, `Expected >=8 scanned modules, got ${scanned.nodeCount}`);
  assert.ok(scanned.edgeCount >= 8, `Expected >=8 dependency edges, got ${scanned.edgeCount}`);
  assert.equal(scanned.hasCycle, false, 'SkyShow own architecture must remain cycle-free DAG');
  const compiled = compileManuscript(scanned.manuscript);
  assert.equal(compiled.ok, true, `Self-scanned manuscript failed validation: ${JSON.stringify(compiled.validation.errors)}`);
  assert.ok(compiled.html.includes('src/core/compiler.mjs:1'));
});
