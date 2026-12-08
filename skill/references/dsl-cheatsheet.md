# SkyShow DSL 完整速查表（1/8 Token 写法 + 跨区块联动）

> 所有 `:::block` 头部均支持 12 栏 Bento 跨度：`span=4..12`、`panel="区块小标题"`、`meta="右侧补充信息"`。
> 题材谱系 `register`：`auto | editorial | roastery | atelier | press | swiss | rams | daylight`。
> 支持的表达式函数（`:::sandbox` `formulas` / `verdicts` 与 `:::cases` `match`）：`+ - * / % ( ) ? : < <= > >= == != && || and or not` 以及 `min / max / clamp / abs / round / floor / ceil / sqrt / pow / log / exp`。

```markdown
---
title: 直击人心的清晰主标题
subtitle: 一句话点出问题与可玩之处（说人话，禁用 AI 套话）
mode: auto | explainer | topology | plan | sandbox | deck
register: auto | roastery | atelier | press | swiss | editorial | rams | daylight
layout: auto | monograph | broadsheet | cockpit
theme: light | dark | system
author: 作者名（可选）
tags: 架构, 性能（可选）
---

:::verdict
lead: 首屏最核心的一句话判断
highlight: 引导动手的第一步提示
takeaways:
  - 要点 1（具体机制，不喊口号）
  - 要点 2
:::

:::metrics span=12
- 指标名 | 28.1s | 补充说明 | tone: ok|warn|danger|accent|neutral
:::

:::sandbox id="lab1" span=12 panel="因果实验台" title="调参看因果" question="亲手拨动滑块观察指标与 3D 剖面变化"
controls:
  - id: grind | label: 研磨粗细 | min: 1 | max: 10 | step: 0.5 | default: 4.5 | unit: 档 | note: 越小越细
  - id: temp  | label: 水温     | min: 86 | max: 96 | step: 0.5 | default: 93 | unit: °C
formulas:
  - id: flow_time | expr: round(clamp(62 - grind * 7.5 + (93 - temp) * 0.4, 10, 65), 1)
  - id: ey        | expr: round(clamp(12 + flow_time * 0.28 + (temp - 90) * 0.3, 10, 26), 1)
readouts:
  - id: flow_time | label: 出液时间 | unit: 秒 | target: 25..32
  - id: ey        | label: 萃取率   | unit: %  | target: 18..22
chapters:
  - title: 磨太粗（14 秒） | set: grind=7.5, temp=92 | note: 水流过快，酸尖单薄
  - title: 刚好平衡（28 秒） | set: grind=4.5, temp=93 | note: 甜感饱满、尾韵干净
  - title: 磨太细（41 秒） | set: grind=2.5, temp=94 | note: 阻力过大，苦涩发干
verdicts:
  - when: flow_time < 22 || ey < 18 | tone: warn | title: 萃取不足 | detail: 调细研磨度以增加粉饼阻力
  - when: flow_time > 34 || ey > 22 | tone: danger | title: 过度萃取 | detail: 调粗研磨度并适当降温
  - when: default | tone: ok | title: 甜感黄金窗口 | detail: 酸甜苦平衡，油脂绵密
scene3d:
  # preset: espresso-machine | server-rack | token-bucket | pipeline-stage | battery-cell | custom
  preset: espresso-machine | title: 3D 意式浓缩机剖面 | flow: flow_time | heat: temp
:::

:::scene3d id="iso1" span=6 title="3D 结构剖面" preset="server-rack"
# 独立 3D 剖面块；使用 preset="custom" 或写 layers 时可自定义任意多层级等轴测剖面
layer: ingress | 接入网关 | shape: slab | tone: accent | detail: 熔断与限流入口
layer: engine  | 核心计算舱 | shape: chamber | tone: ok | detail: 并行处理流水线
layer: storage | 持久化队列 | shape: cylinder | tone: warn | detail: 本地 NVMe WAL
:::

:::chart id="c1" kind="curve" bindSandbox="lab1" bindX="flow_time" span=7 title="机制曲线" xUnit="秒" yUnit="%" zone="25..32" zoneLabel="甜感窗"
# bindSandbox + bindX 启用双向联动：拉滑块带动游标，拖曲线也能反推滑块参数
- label: 果酸 | tone: warn | points: 0:0, 12:82, 30:98
- label: 甜感 | tone: ok   | points: 0:0, 18:45, 28:92, 40:88
:::

:::chart id="c2" kind="bars" span=5 title="耗时对比" unit="ms"
- 缓存命中 | value: 3.2 | tone: ok | note: P99
- 穿透回源 | value: 48.5 | tone: warn | note: 触发降级
:::

:::chart id="c3" kind="phases" span=12 title="请求生命周期占比"
- DNS+TLS | value: 18 | tone: muted | note: 首次建连
- 业务计算 | value: 52 | tone: accent | note: 核心耗时
- 落盘写 WAL | value: 30 | tone: ok | note: 异步刷盘
:::

:::cases id="cases1" targetSandbox="lab1" span=12 title="对症反查"
# targetSandbox + preset / fixPreset / match 联动高亮并支持一键复现/救回
- title: 症状名 | metric: 关键指标 | tone: warn | symptom: 真实体感 | action: 第一优先动作 | preset: grind=7.5 | presetLabel: 复现 | fixPreset: grind=4.5 | fixLabel: 一键救回 | match: flow_time < 22
:::

:::topology id="arch" kind="architecture|flow|sequence|state-machine|pipeline|erd|layered|matrix|timeline|mindmap" span=12 panel="架构拓扑" title="标题"
nodes:
  # role 语义图形：entry=胶囊 | store/db=圆柱数据库 | wal/queue=槽位队列 | fsm/security=八角切角 | external=虚线框
  # erd 可用 fields: id PK, user_id FK, status；timeline 可用 start: 0 | duration: 3；matrix 可用 col: 1 | row: 1
  - id: a | label: 节点A | group: 接入层 | role: entry|core|store|wal|fsm|external | detail: 说明 | ref: file.ts:12 | badge: 标签
edges:
  # sequence 模式自动编号；noteOn: from|to 控制状态芯片落在哪一方时间轴上
  - from: a | to: b | verb: 动作动词 | kind: sync|async|fallback | note: 状态芯片 | noteOn: to
scenarios:
  - title: ⚡ 拔掉主库网线 | fault: b | active: a,c | edges: a->c | tone: danger | note: 故障发生后的真实表现
steps:
  - title: 步骤名 | active: a,b | edge: a->b | note: 本步说明
dimensions:
  - label: 6.4ms 事务落盘 | key: true
:::

:::mockup id="ui1" device="desktop|mobile" frame="composer|terminal|card" span=7 title="可点原型" windowTitle="窗口标题"
state: 状态一
to: 收件人
subject: 主题
body: 正文
menu: *推荐预设::本地时间 | 备选一::说明
actions: 设定明早 9:00 发送->1 | 立即发送
pin: 1 | 标注标题 | 说明原因 | server/routes.ts:18
:::

:::plan id="plan1" title="实施方案树" why="真实用户痛点" files="+4 ~3"
- [what] 顶层行为拆解
  exhibit: calls
    ~ <Composer/> @ ui/Composer.tsx:42
      + createScheduled(req) @ server/routes.ts:18
  - [how] 机制与可编辑 Schema | ref: server/routes.ts:18
    exhibit: schema | sql
      CREATE TABLE scheduled_messages (id TEXT PRIMARY KEY);
    ask: q1 | 待拍板问题？ | options: 方案A（推荐） ; 方案B | default: 0
  - [where] server/routes.ts:18 · createScheduled() | ref: server/routes.ts:18
    exhibit: code | ts | server/routes.ts:18
      + export async function createScheduled(req) {
      ~   return db.insert(req);
      + }
:::

:::ask id="q_solo" prompt="独立拍板问题？" multi="false" default="0"
- 方案 A（推荐）
- 方案 B
:::

:::compare id="cmp1" span=12 title="多方案横向对比"
| 维度 | 方案 A | 方案 B |
| 延迟 | 4ms | 28ms |
| 复杂度 | 低 | 中 |
:::

:::steps id="flow1" span=12 title="落地步骤"
# 普通步骤卡：
- 准备阶段 | 先跑基线测试 | Step 1
- 灰度发布 | 放量 5% 观察 P99 | Step 2
# 或开启 Scrollytelling 分步镜头联动（scrolly="true" target="scene3d或topology的id"）：
# 1. 透视内胆 | 滚到或点击此卡自动旋转 3D 镜头并推开 X 光剖面 | camera: az=0.35, el=0.42, xray=0.7, explode=1, focus=boiler_core
# 2. 断网演练 | 自动触发拓扑情景推演 | scenario: 0
:::

:::code lang="ts" title="核心实现" ref="src/app.ts:12" span=12
+ export function run() { return true; }
:::

:::kv id="specs" span=5 cols=1 title="关键参数"
- 键名 | 值 | 补充说明 | tone: accent|ok|warn|danger|neutral
:::

:::callout span=12 tone="info|ok|warn|danger" title="关键提示"
支持标准 Markdown。
:::

:::tree id="files" span=5 title="改动地图"
src/ | 核心目录
  routes.ts | 说明 | badge: + 新建
:::
```
