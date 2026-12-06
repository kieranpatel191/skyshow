# SkyShow Semantic Manuscript DSL (`IR-SPEC v0.1`)

> 模型只写极简语义稿（约为手写 HTML 的 1/8 Token），编译器负责全部排版、SVG 自动布线、交互脚本与视觉品味。

## 1. Frontmatter（元数据头）

```yaml
---
title: 作品主标题（简短锋利，≤24字）
subtitle: 一句话点出核心问题或结论
mode: auto | explainer | topology | plan | sandbox | deck
register: auto | editorial | swiss | rams | daylight
theme: auto | light | dark
author: 可选作者或团队
tags: 标签1, 标签2
---
```

## 2. 统一积木块（任意组合，一稿多用）

### `:::verdict` — 首屏结论（Conclusion First）
```markdown
:::verdict
lead: 首屏最核心的一句话结论（支持 **加粗** 与 `行内代码`）
highlight: 关键判断徽标或参数摘要
takeaways:
  - 要点一
  - 要点二
:::
```

### `:::metrics` — 核心数字条（等宽光学数字）
```markdown
:::metrics
- label: 编译耗时 | value: 42ms | note: 零依赖单文件产出 | tone: accent
- label: Token 节省 | value: 87% | note: 对比手写 HTML | tone: ok
:::
```

### `:::topology` — 10 类交互拓扑与单步回放
`kind`: `architecture | flow | sequence | state-machine | pipeline | erd | layered | matrix | timeline | mindmap`
```markdown
:::topology id="main-flow" kind="architecture" title="支付高可用链路" caption="点击节点查看上下游可达链路，或按步回放故障切换"
nodes:
  - id: client | label: 客户端 | group: 接入层 | role: entry | detail: 发起幂等支付请求 | ref: src/client.ts:18
  - id: gw | label: 支付网关 | group: 接入层 | role: core | detail: 签名校验与限流 | ref: src/gateway.ts:44
  - id: ledger | label: 账本主库 | group: 存储层 | role: store | detail: 强一致事务落账
edges:
  - from: client | to: gw | verb: 携带幂等键提交 | kind: sync
  - from: gw | to: ledger | verb: 写入事务流水 | kind: sync
steps:
  - title: 正常受理 | active: client,gw | edge: client->gw | note: 客户端生成唯一请求键防止重复扣款
  - title: 事务落账 | active: gw,ledger | edge: gw->ledger | note: 网关校验后原子写入账本
diagnosis:
  - level: warn | title: 单点风险 | detail: 账本主库切换期间需启用本地 WAL 缓冲
:::
```

### `:::plan` — 倒金字塔可展开方案树 + 内联决策回传
采用缩进层表达 `Why › What › How › Where`，缩进 2 空格为子层级。
```markdown
:::plan id="impl-plan" title="实施方案树" why="用户希望在不中断现有流程的前提下增加定时发送能力" files="+4 ~3"
- [what] 撰写区新增定时发送入口 | tag: 行为
  exhibit: mock | 撰写弹窗底部并列 [立即发送] 与 [定时发送 ▾]，默认折叠预设时间项
  - [how] 点击定时仅落草稿定时表，不触发即时投递 | ref: server/routes.ts:18
    exhibit: schema | sql | CREATE TABLE scheduled_jobs (id TEXT PRIMARY KEY, send_at INTEGER NOT NULL, status TEXT);
    ask: retry_policy | 投递失败时如何重试？ | options: 指数退避 3 次后通知用户 (推荐) ; 立即失败并转回草稿 ; 无限重试直到成功 | default: 0
  - [where] server/routes.ts:18 · createScheduled() | ref: server/routes.ts:18
    exhibit: code | ts | export async function createScheduled(req) { return db.insert(req); }
- [scope] 本次不改动范围：普通即时发送、邮件底层通道、历史草稿结构
:::
```

### `:::sandbox` — 因果互动实验沙盒（先分章讲懂，再亲手玩坏它）
```markdown
:::sandbox id="espresso" title="意式浓缩萃取因果实验室" question="为什么同样一包豆子，换个刻度就从尖酸变焦苦？"
controls:
  - id: grind | label: 研磨粗细 | min: 1 | max: 10 | step: 0.5 | default: 4.5 | unit: 档 | note: 数值越小越细
  - id: temp | label: 萃取水温 | min: 86 | max: 98 | step: 1 | default: 93 | unit: °C
  - id: dose | label: 粉量 | min: 14 | max: 22 | step: 0.5 | default: 18 | unit: g
formulas:
  - id: flow_time | expr: clamp(round(12 + (10 - grind) * 3.1 + (dose - 18) * 1.4, 1), 8, 65)
  - id: ey | expr: clamp(round(12.5 + (flow_time - 14) * 0.42 + (temp - 90) * 0.45, 1), 10, 30)
  - id: tds | expr: round(ey * dose / 36, 2)
readouts:
  - id: flow_time | label: 萃取时长 | unit: 秒 | target: 25..32
  - id: ey | label: 萃取率 (EY) | unit: % | target: 18..22
  - id: tds | label: 浓度 (TDS) | unit: % | target: 8..11
verdicts:
  - when: ey < 18 | tone: warn | title: 萃取不足 · 尖锐发酸 | detail: 水流穿过太快，只带出了前段酸质，甜感还没来得及析出。调细研磨或提高水温。
  - when: ey > 22 | tone: danger | title: 过度萃取 · 干涩焦苦 | detail: 细粉阻力过大导致浸泡超时，木质苦涩物质大量溶出。调粗研磨降低阻力。
  - when: default | tone: ok | title: 甜感黄金带 · 平衡顺滑 | detail: 酸甜苦达到结构平衡，油脂细腻绵密，正是教科书级出品。
chapters:
  - title: 01 · 错误示范：磨太粗 | set: grind=8, temp=90, dose=18 | note: 18 秒就冲完，入口尖酸单薄
  - title: 02 · 黄金正解：平衡萃取 | set: grind=4.5, temp=93, dose=18 | note: 28 秒稳态流速，萃取率落入 20% 甜感带
  - title: 03 · 过头反例：磨太细堵死 | set: grind=1.5, temp=96, dose=20 | note: 45 秒高压苦涩，焦苦盖过风味
  - title: 04 · 自由破坏：亲手调坏它 | interactive: true | note: 拖动下方滑块试试极限组合，观察右侧剖面与实时读数
scene3d:
  preset: cutaway-machine | title: 意式冲煮头实时物理剖面 | bindFlow: flow_time | bindHeat: temp | bindQuality: ey
:::
```

### `:::compare` — 结构化方案/能力对比矩阵
```markdown
:::compare title="方案权衡"
columns: 维度 | 方案 A | 方案 B
- 响应速度 | 50ms 确定性编译 | 30s 模型手写
- 离线可用 | 100% 单文件离线 | 依赖外链
:::
```

### `:::steps` — 分步故事讲解 / 演进时间线
```markdown
:::steps title="三步闭环"
1. 写极简源稿 | 模型只输出核心语义，省 87% Token
2. 50ms 校验编译 | 自动布线、排版与对比度门禁
3. 页面批注回传 | 点选方案直接回流 Agent 对话
:::
```

### `:::ask` — 独立页面级决策问题（可挂在任意位置）
```markdown
:::ask id="launch_mode" title="首版优先交付范围？"
- 立即发布全量五合一 (推荐)
- 先上线核心编译与工作台
:::
```

### `:::code` — 证据代码/配置切片
````markdown
:::code lang="ts" title="核心入口" ref="src/core/compiler.mjs:12"
export function compile(manuscript) { ... }
:::
````
