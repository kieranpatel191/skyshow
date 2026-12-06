---
title: SkyShow 2026 · 下一代 AI 交互表达引擎
subtitle: 同一份极简语义稿，一键以 16:9 精密演示幻灯片开讲，也能随时退回深度长页阅读与批注
mode: deck
register: rams
theme: dark
author: Sky · SOPC
tags: 16:9 演示稿, 一稿两用, 精密仪器
---

:::verdict
lead: **当 AI 已经能 10 秒写出万字方案时，人类的真正瓶颈不再是“生成文字”，而是“10 秒看懂并精准拍板”。**
highlight: 键盘 ← / → 翻页 · 右上角随时切换「长页 / 幻灯片」与 4 套审美谱系
takeaways:
  - 终结终端里看不清的 ASCII 框图和千行 Markdown 墙
  - 用确定性美学编译器守住 200 分品味下限，绝不看模型心情抽盲盒
:::

:::metrics
- label: 五大融合模态 | value: 5 in 1 | note: 讲解 · 拓扑 · 决策树 · 因果沙盒 · 演示稿 | tone: accent
- label: 核心运行依赖 | value: 0 | note: 纯 Node 标准库，50ms 编译离线单文件 | tone: ok
- label: 跨 Agent 支持 | value: 全覆盖 | note: Antigravity / Claude Code / Codex / Cursor | tone: neutral
- label: 偏好自学习 | value: 唯一真源 | note: 后台设定首选工作方式，全工具同步生效 | tone: ok
:::

:::steps title="三大颠覆性架构突破" caption="不是功能堆砌，而是用极简编译内核统御所有交互形态"
1. 语义与呈现彻底解耦 | 模型只写 1/8 Token 的极简语义源稿，编译器负责全部光学排印与自动布线 | 8x 提速
2. 静态展示升维为双向闭环 | 网页自带决策选项、可编辑 Schema 与划词批注，一键直连回传 AI 继续干活 | 双向闭环
3. 题材解耦的博物馆级审美 | 东方静奢 × 瑞士网格 × Dieter Rams 仪器 × 原生极简，机械门禁杜绝 AI 味 | 200 分品味
:::

:::topology id="deck_arch" kind="layered" title="四端一体 · 唯一真源架构" caption="CLI、MCP、跨平台 Skill 与本地 Studio 工作台操作同一份内核与偏好配置"
nodes:
  - id: cli | label: 统一 CLI | group: 入口层 | role: entry | detail: skyshow compile / studio / scan / audit / export
  - id: mcp | label: 零依赖 MCP | group: 入口层 | role: entry | detail: 7 个标准工具供所有 AI Agent 直接调用
  - id: studio | label: Studio 工作台 | group: 入口层 | role: entry | detail: 作品库预览、首选工作方式设置、AI 回传收件箱
  - id: engine | label: SkyShow 编译核 | group: 唯一核心 | role: core | detail: 解析 + 偏好路由 + 反Slop校验 + 单文件编译器
  - id: cfg | label: ~/.skyshow 偏好库 | group: 持久化层 | role: store | detail: 原子写入、零丢数据迁移、习惯权重记忆
edges:
  - from: cli | to: engine | verb: 调用编译与扫描 | kind: sync
  - from: mcp | to: engine | verb: Agent 协议调用 | kind: sync
  - from: studio | to: engine | verb: 实时预览与回传 | kind: sync
  - from: engine | to: cfg | verb: 读写首选工作方式 | kind: sync
steps:
  - title: 任意入口触发 | active: cli,mcp,studio | note: 无论你在终端、对话还是工作台操作，全部进入同一内核
  - title: 偏好驱动编译 | active: engine,cfg | edge: engine->cfg | note: 每次编译自动遵循你的首选工作方式与审美谱系
:::

:::ask id="deck_followup" title="演示结束后，最想立刻推进哪个扩展方向？"
- 一键把 SkyShow 接入本机 Antigravity / Claude Code / Codex 的 Skill 与 MCP (推荐)
- 用 SkyShow 扫描我的某个现有仓库，直接生成互动架构诊断报告
- 为 SkyShow 增加团队自定义品牌视觉主题包导出
:::
