# SkyShow DSL 速查表（1/8 Token 写法 + 跨区块联动）

> 所有 `:::block` 头部均支持 12 栏 Bento 跨度：`span=4..12`、`panel="区块小标题"`、`meta="右侧补充信息"`。
> 题材谱系 `register`：`auto | editorial | roastery | atelier | press | swiss | rams | daylight`。

```markdown
---
title: 直击人心的清晰主标题
subtitle: 一句话点出问题与可玩之处（说人话，禁用 AI 套话）
mode: auto | explainer | topology | plan | sandbox | deck
register: auto | roastery | atelier | press | swiss | editorial | rams | daylight
layout: auto | monograph | broadsheet | cockpit
---

:::verdict
lead: 首屏最核心的一句话判断
highlight: 引导动手的第一步提示
takeaways:
  - 要点 1（具体机制，不喊口号）
  - 要点 2
:::

:::topology id="arch" kind="architecture|flow|sequence|state-machine|pipeline|erd|layered|matrix|timeline|mindmap" span=12 panel="架构拓扑" title="标题"
nodes:
  # role 语义图形：entry=胶囊 | store/db=圆柱数据库 | wal/queue=槽位队列 | fsm/security=八角切角 | external=虚线框
  - id: a | label: 节点A | group: 接入层 | role: entry|core|store|wal|fsm|external | detail: 说明 | ref: file.ts:12 | badge: 标签
edges:
  # sequence 模式自动编号；noteOn: from|to 控制状态芯片落在哪一方时间轴上
  - from: a | to: b | verb: 动作动词 | kind: sync|async|fallback | note: 状态芯片 | noteOn: to
scenarios:
  # 交互情景按钮（如“拔掉主库网线”、“假如第 3 包丢了？”）
  - title: ⚡ 拔掉主库网线 | fault: b | active: a,c | edges: a->c | tone: danger | note: 故障发生后的真实表现
steps:
  - title: 步骤名 | active: a,b | edge: a->b | note: 本步说明
dimensions:
  - label: 6.4ms 事务落盘 | key: true
:::

:::chart id="c1" kind="curve|bars|phases" bindSandbox="lab1" bindX="flow_time" span=7 title="机制曲线" xUnit="秒" yUnit="%" zone="25..32" zoneLabel="甜感窗"
# 设置 bindSandbox + bindX 后，拖动沙盒滑块会实时带动曲线上的竖直游标与交叉点读数
- label: 果酸 | tone: warn | points: 0:0, 12:82, 30:98
:::

:::cases id="cases1" targetSandbox="lab1" span=12 title="对症反查"
# 设置 targetSandbox + preset / fixPreset / match，卡片会随沙盒高亮并支持“一键复现 / 救回”
- title: 症状名 | metric: 关键指标 | tone: warn | symptom: 真实体感 | action: 第一优先动作 | preset: x=8 | presetLabel: 复现 | fixPreset: x=4.5 | fixLabel: 一键救回 | match: y < 18
:::

:::mockup id="ui1" device="desktop|mobile" frame="composer|terminal|card" span=7 title="可点原型" windowTitle="窗口标题"
state: 状态一
to: 收件人
subject: 主题
body: 正文
menu: *推荐预设::本地时间 | 备选一::说明
# 按钮后加 ->1 可在点击后真实切到第 2 个状态标签
actions: 设定明早 9:00 发送->1 | 立即发送
# 标注钉第 4 段写 file:line，自动生成“看背后代码 →”跳转按钮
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
