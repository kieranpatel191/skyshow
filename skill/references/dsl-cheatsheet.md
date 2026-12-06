# SkyShow v1.0 DSL 速查表（1/8 Token 高密写法）

> 所有 `:::block` 头部均支持可选的 12 栏 Bento 布局属性：`span=4|5|6|7|8|12`、`panel="A · 面板名"`、`meta="角标说明"`。

```markdown
---
title: 简短主标题（≤24字）
subtitle: 一句话点出问题或结论
mode: auto | explainer | topology | plan | sandbox | deck
register: auto | editorial | swiss | rams | daylight
layout: auto | monograph | broadsheet | cockpit
---

:::verdict
lead: 首屏最核心的一句话结论
highlight: 焦点摘要
takeaways:
  - 要点 1
  - 要点 2
:::

:::metrics
- label: 指标名 | value: 42ms | note: 简短说明 | tone: accent|ok|warn|danger|neutral
:::

:::topology id="arch" kind="architecture|flow|sequence|state-machine|pipeline|erd|layered|matrix|timeline|mindmap" span=8 panel="A · 拓扑" meta="可缩放/路径探针" title="标题"
nodes:
  # role 语义图形：entry=胶囊 | store/db=圆柱数据库 | wal/queue=槽位队列 | fsm/security=八角切角 | external=虚线框
  - id: a | label: 节点A | group: 接入层 | role: entry|core|store|wal|fsm|external | detail: 说明 | ref: file.ts:12 | badge: 标签
edges:
  # sequence 模式下自动编号，并支持 note: 右侧状态芯片
  - from: a | to: b | verb: 必须写动作动词 | kind: sync|async|fallback | note: 可选状态芯片
steps:
  - title: 步骤名 | active: a,b | edge: a->b | note: 本步说明
diagnosis:
  - level: ok|warn|danger | title: 诊断结论 | detail: 说明
dimensions:
  # 45° 建筑工程标尺（非 sequence 模式底部显示）
  - label: 6.4ms 事务落盘 | key: true
:::

:::kv id="specs" span=4 panel="B · 规格表" cols=1 title="关键参数"
- 键名 | 值 | 可选备注 | tone: accent|ok|warn|danger|neutral
:::

:::callout span=4 tone="info|ok|warn|danger" title="关键提示"
支持标准 Markdown（**加粗**、`行内代码`）。
:::

:::tree id="files" span=5 panel="C · 代码目录" title="目录影响面"
src/ | 核心目录
  routes.ts | 新增定时接口 | badge: + 新增
  worker.ts | CAS 扫描器 | badge: ~ 修改
:::

:::plan id="plan1" title="实施方案树" why="原始诉求" files="+3 ~2"
- [what] 顶层按用户可判断的行为拆分
  exhibit: calls
    ~ <Composer/> @ ui/Composer.tsx:42
      + createScheduled(req) @ server/routes.ts:18
  - [how] 关键机制说明 | ref: server/routes.ts:18
    exhibit: schema | sql
      CREATE TABLE scheduled_messages (id TEXT PRIMARY KEY);
    ask: q1 | 待拍板问题？ | options: 方案A (推荐) ; 方案B | default: 0
  - [where] server/routes.ts:18 · createScheduled() | ref: server/routes.ts:18
    exhibit: code | ts | server/routes.ts:18
      + export async function createScheduled(req) {
      ~   return db.insert(req);
      + }
:::

:::sandbox id="lab1" title="因果实验室" question="核心问题？"
controls:
  - id: grind | label: 参数X | min: 1 | max: 10 | step: 0.5 | default: 4.5 | unit: 档
formulas:
  - id: flow_time | expr: clamp(round(11 + (10 - grind) * 3.1, 1), 8, 65)
readouts:
  - id: flow_time | label: 耗时 | unit: 秒 | target: 25..32
verdicts:
  - when: flow_time < 25 | tone: warn | title: 偏快 | detail: 原因与建议
  - when: default | tone: ok | title: 理想区间 | detail: 平衡状态说明
chapters:
  - title: 01 错法 | set: grind=8.5 | note: 为什么出错
  - title: 02 正解 | set: grind=4.5 | note: 平衡状态
  - title: 03 自由玩坏它 | interactive: true | note: 拖动滑块观察变化
scene3d:
  # preset: espresso-machine (压力表+电子秤+萃一杯) | server-rack (双活主备+WAL 机架)
  preset: espresso-machine
  title: 3D 交互实体仪
  bindFlow: flow_time
  bindHeat: grind
:::

:::chart id="c1" kind="curve|bars|phases" span=7 title="机制与数据图" xUnit="秒" yUnit="%" zone="25..32" zoneLabel="黄金带"
- label: 曲线A | tone: ok | points: 0:0, 15:60, 30:92
:::

:::cases id="cases1" span=12 title="4 类边界场景对照"
- title: 场景名 | metric: 关键值 | tone: ok|warn|danger|accent | symptom: 现象与根因 | action: 第一优先动作
:::

:::mockup id="ui1" device="desktop|mobile" frame="composer|terminal|card" span=7 title="可点击界面原型" windowTitle="窗口标题"
state: 状态一
to: 收件人（composer 模式）
subject: 主题（composer 模式）
body: 正文说明
menu: *推荐选项::快捷键 | 备选一::说明
actions: 主按钮 | 次按钮
pin: 1 | 标注钉标题 | 解释为什么要这样设计
:::
```
