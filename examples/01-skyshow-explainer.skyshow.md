---
title: SkyShow：把复杂想法压进一页能玩的活文档
subtitle: 为什么让 AI 手写 HTML 是效率与品味的死胡同？一源多投如何用 1/8 Token，同时输出长页、演示稿、PPTX、PDF 与互动实验
mode: explainer
register: editorial
theme: light
author: SkyShow Studio
tags: 一源多投, 架构深潜, 东方静奢
---

:::verdict
lead: **好品味不能靠反复求 AI “画高级一点”，必须编译进确定性设计内核。** AI 只写极简语义脊梁，编译器零额外 Token 投影出三套结构骨架、16:9 演示稿、原生 PPTX、矢量 PDF 与 60fps 互动舞台。
highlight: 1/8 Token 语义源稿 · 3 套结构骨架瞬切 · 0 额外 Token 导出 PPTX / PDF / PNG
takeaways:
  - 界面外框极度克制，内容内核却可同时承载拓扑回放、机制曲线、因果沙盒、UI 原型与双向拍板
  - 同一份源稿通过「1/2/3 实景轻选台条」在社论长卷、瑞士双栏与仪表展台间毫秒变形，绝非换皮
  - 外观账本自动防撞脸 + 作用域品味记忆 + 零依赖原生 Chrome 事实红灯体检，稳守 200 分下限
:::

:::metrics
- label: 模型输出压缩 | value: ~1/8 | note: 剥离 79% 样板代码与坐标计算 | tone: accent
- label: 本地编译耗时 | value: <5ms | note: 纯 Node 标准库，零外部运行依赖 | tone: ok
- label: 一源多投格式 | value: 6 种 | note: 长页 / 幻灯片 / PPTX / PDF / PNG / MD | tone: neutral
- label: 离线可用性 | value: 100% | note: 图片 base64 内嵌，无 CDN 断网照玩 | tone: ok
:::

:::chart id="token_breakdown" kind="phases" title="为什么不能让 AI 直接手写 HTML？" caption="实测模型手写一页完整交互 HTML 平均耗费 4,893 Token，其中近 8 成与核心思想毫无关系"
- label: SVG 坐标路径 | value: 47 | unit: % | tone: danger | note: 最费 Token 且极易算错压边，交由确定性布线引擎生成
- label: HTML 结构样板 | value: 17 | unit: % | tone: warn | note: 重复容器标签与无障碍属性，编译器 1ms 补齐
- label: CSS 样式表 | value: 15 | unit: % | tone: muted | note: 写死在 4 套高品味 DTCG 令牌体系内，彻底杜绝 AI 味
- label: 真正有效内容 | value: 21 | unit: % | tone: ok | note: 唯一值得大模型专注思考的部分——极简语义源稿
:::

:::topology id="skyshow_pipeline" kind="pipeline" title="SkyShow 一源多投编译管线" caption="轻点任意阶段查看上下游链路，或按「回放」完整跟踪从偏好读取到双向回传的闭环"
nodes:
  - id: pref | label: 偏好与外观账本 | group: 唯一真源 | role: store | detail: 记住首选模式、分场景气质、品味原话与近 8 次防撞脸记录 | ref: src/core/config.mjs:1
  - id: agent | label: 任意 AI Agent | group: 语义创作层 | role: entry | detail: Antigravity / Claude Code / Codex / Cursor 仅输出极简源稿 | ref: skill/SKILL.md:1
  - id: gate | label: 校验与红灯门禁 | group: 编译引擎 | role: core | detail: 拦截拓扑悬空边、重名决策、非法公式与不安全脚本 | ref: src/core/validator.mjs:1
  - id: compiler | label: 异构骨架编译器 | group: 编译引擎 | role: core | detail: 同一语义树编出社论 / 双栏 / 展台三套结构 + 16:9 幻灯片 | ref: src/core/compiler.mjs:1
  - id: html | label: 单文件活画布 | group: 投影交付层 | role: entry | detail: 100% 离线可交互，内建批注回传与本地导出 PPTX / PDF / PNG | ref: src/runtime/client.js:1
edges:
  - from: pref | to: agent | verb: 注入习惯与防撞脸建议 | kind: sync
  - from: agent | to: gate | verb: 提交 1/8 Token 语义稿 | kind: sync
  - from: gate | to: compiler | verb: 通过结构与安全校验 | kind: sync
  - from: compiler | to: html | verb: 5ms 编出离线活画布 | kind: sync
  - from: html | to: agent | verb: 页面选方案与批注回传 | kind: async
steps:
  - title: 读偏好与账本 | active: pref,agent | edge: pref->agent | note: AI 动笔前先读取你的首选工作方式、品味原话与近期外观账本
  - title: 极简语义校验 | active: agent,gate | edge: agent->gate | note: 只写核心观点、曲线、拓扑与公式，编译前拦截全部结构错误
  - title: 异构投影编译 | active: compiler,html | edge: compiler->html | note: 一份源稿零额外 Token 投影出三套版式、演示模式与原生 PPTX
  - title: 双向回传闭环 | active: html,agent | edge: html->agent | note: 你在网页内拍板方案或批注，一键直连 Studio 喂回 AI 继续执行
:::

:::cases id="routing_matrix" title="四大高频场景：系统如何自动组合呈现方式？" caption="复杂路由完全封装在内部——你只管说想法，系统自动挑选最省 Token 且最直觉的组合"
- title: 深度思考与科普 | metric: 社论长卷 | tone: accent | symptom: 组合：核心结论 + 机制曲线 + 因果沙盒 + 边界案例对照。 | action: 一键切换 16:9 幻灯片或导出印刷级矢量 PDF
- title: 架构梳理与读代码 | metric: 瑞士双栏 | tone: ok | symptom: 组合：左锁结论指标目录 + 右屏直出 6 步故障回放与真实 file:line 证据。 | action: 支持本地一键扫描代码库并自动诊断循环依赖
- title: 产品 RFC 与方案拍板 | metric: 双向闭环 | tone: warn | symptom: 组合：可点高保真 UI 原型 + 3 档可展开决策树 + 可改 Schema。 | action: 底部浮条汇总拍板结果，一键直连回传 AI 动手写代码
- title: 路演汇报与对外分享 | metric: 零 Token 衍生 | tone: neutral | symptom: 无需重写任何文字，同一份源稿直接进入 16:9 演示模式。 | action: 10ms 导出 Keynote / PowerPoint 原生可编辑 .pptx
:::

:::compare title="横向解剖：为什么 SkyShow 不是五合一缝合怪？"
columns: 维度 | 单点工具 / 模型手写 HTML | SkyShow 一源多投引擎
- 生成效率与成本 | 每次消耗 4,800+ Token，出 PPTX/视频还要重头重写 | 1 份 ~800 Token 源稿，0 额外 Token 衍生 6 种交付物
- 审美与差异化 | 容易滑向荧光黑底、AI 彩虹卡片或全站长得一模一样 | 3 套真结构骨架瞬切 + 4 套视觉谱系 + 外观账本自动防撞脸
- 互动与双向协同 | 纯静态阅读，或锁死在单一编辑器插件内 | 拓扑回放 + 可点原型 + 3D 沙盒 + 跨 Agent 在线/离线双轨回传
:::

:::ask id="favorite_entry" title="日常用 SkyShow 时，你最想把哪种体验设为默认？"
- 智能路由 + 轻选台条：1:1 大图直开，按 1/2/3 随时换骨架 (推荐)
- 固定瑞士双栏：永远左锁结论目录、右侧直出主图
- 固定仪表展台：互动沙盒或架构图永远顶在首屏 C 位
:::
