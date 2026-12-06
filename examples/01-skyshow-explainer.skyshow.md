---
title: SkyShow：把复杂想法压进一页能玩的活文档
subtitle: 为什么让 AI 手写 HTML 是死胡同？如何用 1/8 Token 的语义源稿，50ms 编译出博物馆级交互作品
mode: explainer
register: editorial
theme: light
author: SkyShow Studio
tags: 架构理念, 一页讲解, 东方静奢
---

:::verdict
lead: **好品味不能靠反复求 AI “画高级一点”，必须编译进确定性设计内核。** SkyShow 把语义创作留给大模型，把排版、布线、物理推演与双向回传交给零依赖本地编译器。
highlight: 1/8 Token 语义稿 · 50ms 本地编译 · 100% 离线单文件 · 跨 Agent 双向闭环
takeaways:
  - 同一份极简源稿，无需重写即可在「长页阅读」与「16:9 演示幻灯片」之间一键切换
  - 融合结论讲解、拓扑回放、可批注决策树、2D/3D 因果沙盒五大模态，支持后台自选默认工作方式
  - 内置编译期校验门禁与原生 Chrome 无头实拍自检，彻底杜绝断线、重叠与 AI 味彩虹卡片
:::

:::metrics
- label: 模型输出压缩 | value: ~1/8 | note: 省去 79% 样板 CSS 与 SVG 坐标 | tone: accent
- label: 本地编译耗时 | value: <30ms | note: 零第三方运行依赖，纯 Node 标准库 | tone: ok
- label: 视觉谱系体系 | value: 4 × 2 | note: 静奢 / 瑞士 / 仪器 / 原生，全明暗适配 | tone: neutral
- label: 离线可用性 | value: 100% | note: 无 CDN、无云端绑定，微信转发即点即玩 | tone: ok
:::

:::topology id="skyshow_pipeline" kind="pipeline" title="SkyShow 单真源编译管线" caption="点击任意阶段查看数据流向，或按下「回放」逐步跟踪一次完整生成与回传"
nodes:
  - id: pref | label: 用户偏好中心 | group: 唯一真源 | role: store | detail: ~/.skyshow/config.json 持久化首选工作方式与审美谱系 | ref: src/core/config.mjs:1
  - id: agent | label: 任意 AI Agent | group: 语义创作层 | role: entry | detail: Antigravity / Claude Code / Codex / Cursor 仅输出极简源稿 | ref: skill/SKILL.md:1
  - id: gate | label: 校验与反Slop门禁 | group: 编译引擎 | role: core | detail: 校验拓扑悬空边、重名决策 ID、公式合法性与安全边界 | ref: src/core/validator.mjs:1
  - id: compiler | label: 确定性美学编译器 | group: 编译引擎 | role: core | detail: 注入 DTCG 视觉令牌、自动布线 SVG 与零依赖互动运行时 | ref: src/core/compiler.mjs:1
  - id: html | label: 单文件活画布 | group: 双向交互层 | role: entry | detail: 离线可交互 HTML，支持钻取、回放、调参、幻灯片与批注回传 | ref: src/runtime/client.js:1
edges:
  - from: pref | to: agent | verb: 注入默认工作方式 | kind: sync
  - from: agent | to: gate | verb: 提交极简语义稿 | kind: sync
  - from: gate | to: compiler | verb: 通过结构与安全校验 | kind: sync
  - from: compiler | to: html | verb: 50ms 编译离线单文件 | kind: sync
  - from: html | to: agent | verb: 决策勾选与批注回传 | kind: async
steps:
  - title: 读取偏好 | active: pref,agent | edge: pref->agent | note: AI 动笔前先读取你在工作台设定的首选模式与默认视觉谱系
  - title: 语义微稿校验 | active: agent,gate | edge: agent->gate | note: AI 只写约 600 Token 的语义源稿，编译前先过拓扑与公式门禁
  - title: 编译活画布 | active: compiler,html | edge: compiler->html | note: 毫秒级内联主题令牌、SVG 与 60fps 交互引擎，输出单文件 HTML
  - title: 双向回传闭环 | active: html,agent | edge: html->agent | note: 你在网页内拍板方案或批注，一键直连 Studio/MCP 喂回 AI 继续执行
:::

:::compare title="横向解剖：为什么 SkyShow 不只是五合一拼装？" caption="吸收五大开源标杆的精华，同时从架构层面根治它们各自的短板"
columns: 维度 | 传统手写 HTML / 单点工具 | SkyShow 统一架构
- 生成速度与成本 | 每次耗费 4,800+ Token，耗时 30 秒以上且布局飘忽 | 1/8 Token 语义稿 + 50ms 本地确定性编译
- 视觉品味与克制感 | 常见深黑极客荧光色或 AI 彩虹卡片墙 | 东方静奢 × 瑞士网格双旗舰，95-4-1 克制去框，四谱系解耦
- 双向人机协同 | 多数为单向静态展示，或锁死在单一 CLI 工具内 | 跨 Agent 通用：在线直连 Studio/MCP 回传，离线自动降级复制
- 互动深度与便携性 | 要么纯静态文字，要么强依赖重型 3D/Python 环境 | 拓扑回放 + 方案树 + 安全公式沙盒 + 零外链 3D 剖面，单文件离线全跑通
:::

:::ask id="favorite_entry" title="你日常最希望 SkyShow 默认优先呈现哪种形态？"
- 智能匹配：按内容自动择优，同时学习我最常用的习惯 (推荐)
- 一页结论讲解优先：复杂问题默认给我最精炼的图文长页
- 决策方案树优先：每次动工前先出可勾选、可批注的方案树
- 因果互动沙盒优先：能用滑块和动态模型讲清的绝不只写文字
:::
