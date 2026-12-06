# SkyShow DSL 速查表（1/8 Token 写法）

```markdown
---
title: 简短主标题（≤24字）
subtitle: 一句话点出问题或结论
mode: auto | explainer | topology | plan | sandbox | deck
register: auto | editorial | swiss | rams | daylight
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

:::topology id="arch" kind="architecture|flow|sequence|state-machine|pipeline|erd|layered|matrix|timeline|mindmap" title="标题"
nodes:
  - id: a | label: 节点A | group: 接入层 | role: entry|core|store | detail: 说明 | ref: file.ts:12
edges:
  - from: a | to: b | verb: 必须写动作动词 | kind: sync|async|fallback
steps:
  - title: 步骤名 | active: a,b | edge: a->b | note: 本步说明
diagnosis:
  - level: ok|warn|danger | title: 诊断结论 | detail: 说明
:::

:::plan id="plan1" title="实施方案树" why="原始诉求" files="+3 ~2"
- [what] 顶层按用户可判断的行为拆分
  exhibit: mock | 界面或行为示意
  - [how] 关键机制说明 | ref: src/a.ts:10
    exhibit: schema | sql | CREATE TABLE ...
    ask: q1 | 待拍板问题？ | options: 方案A (推荐) ; 方案B | default: 0
  - [where] src/a.ts:10 · fnName() | ref: src/a.ts:10
    exhibit: code | ts | export function fnName() {}
:::

:::sandbox id="lab1" title="因果实验室" question="核心问题？"
controls:
  - id: x | label: 参数X | min: 1 | max: 10 | step: 1 | default: 5 | unit: 档
formulas:
  - id: y | expr: clamp(round(x * 3.2, 1), 0, 50)
readouts:
  - id: y | label: 结果Y | unit: % | target: 12..20
verdicts:
  - when: y < 12 | tone: warn | title: 偏低 | detail: 原因与建议
  - when: default | tone: ok | title: 理想区间 | detail: 平衡状态说明
chapters:
  - title: 01 错法 | set: x=1 | note: 为什么出错
  - title: 02 正解 | set: x=5 | note: 平衡状态
  - title: 03 自由玩坏它 | interactive: true | note: 拖动滑块观察变化
scene3d:
  preset: cutaway-machine | title: 3D 剖面视图 | bindFlow: y | bindHeat: x
:::

:::chart id="c1" kind="curve|bars|phases" title="机制与数据图" xUnit="秒" yUnit="%" zone="25..32" zoneLabel="黄金带"
- label: 曲线A | tone: ok | points: 0:0, 15:60, 30:92
# 若为 bars 或 phases：
- label: 阶段一 | value: 45 | unit: % | tone: accent | note: 说明
:::

:::cases id="cases1" title="4 类边界场景对照"
- title: 场景名 | metric: 关键值 | tone: ok|warn|danger|accent | symptom: 现象与根因 | action: 第一优先动作
:::

:::mockup id="ui1" device="desktop|mobile" title="可点击界面原型" windowTitle="窗口标题"
state: 状态一
headline: 界面标题
body: 说明文字
- label: 列表项 | value: 状态胶囊 | tone: ok
actions: 主按钮 | 次按钮
:::
```
