# SkyShow — High-Level Design (HLD)

> **Status**: Active Contract (v0.1)  
> **Architecture Axiom**: *One Compact Semantic IR → One Deterministic Aesthetic Compiler → One Living Single-File Canvas → Four Agent Surfaces (CLI / MCP / Skill / Studio).*

---

## 1. 五层极简内核架构

```
┌────────────────────────────────────────────────────────────────────┐
│  Surfaces (唯一真源，零双账)                                        │
│  CLI (`bin/skyshow.mjs`) · MCP (`src/mcp/server.mjs`)              │
│  Cross-Agent Skill (`skill/SKILL.md`) · Studio (`src/studio/`)     │
└───────────────────────────────┬────────────────────────────────────┘
                                │ reads/writes
┌───────────────────────────────▼────────────────────────────────────┐
│  Preference & Registry Layer (`src/core/config.mjs`)               │
│  ~/.skyshow/config.json (atomic rename, schema migration, favorites│
│  + usage weighting) & works library index                          │
└───────────────────────────────┬────────────────────────────────────┘
                                │ compiles
┌───────────────────────────────▼────────────────────────────────────┐
│  Compiler Pipeline (`src/core/`)                                   │
│  1. parser.mjs    (.skyshow.md -> AST)                             │
│  2. ir.mjs        (normalize + resolve preferred mode & register)  │
│  3. validator.mjs (pre-flight topology/anti-slop/ask-id gate)      │
│  4. compiler.mjs  (50ms deterministic single-file HTML emitter)    │
└───────────────────────────────┬────────────────────────────────────┘
                                │ composes
┌───────────────────────────────▼────────────────────────────────────┐
│  Design System & 5-Modality Renderers                              │
│  themes/tokens.mjs + stylesheets.mjs (4 registers × Light/Dark)    │
│  renderers/{blocks,topology,plan-tree,sandbox,scene3d,deck}.mjs    │
│  runtime/client.js (zero-dep interactive + safe math + 3D + FSM)   │
└───────────────────────────────┬────────────────────────────────────┘
                                │ ACL isolated
┌───────────────────────────────▼────────────────────────────────────┐
│  Optional Adapters (`src/adapters/`, never bloat core)             │
│  codebase-scanner.mjs (evidence-grounded repo graph & diagnosis)   │
│  browser-audit.mjs    (native Chrome CDP L3 visual/DOM sensor)     │
│  exporter.mjs         (PNG / Share Card / Deck frames / MD)        │
└────────────────────────────────────────────────────────────────────┘
```

---

## 2. 关键架构决策（ADR 摘要）

1. **零核心外部依赖（Pure Node.js >=20 ESM）**
   - 核心编译器、偏好引擎、本地工作台、stdio MCP Server 与原生 Chrome CDP 审计均使用 Node 标准库实现，杜绝 `node_modules` 膨胀与跨机器安装失败。
2. **受控安全数学求值器（Safe Expression Engine）**
   - 因果沙盒（`:::sandbox` / `:::scene3d`）在客户端内置纯递归下降数学表达式解释器（支持算术、比较、三元条件、`min/max/clamp/round/sqrt/exp/log/sin/cos/abs`），**严禁 `eval` / `new Function`**，保障高安全性与严格 CSP 兼容。
3. **双轨双向回传状态机（Dual-Track Respond FSM）**
   - 状态迁移：`IDLE -> COLLECTING -> SUBMITTING -> {SENT_TO_BRIDGE | FALLBACK_COPIED} -> IDLE`。
   - 当页面记录了 `bridgeUrl` 且本地 Studio 在线（超时 2500ms 探测）时，直接 `POST /api/respond` 并持久化到工作台与 MCP 反馈队列；超时/离线/跨设备转发时自动静默降级为**一键复制结构化回执 + 下载 `.skyshow-reply.json`**，无报错惊吓。
4. **防腐隔离层（ACL）**
   - 代码库扫描、Chrome CDP 截图/审计、导出模块全部分离在 `src/adapters/`，缺失外部工具（如无 Chrome）时优雅降级返回明确状态，永不破坏核心编译。
5. **确定性编译期门禁（Anti-Slop & Integrity Gate）**
   - 校验：缺失标题/结论、拓扑图悬空边/重名节点/无动词连线、决策树重名 `ask` ID、沙盒未定义变量引用、危险内联脚本、超载无意义装饰。严重错误（`error`）阻断输出并给出可机读修复指引。
