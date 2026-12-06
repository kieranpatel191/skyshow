---
title: SkyShow：把复杂想法压进一页能玩的活文档
subtitle: 为什么让 AI 手写 HTML 是效率与品味的死胡同？一源多投如何用 1/8 Token，同时编译出 12 栏编辑网格、语义拓扑、3D 实体实验室与原生 PPTX
mode: explainer
register: editorial
theme: light
author: SkyShow Studio
tags: 一源多投, 12 栏 Bento, 东方静奢
---

:::verdict
lead: **好品味不能靠反复求 AI “画高级一点”，必须编译进确定性设计内核。** AI 只输出 1/8 Token 的极简语义源稿，编译器在 5ms 内本地投影出三套结构骨架、语义拓扑、3D 实体仪、16:9 幻灯片与原生 PPTX。
highlight: 1/8 Token 语义源稿 · 12 栏高密编辑网格 · 0 额外 Token 投影 6 种交付物
takeaways:
  - 界面外框极度克制，内容内核却可并置机制曲线、语义拓扑、代码目录树、可点原型与 3D 实体实验室
  - 同一份源稿通过「1/2/3 实景轻选台条」在社论长卷、瑞士双栏与仪表展台间毫秒变形，绝非换皮
  - 外观账本自动防撞脸 + 作用域品味记忆 + 原生 Chrome 事实红灯体检，零依赖稳守 200 分下限
:::

:::metrics
- label: 模型输出压缩 | value: ~1/8 | note: 剥离 79% 坐标与样板代码 | tone: accent
- label: 本地编译耗时 | value: <5ms | note: 纯 Node 标准库，0 外部依赖 | tone: ok
- label: 一源多投格式 | value: 6 种 | note: 长页 / 幻灯片 / PPTX / PDF / PNG / MD | tone: neutral
- label: 离线可用性 | value: 100% | note: 图片 base64 内嵌，无 CDN 断网照玩 | tone: ok
:::

:::chart id="token_breakdown" kind="phases" span=7 panel="A · TOKEN 账单" meta="实测均值 4,893 tok" title="为什么不能让 AI 直接手写 HTML？" caption="手写一页完整交互 HTML 平均耗费 4,893 Token，其中近 8 成与核心思想毫无关系"
- label: SVG 坐标路径 | value: 47 | unit: % | tone: danger | note: 最费 Token 且极易算错压边，交由确定性布线引擎自动生成
- label: HTML 结构样板 | value: 17 | unit: % | tone: warn | note: 重复容器与无障碍属性，编译器 1ms 补齐
- label: CSS 样式表 | value: 15 | unit: % | tone: muted | note: 写死在 4 套 DTCG 令牌体系内，彻底杜绝 AI 彩虹味
- label: 真正有效内容 | value: 21 | unit: % | tone: ok | note: 唯一值得大模型专注思考的部分——极简语义源稿
:::

:::kv id="engine_specs" span=5 panel="B · 内核规格" meta="v1.0 纯净标准库" title="确定性编译引擎硬指标"
- 运行时依赖 | 0 npm packages | 纯 Node.js 22 ESM 标准库 | tone: ok
- 单页编译延迟 | 2–5 ms | 无需等待模型吐 HTML | tone: accent
- 视觉与动效地板 | 60 fps · CLS 0 | 尊重减少动态效果设置 | tone: ok
- 反同质化机制 | 外观账本 (近 8 次) | 连续撞脸自动微调推荐 | tone: neutral
- 原生 PPTX 导出 | OOXML ZIP | 0 额外 Token，Keynote 可编辑 | tone: accent
- 离线自包含 | 100% 单文件 | 图片自动 base64 内嵌 | tone: neutral
:::

:::topology id="skyshow_pipeline" kind="pipeline" span=12 panel="C · 编译管线" meta="支持缩放 / 路径探针 / 粒子流" title="SkyShow 一源多投编译与双向闭环" caption="轻点节点聚焦上下游，按「回放」单步推演，或开启右侧「路径探针」点两个节点追踪最短链路"
nodes:
  - id: pref | label: 偏好与外观账本 | group: 唯一真源 | role: store | detail: 记住首选模式、分场景气质、品味原话与近 8 次防撞脸记录 | ref: src/core/config.mjs:1 | badge: ~/.skyshow
  - id: agent | label: 任意 AI Agent | group: 语义创作层 | role: entry | detail: Antigravity / Claude Code / Codex / Cursor 仅输出极简源稿 | ref: skill/SKILL.md:1 | badge: 1/8 Token
  - id: gate | label: 校验与安全门禁 | group: 编译引擎 | role: fsm | detail: 拦截拓扑悬空边、重名决策、非法公式与不安全脚本 | ref: src/core/validator.mjs:1 | badge: Pre-Flight
  - id: compiler | label: 异构骨架编译器 | group: 编译引擎 | role: core | detail: 同一语义树编出社论 / 双栏 / 展台三套结构 + 16:9 幻灯片 + PPTX | ref: src/core/compiler.mjs:1 | badge: <5ms
  - id: html | label: 单文件活画布 | group: 投影交付层 | role: entry | detail: 100% 离线可交互，内建批注回传与本地导出 PPTX / PDF / PNG | ref: src/runtime/client.js:1 | badge: 6 种格式
edges:
  - from: pref | to: agent | verb: 注入习惯与账本 | kind: sync
  - from: agent | to: gate | verb: 提交极简语义稿 | kind: sync
  - from: gate | to: compiler | verb: 通过结构与安全门 | kind: sync
  - from: compiler | to: html | verb: 5ms 编出活画布 | kind: sync
  - from: html | to: agent | verb: 选方案与批注回传 | kind: async
steps:
  - title: 读偏好与账本 | active: pref,agent | edge: pref->agent | note: AI 动笔前先读取你的首选工作方式、品味原话与近期外观账本
  - title: 极简语义校验 | active: agent,gate | edge: agent->gate | note: 只写核心观点、曲线、拓扑与公式，编译前拦截全部结构错误
  - title: 异构投影编译 | active: compiler,html | edge: compiler->html | note: 一份源稿零额外 Token 投影出三套版式、演示模式与原生 PPTX
  - title: 双向回传闭环 | active: html,agent | edge: html->agent | note: 你在网页内拍板方案或批注，一键直连 Studio 喂回 AI 继续执行
dimensions:
  - label: 1/8 Token 语义输入 | key: false
  - label: 5ms 本地编译与安全门禁 | key: true
  - label: 0 额外 Token 衍生 6 种交付物 | key: false
:::

:::tree id="repo_tree" span=5 panel="D · 架构目录" meta="纯净模块化" title="SkyShow 核心代码地图"
bin/ | 入口层
  skyshow.mjs | 统一 CLI（compile / studio / scan / export） | badge: CLI
src/core/ | 确定性编译内核
  parser.mjs | 语义稿解析（16 种块 + Bento 跨度）
  validator.mjs | 编译前红灯门禁与安全隔离
  compiler.mjs | 社论 / 双栏 / 展台三骨架投影
src/renderers/ | 高密度视觉引擎
  topology.mjs | 语义图形 + 编号时序图 + 45° 标尺
  plan-tree.mjs | 调用链跳转 + 行级 Diff 代码
  charts.mjs | SVG 曲线 / 柱图 / 写信原型 + 标注钉
src/runtime/ | 零 CDN 交互运行时
  iso3d.js | 三色调墨线 3D 工业实体仪引擎 | badge: 60fps
  client.js | 粒子流 / 路径探针 / 双向回传 FSM
src/adapters/ | 外部投影与实证
  pptx-writer.mjs | 零依赖原生 OOXML .pptx 生成器 | badge: 0-dep
  browser-audit.mjs | 原生 Chrome CDP 视觉体检
:::

:::cases id="routing_matrix" span=7 panel="E · 智能组合路由" meta="复杂留给系统" title="四大高频场景：系统如何自动组合呈现？" caption="你只管说想法，系统自动挑选最省 Token 且信息密度最高的组合"
- title: 深度科普与协议深潜 | metric: 12 栏 Bento | tone: accent | symptom: 组合：编号时序图 + 状态机回放 + RFC 规格 KV + 警示 Callout。 | action: 一键切 16:9 幻灯片或导出矢量 PDF
- title: 架构梳理与读代码 | metric: 瑞士双栏 | tone: ok | symptom: 组合：左锁大字结论与目录 + 右屏圆柱 DB / WAL 队列 + 路径探针。 | action: 支持本地一键扫描代码库并自动诊断循环依赖
- title: 产品 RFC 与方案拍板 | metric: 双向闭环 | tone: warn | symptom: 组合：写信原型 + 标注钉 + 可点调用链直跳 Diff 代码 + 可改 SQL。 | action: 底部浮条汇总全部拍板与行批注，一键回传 AI
- title: 物理机制与因果实验 | metric: 3D 实体仪 | tone: neutral | symptom: 组合：三色调墨线 3D 实体设备 + 真实仪表盘 + 溶出曲线 + 翻车对照。 | action: 先分章演示错法/正解，再放手让读者拧坏参数
:::

:::compare span=12 panel="F · 上游多维超越" meta="6 大参考项目融合" title="横向解剖：为什么 SkyShow 比单点轮子更强？"
columns: 维度 | 代表上游强项 | SkyShow v1.0 融合与超越
- 信息密度与编排 | answer-me-with-html（1/8 Token + 三栏 Bento） | 12 栏任意跨度 Bento（`A..F` 面板）+ `kv / callout / tree` + 三套异构骨架毫秒瞬切
- 架构与流程表达 | Archify × visual-explainer（语义图形 + 标尺） | 圆柱 DB / 槽位队列 / 八角熔断 + 45° 标尺 + SVG 真实路径粒子流 + 缩放平移 + A→B 路径探针
- 方案评审与回传 | html-plan（调用链跳转 + Diff + 原型标注钉） | 可点调用链直达语法高亮行级 Diff + 行级批注 + 真实写信/终端原型 + 在线/离线双轨跨 Agent 回传
- 3D 物理互动实验 | SIMULAB（墨线 3D 实景 + 压力表 + 3 杯记分） | 零 CDN 纯 Canvas 三色调工业实体机（压力表/电子秤/液柱/萃一杯/双活机架）+ 60fps 休眠节能
- 审美防呆与交付 | huashu-design × visual-explainer（账本 + PPTX） | 外观账本防撞脸 + 作用域品味记忆 + 零依赖 10ms 原生可编辑 `.pptx` + 印刷级 PDF
:::

:::ask id="favorite_entry" title="日常用 SkyShow 时，你最想把哪种体验设为默认？"
- 智能路由 + 轻选台条：1:1 大图直开，按 1/2/3 随时换骨架 (推荐)
- 固定瑞士双栏：永远左锁结论目录、右侧直出主图
- 固定仪表展台：互动沙盒或架构图永远顶在首屏 C 位
:::
