---
title: SkyShow · 让复杂想法一页看懂、顺手就能玩
subtitle: 同一份极简语义稿，按一下切到 16:9 演示模式开讲，随时也能退回长页细看、批注或直接导出可编辑 PPTX
mode: deck
register: rams
theme: dark
author: Sky · SOPC
tags: 16:9 演示稿, 一稿两用, 精密仪器
---

:::verdict
lead: **当 AI 十秒就能吐出上万字方案时，真正稀缺的不再是“写出来”，而是“让人十秒看透并放心拍板”。**
highlight: 键盘 ← / → 翻页 · 右上角随时切换「长页 / 幻灯片」与 6 套视觉气质
takeaways:
  - 告别终端里挤成一团的 ASCII 框图和永远滑不到底的聊天长文
  - 把排印秩序、器物材质和跨区块互动联动写进本地内核，不再靠大模型手感抽盲盒
:::

:::metrics
- label: 五类表达合一 | value: 5 in 1 | note: 讲解 · 拓扑 · 决策树 · 3D 沙盒 · 幻灯片 | tone: accent
- label: 运行时依赖 | value: 0 | note: 纯 Node 标准库，5ms 编出离线单文件 | tone: ok
- label: 跨工具通用 | value: 全支持 | note: Antigravity / Claude Code / Codex / Cursor | tone: neutral
- label: 习惯记忆 | value: 唯一真源 | note: 设一次常用习惯，所有入口同步生效 | tone: ok
:::

:::steps title="真正解决的三件事" caption="把繁琐留给本地编译器，把专注和手感留给人"
1. 把 79% 的样板 Token 省下来 | 模型只写核心观点、公式和关系，坐标布线、语法高亮和样式全由本地 5 毫秒算完 | 提速 8 倍
2. 让页面里的每个模块互相呼应 | 滑块能带动曲线游标、症状卡反过来拨动 3D 机器、架构图一键拔网线、原型直跳改动代码 | 真正共振
3. 看懂了就在页面里顺手拍板 | 勾选项、改 SQL、悬停代码行写批注，一键原样发回 AI 继续写代码，不用来回复制 | 双向直连
:::

:::topology id="deck_arch" kind="layered" title="四个入口，共用同一个内核" caption="命令行、MCP、Skill 和本地 Studio 工作台操作同一份编译内核与偏好文件"
nodes:
  - id: cli | label: 统一 CLI | group: 入口层 | role: entry | detail: skyshow compile / studio / scan / audit / export
  - id: mcp | label: 零依赖 MCP | group: 入口层 | role: entry | detail: 7 个标准工具供所有 AI 搭档直接调用
  - id: studio | label: Studio 工作台 | group: 入口层 | role: entry | detail: 作品预览、一键换骨架、偏好记忆与回传收件箱
  - id: engine | label: SkyShow 编译核 | group: 唯一核心 | role: core | detail: 解析 + 题材谱系路由 + 编前校验 + 单文件编译器
  - id: cfg | label: ~/.skyshow 偏好库 | group: 持久化层 | role: store | detail: 原子写入、零丢数据迁移、外观账本防撞脸
edges:
  - from: cli | to: engine | verb: 调用编译与扫描 | kind: sync
  - from: mcp | to: engine | verb: AI 协议调用 | kind: sync
  - from: studio | to: engine | verb: 实时预览与回传 | kind: sync
  - from: engine | to: cfg | verb: 读写习惯与账本 | kind: sync
steps:
  - title: 任意入口触发 | active: cli,mcp,studio | note: 不管你在终端、对话还是工作台操作，全部进入同一套内核
  - title: 遵循个人偏好 | active: engine,cfg | edge: engine->cfg | note: 每次编译自动对齐你顺手的工作方式与题材气质
:::

:::ask id="deck_followup" title="看完这页，最想先拿 SkyShow 来试哪件事？"
- 把 SkyShow 接入我本机的 Antigravity / Claude Code / Codex（推荐）
- 直接扫描我手头的一个真实项目仓库，生成架构诊断页
- 拿我最近正在写的一份方案或科普，现做一页检验效果
:::
