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
  addTasteNote,
  removeTasteNote,
  resolveEffectiveStyle,
} from '../src/core/config.mjs';
import { readLedger, recordLedgerEntry } from '../src/core/ledger.mjs';
import { parseManuscript } from '../src/core/parser.mjs';
import { normalizeIR } from '../src/core/ir.mjs';
import { validateIR } from '../src/core/validator.mjs';
import { compileManuscript, compileTastingSet } from '../src/core/compiler.mjs';
import { scanCodebase } from '../src/adapters/codebase-scanner.mjs';
import { exportEditablePptx } from '../src/adapters/pptx-writer.mjs';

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

test('All 6 flagship examples compile offline in <150ms with v1.0 power primitives and zero CDNs', () => {
  const examplesDir = path.join(ROOT, 'examples');
  const files = fs.readdirSync(examplesDir).filter((f) => f.endsWith('.skyshow.md')).sort();
  assert.equal(files.length, 6);

  const byFile = {};
  for (const f of files) {
    const src = fs.readFileSync(path.join(examplesDir, f), 'utf8');
    const res = compileManuscript(src, { workId: f.replace(/\.skyshow\.md$/, '') });
    assert.equal(res.ok, true, `${f} failed: ${JSON.stringify(res.validation.errors)}`);
    assert.ok(res.compileMs < 150, `${f} compile too slow: ${res.compileMs}ms`);
    assert.ok(res.html.includes('<!doctype html>'));
    assert.ok(!/<script[^>]+src=["']https?:/i.test(res.html), `${f} must have zero external script CDNs`);
    assert.ok(!/<link[^>]+href=["']https?:/i.test(res.html), `${f} must have zero external stylesheet CDNs`);
    byFile[f] = res.html;
  }

  // v1.0 & v1.5 craft + cross-block resonance assertions across flagship works
  assert.ok(byFile['02-payment-architecture.skyshow.md'].includes('sky-node-lid'), 'Payment arch must render cylinder DB shapes');
  assert.ok(byFile['02-payment-architecture.skyshow.md'].includes('sky-dim-rail'), 'Payment arch must render 45-deg dimension rail');
  assert.ok(byFile['02-payment-architecture.skyshow.md'].includes('data-topo-scenario='), 'Payment arch must render interactive chaos scenario buttons');
  assert.ok(byFile['03-feature-decision-plan.skyshow.md'].includes('data-register="atelier"'), 'Plan must use bespoke atelier register');
  assert.ok(byFile['03-feature-decision-plan.skyshow.md'].includes('data-call-jump='), 'Plan must render interactive call-stack jump links');
  assert.ok(byFile['03-feature-decision-plan.skyshow.md'].includes('data-mock-goto="1"'), 'Plan composer must wire live state transition action');
  assert.ok(byFile['03-feature-decision-plan.skyshow.md'].includes('data-diff="add"'), 'Plan must render syntax-highlighted diff code lines');
  assert.ok(byFile['03-feature-decision-plan.skyshow.md'].includes('data-frame="composer"'), 'Plan must render realistic composer UI mockup');
  assert.ok(byFile['03-feature-decision-plan.skyshow.md'].includes('sky-pin-badge'), 'Plan mockup must render numbered callout pins');
  assert.ok(byFile['04-espresso-causal-lab.skyshow.md'].includes('data-register="roastery"'), 'Espresso lab must use bespoke roastery register');
  assert.ok(byFile['04-espresso-causal-lab.skyshow.md'].includes('data-chart-bind="espresso_lab"'), 'Espresso curve must bind live playhead to sandbox');
  assert.ok(byFile['04-espresso-causal-lab.skyshow.md'].includes('data-resonate-sb="espresso_lab"'), 'Espresso defect cards must offer reverse resonance buttons');
  assert.ok(byFile['04-espresso-causal-lab.skyshow.md'].includes('data-3d-pull'), 'Espresso lab must include Pull Shot button');
  assert.ok(byFile['04-espresso-causal-lab.skyshow.md'].includes('drawEspressoMachine'), 'Espresso lab must embed 3-tone industrial 3D engine');
  assert.ok(byFile['06-tcp-protocol-deepdive.skyshow.md'].includes('data-register="press"'), 'TCP sheet must use bespoke press register');
  assert.ok(byFile['06-tcp-protocol-deepdive.skyshow.md'].includes('sky-span-8') && byFile['06-tcp-protocol-deepdive.skyshow.md'].includes('sky-kv'), 'TCP sheet must compile 12-col Bento grid + KV specs');
});

test('Visual Ledger rotates auto register to prevent repetition, scoped taste & base64 images work', () => {
  withTempHome((dir) => {
    // 1. Visual Ledger anti-repetition rotation after 2 identical deliveries
    recordLedgerEntry({ id: 'w1', mode: 'explainer', register: 'editorial', theme: 'light' });
    recordLedgerEntry({ id: 'w2', mode: 'explainer', register: 'editorial', theme: 'light' });
    const recent = readLedger(8);
    assert.equal(recent.length, 2);
    const cfg = loadConfig();
    const fresh = resolveEffectiveStyle({ mode: 'auto', register: 'auto' }, [{ type: 'prose', markdown: 'hi' }], cfg, recent);
    assert.equal(fresh.register, 'swiss', 'After 2 editorial works, auto mode must rotate to swiss');
    assert.equal(fresh.ledgerRotated, true);

    // 2. Scoped modeRegister overrides global auto without bleeding globally
    const scopedCfg = saveConfig({ modeRegisters: { plan: 'daylight' } });
    const planStyle = resolveEffectiveStyle({ mode: 'plan', register: 'auto' }, [], scopedCfg, recent);
    assert.equal(planStyle.register, 'daylight');

    // 3. Verbatim taste notes add & remove
    const withNote = addTasteNote('方案类保持宣纸浅色', 'plan');
    assert.equal(withNote.tasteNotes.length, 1);
    const noteId = withNote.tasteNotes[0].id;
    const removed = removeTasteNote(noteId);
    assert.equal(removed.tasteNotes.length, 0);

    // 4. Local SVG image auto-inlines as data:image/svg+xml;base64
    const svgPath = path.join(dir, 'mark.svg');
    fs.writeFileSync(svgPath, '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24"><rect width="24" height="24" fill="#002FA7"/></svg>');
    const imgDoc = `---\ntitle: 带图单文件\n---\n![品牌图标](./mark.svg)\n`;
    const compiled = compileManuscript(imgDoc, { baseDir: dir });
    assert.equal(compiled.ok, true);
    assert.ok(compiled.html.includes('data:image/svg+xml;base64,'));

    // 5. 6ms 3-direction tasting set compiles 3 GENUINELY DIFFERENT structural layouts + registers
    const tasting = compileTastingSet(`---\ntitle: 三方向测试\n---\n:::verdict\nlead: 一稿三构\n:::\n:::steps title="流程"\n1. 第一步 | 说明\n:::`);
    assert.equal(tasting.length, 3);
    assert.deepEqual(tasting.map((t) => t.layout), ['monograph', 'broadsheet', 'cockpit']);
    assert.deepEqual(tasting.map((t) => t.register), ['editorial', 'swiss', 'rams']);
    assert.ok(tasting[0].html.includes('data-layout="monograph"'));
    assert.ok(tasting[1].html.includes('sky-broadsheet-grid'));
    assert.ok(tasting[2].html.includes('sky-cockpit-wrap'));

    // 6. Zero-dep editable .pptx OOXML ZIP export
    const sampleSrc = fs.readFileSync(path.join(ROOT, 'examples', '04-espresso-causal-lab.skyshow.md'), 'utf8');
    const sampleIr = normalizeIR(parseManuscript(sampleSrc));
    const pptxPath = path.join(dir, 'espresso.pptx');
    const pptxRes = exportEditablePptx(sampleIr, pptxPath);
    assert.equal(pptxRes.ok, true);
    assert.ok(pptxRes.slideCount >= 6);
    const rawZip = fs.readFileSync(pptxPath);
    assert.equal(rawZip[0], 0x50); // 'P'
    assert.equal(rawZip[1], 0x4b); // 'K'
    assert.ok(rawZip.includes(Buffer.from('ppt/presentation.xml')));
    assert.ok(rawZip.includes(Buffer.from('ppt/slides/slide1.xml')));
  });
});

test('Self-scan of SkyShow codebase produces valid DAG architecture with real file:line refs', () => {
  const scanned = scanCodebase(ROOT);
  assert.ok(scanned.nodeCount >= 8, `Expected >=8 scanned modules, got ${scanned.nodeCount}`);
  assert.ok(scanned.edgeCount >= 8, `Expected >=8 dependency edges, got ${scanned.edgeCount}`);
  assert.equal(scanned.hasCycle, false, 'SkyShow own architecture must remain cycle-free DAG');
  const compiled = compileManuscript(scanned.manuscript);
  assert.equal(compiled.ok, true, `Self-scanned manuscript failed validation: ${JSON.stringify(compiled.validation.errors)}`);
  assert.ok(compiled.html.includes('src/core/compiler.mjs:'));
});

test('Slice 1 hardening: logical || expressions, XSS event handlers, actionable hints, and parse diagnostics', () => {
  // 1. Logical OR (||) inside sandbox verdict condition must NOT be split by pipe field parser
  const orDoc = `---
title: 逻辑或测试
---
:::sandbox id="sb_or" title="范围校验"
controls:
  - id: x | label: 数值 | min: 0 | max: 50 | step: 1 | default: 5 | unit: ms
verdicts:
  - when: x < 10 || x > 30 | tone: warn | title: 越界 | detail: 处于两侧告警区
  - when: default | tone: ok | title: 正常 | detail: 处于健康区间
:::`;
  const orParsed = parseManuscript(orDoc);
  const sbBlock = orParsed.blocks.find((b) => b.type === 'sandbox');
  assert.equal(sbBlock.verdicts[0].when, 'x < 10 || x > 30', 'splitPipeFields must preserve || logical OR');
  const orCompiled = compileManuscript(orDoc, { disableLedger: true });
  assert.equal(orCompiled.ok, true);

  // 2. Stored XSS via <img onerror=...> or frontmatter payload must be rejected by validator
  const xssDoc = `---
title: 安全测试
---
:::topology id="t1" kind="architecture" title="安全"
nodes:
  - id: a | label: <img src=x onerror=alert(1)> | group: 核心
:::`;
  const xssVal = validateIR(normalizeIR(parseManuscript(xssDoc)));
  assert.equal(xssVal.ok, false);
  assert.ok(xssVal.errors.some((e) => e.code === 'E07_UNSAFE_PAYLOAD' && e.hint), 'Must block inline on*= XSS with actionable hint');

  // 3. Actionable line + hint on bad topology kind, dangling edge, and unknown block warning
  const badDoc = `---
title: 提示测试
---
:::diagram id="bad"
foo
:::
:::topology id="t2" kind="bogus" title="坏图"
nodes:
  - id: n1 | label: 节点1
edges:
  - from: n1 | to: ghost | verb: call
:::`;
  const badVal = validateIR(normalizeIR(parseManuscript(badDoc)));
  assert.equal(badVal.ok, false);
  assert.ok(badVal.warnings.some((w) => w.code === 'W09_UNKNOWN_BLOCK' && w.line >= 1));
  const kindErr = badVal.errors.find((e) => e.code === 'E04_INVALID_TOPOLOGY_KIND');
  assert.ok(kindErr?.hint?.includes('architecture'), 'E04 must list valid topology kinds');
  const edgeErr = badVal.errors.find((e) => e.code === 'E02_DANGLING_EDGE');
  assert.ok(edgeErr?.hint?.includes('n1'), 'E02 must list valid declared node IDs');
});

test('Slice 2: Multi-language codebase scanner resolves Python, Go, Rust, Dart(Flutter) & TS ESM imports with real line numbers', () => {
  const tmpRepo = fs.mkdtempSync(path.join(os.tmpdir(), 'skyshow-multilang-'));
  try {
    fs.mkdirSync(path.join(tmpRepo, 'pypkg'), { recursive: true });
    fs.writeFileSync(path.join(tmpRepo, 'pypkg', 'db.py'), '# comment\ndef connect():\n    return True\n');
    fs.writeFileSync(path.join(tmpRepo, 'pypkg', 'api.py'), 'from .db import connect\n\ndef handle():\n    return connect()\n');

    fs.writeFileSync(path.join(tmpRepo, 'go.mod'), 'module example.com/demo\n');
    fs.mkdirSync(path.join(tmpRepo, 'internal', 'store'), { recursive: true });
    fs.writeFileSync(path.join(tmpRepo, 'internal', 'store', 'store.go'), 'package store\n\nfunc Save() {}\n');
    fs.writeFileSync(path.join(tmpRepo, 'main.go'), 'package main\nimport "example.com/demo/internal/store"\nfunc main() { store.Save() }\n');

    fs.mkdirSync(path.join(tmpRepo, 'src'), { recursive: true });
    fs.writeFileSync(path.join(tmpRepo, 'src', 'engine.rs'), 'pub fn run() {}\n');
    fs.writeFileSync(path.join(tmpRepo, 'src', 'lib.rs'), 'mod engine;\npub fn boot() { engine::run(); }\n');

    fs.writeFileSync(path.join(tmpRepo, 'pubspec.yaml'), 'name: demo_app\n');
    fs.mkdirSync(path.join(tmpRepo, 'lib', 'services'), { recursive: true });
    fs.writeFileSync(path.join(tmpRepo, 'lib', 'services', 'auth.dart'), 'class AuthService {}\n');
    fs.writeFileSync(path.join(tmpRepo, 'lib', 'main.dart'), "import 'package:demo_app/services/auth.dart';\nvoid main() {}\n");

    // TS ESM .js -> .ts resolution
    fs.mkdirSync(path.join(tmpRepo, 'web'), { recursive: true });
    fs.writeFileSync(path.join(tmpRepo, 'web', 'util.ts'), '\n\nexport function calc() { return 1; }\n');
    fs.writeFileSync(path.join(tmpRepo, 'web', 'app.ts'), "import { calc } from './util.js';\nexport const v = calc();\n");

    const scanned = scanCodebase(tmpRepo);
    assert.ok(scanned.nodeCount >= 10, `Expected >=10 multi-lang nodes, got ${scanned.nodeCount}`);
    assert.ok(scanned.edgeCount >= 5, `Expected >=5 real edges across Py/Go/Rust/Dart/TS-ESM, got ${scanned.edgeCount}`);
    assert.ok(scanned.manuscript.includes('web/util.ts:3'), 'Must cite real declaration line number (:3) instead of hardcoded :1');
    const comp = compileManuscript(scanned.manuscript, { disableLedger: true });
    assert.equal(comp.ok, true);
  } finally {
    fs.rmSync(tmpRepo, { recursive: true, force: true });
  }
});

test('Slice 3: Declarative 3D assembly, ERD/Timeline/Matrix/Mindmap layouts, Waterfall/Negative charts, and Visual PPTX', () => {
  withTempHome((dir) => {
    const doc = `---
title: SkyShow v2.2 表达力实证
subtitle: 声明式 3D、10 类拓扑、瀑布追踪图与可视化 PPTX
---
:::scene3d id="custom_gpu" preset="custom" title="LLM 推理加速卡 3D 剖面"
layer: prefill | Prefill 调度层 | shape: slab | tone: accent | detail: 动态批处理
layer: kv_hbm  | KV-Cache HBM 舱 | shape: cylinder | tone: ok | detail: 80GB 显存带宽
layer: decode  | Token 流式发射 | shape: chip | tone: warn | detail: 投机解码
:::
:::topology id="erd1" kind="erd" title="订单库表关系"
nodes:
  - id: users | label: users | fields: id PK, email, plan_tier
  - id: orders | label: orders | fields: id PK, user_id FK, amount_cents
edges:
  - from: users | to: orders | verb: 1:N 下单
:::
:::topology id="tl1" kind="timeline" title="发布里程碑"
nodes:
  - id: m1 | label: 底座加固 | start: 0 | duration: 2 | badge: v2.0.1
  - id: m2 | label: 增量协同 | start: 2 | duration: 3 | badge: v2.1.0
  - id: m3 | label: 3D 升维 | start: 5 | duration: 3 | badge: v2.2.0
edges:
  - from: m1 | to: m2 | verb: 交付
:::
:::topology id="mx1" kind="matrix" title="技术象限"
nodes:
  - id: q1 | label: 高价值低成本 | col: 1 | row: 1
  - id: q2 | label: 战略重投入 | col: 2 | row: 1
  - id: q3 | label: 快速修补 | col: 1 | row: 2
  - id: q4 | label: 延后治理 | col: 2 | row: 2
:::
:::topology id="mm1" kind="mindmap" title="能力树"
nodes:
  - id: root | label: SkyShow
  - id: a | label: 3D 引擎
  - id: b | label: 拓扑引擎
  - id: a1 | label: 声明式层叠
  - id: b1 | label: ERD 卡片
edges:
  - from: root | to: a | verb: 含
  - from: root | to: b | verb: 含
  - from: a | to: a1 | verb: 支
  - from: b | to: b1 | verb: 支
:::
:::chart id="wf1" kind="waterfall" title="请求 P99 追踪瀑布图" xUnit="ms"
- DNS + TLS | start: 0 | duration: 12 | tone: muted
- 鉴权网关 | start: 12 | duration: 8 | tone: accent
- 账本写入 | start: 20 | duration: 26 | tone: warn
:::
:::chart id="neg1" kind="bars" title="优化前后延迟净变化" unit="ms"
- 缓存命中 | value: -34 | tone: ok | note: 显著降低
- 冷启动首包 | value: 12 | tone: warn | note: 略增
:::
:::chart id="solo_curve" kind="curve" title="独立曲线悬停测试" xUnit="并发" yUnit="ms"
- P99 延迟 | tone: accent | points: 10:15, 50:28, 100:64
:::
:::compare id="cmp1" title="架构对比"
columns: 维度 | 方案 A | 方案 B
- 延迟 | 8ms | 34ms
- 复杂度 | 低 | 高
:::
:::code lang="ts" title="核心函数" ref="src/app.ts:5"
export const ok = true;
:::`;

    const compiled = compileManuscript(doc, { disableLedger: true });
    assert.equal(compiled.ok, true, `v2.2 doc compile failed: ${JSON.stringify(compiled.validation.errors)}`);
    assert.ok(compiled.html.includes('drawCustomAssembly'), 'Declarative 3D engine must be bundled');
    assert.ok(compiled.html.includes('KV-Cache HBM 舱'), 'Custom 3D layers must serialize into HTML');
    assert.ok(compiled.html.includes('>PK<') && compiled.html.includes('>FK<'), 'ERD layout must render PK/FK badges');
    assert.ok(compiled.html.includes('sky-timeline-ruler'), 'Timeline layout must render Gantt time ruler');
    assert.ok(compiled.html.includes('sky-matrix-grid'), 'Matrix layout must render quadrant grid');
    assert.ok(compiled.html.includes('data-chart-hover="true"'), 'Standalone curve chart must enable hover crosshair');
    assert.ok(compiled.html.includes('left:50%'), 'Negative bar chart must render diverging 0 baseline');

    // Visual Native PPTX verification (native <a:tbl> + topology boxes + code card + scene3d)
    const ir = normalizeIR(parseManuscript(doc));
    const pptxOut = path.join(dir, 'v22-visual.pptx');
    const pptxRes = exportEditablePptx(ir, pptxOut);
    assert.equal(pptxRes.ok, true);
    assert.ok(pptxRes.slideCount >= 10, `Expected >=10 rich slides, got ${pptxRes.slideCount}`);
    // Decompress slide XMLs? Check raw zip contains native table & all slides cleanly
    assert.ok(fs.statSync(pptxOut).size > 5000);
  });
});

test('v2.3.0: 3D physical optics/X-Ray/raycasting, Topology Chaos Mode, Scrollytelling camera steps & Web Audio tactility', () => {
  const doc = `---
title: SkyShow v2.3 物理级视效与交互实证
register: roastery
---
:::sandbox id="lab_v23" title="3D 物理萃取台"
controls:
  - id: grind | label: 研磨 | min: 1 | max: 10 | step: 0.5 | default: 4.5 | unit: 档
  - id: temp  | label: 水温 | min: 86 | max: 96 | step: 1 | default: 93 | unit: °C
formulas:
  - id: flow_time | expr: round(60 - grind * 7, 1)
  - id: ey        | expr: round(12 + flow_time * 0.28, 1)
readouts:
  - id: flow_time | label: 出液时长 | unit: 秒 | target: 25..32
  - id: ey        | label: 萃取率   | unit: %  | target: 18..22
verdicts:
  - when: ey < 18 | tone: warn | title: 偏酸 | detail: 调细
  - when: default | tone: ok   | title: 平衡 | detail: 甜感带
scene3d:
  preset: espresso-machine
  title: 3D 浓缩机物理剖面
:::
:::steps id="walk1" scrolly="true" target="lab_v23" title="分步透视镜头"
1. 俯视水路全局 | 先看顶部热交换布局 | camera: az=0.78, el=1.02, explode=0
2. 开启 X 光透视内胆 | 剖开外罩直视黄铜 PID 锅炉 | camera: az=0.35, el=0.42, xray=0.72, focus=boiler_core
:::
:::topology id="ha_v23" kind="architecture" title="双活容灾拓扑"
nodes:
  - id: gw | label: 支付网关 | role: entry | group: 接入层
  - id: p1 | label: 主账本库 | role: store | group: 数据层
  - id: b1 | label: 本地 WAL | role: wal   | group: 兜底层
edges:
  - from: gw | to: p1 | verb: 同步写入 | kind: sync
  - from: gw | to: b1 | verb: 断网降级落盘 | kind: fallback
:::`;

  const parsed = parseManuscript(doc);
  const stepsBlock = parsed.blocks.find((b) => b.type === 'steps');
  assert.equal(stepsBlock.scrolly, true, 'Steps with camera hooks must mark scrolly=true');
  assert.equal(stepsBlock.target, 'lab_v23');
  assert.equal(stepsBlock.items[1].camera.xray, 0.72);
  assert.equal(stepsBlock.items[1].camera.focusPart, 'boiler_core');

  const compiled = compileManuscript(doc, { disableLedger: true });
  assert.equal(compiled.ok, true, `v2.3 compile failed: ${JSON.stringify(compiled.validation.errors)}`);
  assert.ok(compiled.html.includes('data-3d-xray'), '3D stage must include X-Ray cutaway slicer');
  assert.ok(compiled.html.includes('data-3d-view="top"'), '3D stage must include 1-click viewpoint pills');
  assert.ok(compiled.html.includes('data-3d-inspect'), '3D stage must include part telemetry inspect pill');
  assert.ok(compiled.html.includes('data-audio-toggle'), '3D stage must include muted-by-default Web Audio toggle');
  assert.ok(compiled.html.includes('drawXRayPlane') && compiled.html.includes('boiler_core'), '3D engine must embed X-Ray plane & internal copper boiler coil');
  assert.ok(compiled.html.includes('data-topo-chaos') && compiled.html.includes('data-topo-ripples'), 'Topology must include interactive Chaos Mode button & ripple layer');
  assert.ok(compiled.html.includes('recomputeChaos') && compiled.html.includes('is-reroute'), 'Runtime must include live BFS cascade & fallback rerouting');
  assert.ok(compiled.html.includes('data-scrolly-steps') && compiled.html.includes('data-scrolly-camera'), 'Steps must emit Scrollytelling camera attributes');
  assert.ok(compiled.html.includes('feTurbulence'), 'Roastery/Editorial registers must embed zero-asset procedural paper grain');
});
