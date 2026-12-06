---
title: 为什么好想法不该继续锁在千行聊天记录里？
subtitle: 让 AI 直接手写 HTML 又慢又容易写出塑料模板；只让模型专注写清逻辑、把排印、图形和互动交给确定性引擎，一页就能同时能看、能玩、能演示、能导出
mode: explainer
register: editorial
theme: light
author: SkyShow Studio
tags: 东方静奢, 设计原理, 确定性引擎
---

:::verdict
lead: **好品味不能靠每次求 AI“帮我排得高级一点”去抽盲盒，而应该写进确定性的排印、图形与交互内核里。** AI 只输出 1/8 长度的极简语义稿，本地 5 毫秒就能编出带 3D、拓扑、联动曲线、可点原型与原生 PPTX 的离线单文件。
highlight: 同一份极简语义稿 · 5ms 本地编译 · 断网也能顺滑玩
takeaways:
  - 题材决定气质：咖啡实验用暖烘焙羊皮纸，支付容灾用冷峻蓝图，产品拍板用静谧黛青，绝不千篇一律
  - 板块之间互相呼应：滑块能带动曲线游标，症状卡能反过来拨动 3D 机器，原型点击能直跳背后 Diff 代码
  - 你在页面里选好方案、在代码某一行留批注，一键就能原样送回 AI 继续干活，不用来回复制粘贴
:::

:::metrics
- label: 模型输出压缩 | value: ~1/8 | note: 省掉 79% 坐标计算与样板标签 | tone: accent
- label: 本地编译耗时 | value: <5ms | note: 纯 Node 标准库，零外部依赖 | tone: ok
- label: 同源交付格式 | value: 6 种 | note: 长页 / 幻灯片 / PPTX / PDF / PNG / MD | tone: neutral
- label: 离线可用性 | value: 100% | note: 图片自动内嵌，断网发给谁都能打开 | tone: ok
:::

:::chart id="token_breakdown" kind="phases" span=7 panel="Token 成本拆解" meta="实测均值 4,893 tok" title="为什么不该让大模型直接手写 HTML？" caption="让 AI 裸写一页带图和交互的 HTML 平均花掉 4,893 Token，其中近八成都在算坐标和背 CSS"
- label: SVG 坐标路径 | value: 47 | unit: % | tone: danger | note: 最费 Token 又最容易算歪压字，完全该由本地引擎算
- label: HTML 骨架标签 | value: 17 | unit: % | tone: warn | note: 重复的容器与无障碍属性，本地 1 毫秒补全
- label: CSS 样式表 | value: 15 | unit: % | tone: muted | note: 沉淀成 7 套题材谱系，彻底告别塑料渐变与彩虹按钮
- label: 真正的思考内容 | value: 21 | unit: % | tone: ok | note: 唯一值得大模型全神贯注的部分——想法、机制、证据与权衡
:::

:::kv id="engine_specs" span=5 panel="内核参数" meta="零依赖标准库" title="把复杂全留在系统内部"
- 运行时依赖 | 0 个 npm 包 | 纯 Node.js 22 ESM，拉下来就能跑 | tone: ok
- 单页编译延迟 | 2–5 ms | 改完即看，不用干等模型重写网页 | tone: accent
- 题材视觉谱系 | 7 套差异化 | 随内容气质生长，另有外观账本防撞脸 | tone: ok
- 动效与帧率 | 60 fps · CLS 0 | 统一阻尼手感，尊重减少动态效果 | tone: neutral
- 原生 PPTX 导出 | OOXML ZIP | 0 额外 Token，Keynote/PPT 直接可改字 | tone: accent
- 离线单文件 | 100% 自包含 | 本地图片自动内嵌，微信发出去照常交互 | tone: neutral
:::

:::topology id="skyshow_pipeline" kind="pipeline" span=12 panel="工作流全景" meta="支持情景推演 / 缩放 / 路径探针" title="从一句话想法，到一页能玩的活文档" caption="点一下上方「试试如果」，看看模型写坏连线或你在网页留完批注后会发生什么"
nodes:
  - id: pref | label: 习惯与外观账本 | group: 偏好记忆 | role: store | detail: 记住你偏爱的工作方式、品味原话和近 8 次外观记录 | ref: src/core/config.mjs:1 | badge: ~/.skyshow
  - id: agent | label: 任意 AI 搭档 | group: 语义创作 | role: entry | detail: Antigravity / Claude Code / Codex / Cursor 只写极简语义稿 | ref: skill/SKILL.md:1 | badge: 1/8 Token
  - id: gate | label: 编前安全与结构校验 | group: 本地内核 | role: fsm | detail: 编译前自动拦住断头连线、重名决策、非法公式与不安全脚本 | ref: src/core/validator.mjs:1 | badge: Pre-Flight
  - id: compiler | label: 异构排印编译器 | group: 本地内核 | role: core | detail: 一份语义树同时编出长页、双栏、展台、16:9 演示稿与原生 PPTX | ref: src/core/compiler.mjs:1 | badge: <5ms
  - id: html | label: 离线可交互活页 | group: 交付体验 | role: entry | detail: 3D 实景、联动曲线、可点原型与行级批注，一键送回 AI | ref: src/runtime/client.js:1 | badge: 6 种格式
edges:
  - from: pref | to: agent | verb: 带入习惯与防撞脸提醒 | kind: sync
  - from: agent | to: gate | verb: 交出极简语义稿 | kind: sync
  - from: gate | to: compiler | verb: 通过结构与安全检查 | kind: sync
  - from: compiler | to: html | verb: 5ms 编出离线活页 | kind: sync
  - from: html | to: agent | verb: 选完方案与批注回传 | kind: async
scenarios:
  - title: 完整走一遍 | active: pref,agent,gate,compiler,html | edges: pref->agent,agent->gate,gate->compiler,compiler->html | tone: ok | note: AI 先读你的习惯，只花 1/8 Token 写核心逻辑，本地 5 毫秒编出整洁、离线、能直接上手玩的页面。
  - title: ⚡ 假如模型写歪了连线？ | fault: gate | active: agent,gate | edges: agent->gate | tone: warn | note: 校验器在编译前就会精确指明哪条边引用了不存在的节点或哪个公式缺变量，绝不把残破的图丢到你面前。
  - title: 我拍完板怎么回 AI？ | active: html,agent | edges: html->agent | tone: accent | note: 你在网页里勾好决策、在某行代码留批注，点「回传给 AI」——连着本地 Studio 就自动直送对话，离线发给同事时会自动整理成清晰回执。
steps:
  - title: 读习惯与账本 | active: pref,agent | edge: pref->agent | note: 动笔前先参考你顺手的工作方式和近期用过的视觉气质
  - title: 编前自动校验 | active: agent,gate | edge: agent->gate | note: 只写核心逻辑、曲线和公式，编译前拦住所有结构疏漏
  - title: 5ms 编译投影 | active: compiler,html | edge: compiler->html | note: 一份源稿零额外 Token 直接长出长页、幻灯片和可编辑 PPTX
  - title: 网页拍板回传 | active: html,agent | edge: html->agent | note: 看懂顺手就拍板，意见原样送回 AI 继续落地
dimensions:
  - label: 1/8 Token 极简输入 | key: false
  - label: 5ms 本地编排与校验 | key: true
  - label: 零额外成本衍生 6 种交付 | key: false
:::

:::tree id="repo_tree" span=5 panel="代码骨架" meta="清晰克制的模块分层" title="整个引擎藏在哪些文件里？"
bin/ | 统一入口
  skyshow.mjs | 命令行工具（compile / studio / scan / export） | badge: CLI
src/core/ | 编译与偏好真源
  parser.mjs | 解析 16 类语义块与跨区块联动关系
  validator.mjs | 编前结构校验与安全隔离
  compiler.mjs | 社论 / 双栏 / 展台三骨架投影
src/renderers/ | 视觉与交互构件
  topology.mjs | 语义图形 + 编号时序 + 情景推演
  plan-tree.mjs | 调用链跳转 + 行级高亮 Diff
  charts.mjs | 联动游标曲线 + 写信原型 + 反查症状卡
src/runtime/ | 零 CDN 交互运行时
  iso3d.js | 三色调墨线 3D 实体仪（咖啡机 / 双活机架） | badge: 60fps
  client.js | 跨区块联动、粒子流、路径探针与回传
src/adapters/ | 多模态导出与真浏览器校验
  pptx-writer.mjs | 纯 Node 生成原生可编辑 .pptx | badge: 0-dep
  browser-audit.mjs | 驱动本机 Chrome 实测排版与帧率
:::

:::cases id="routing_matrix" span=7 panel="适用场景" meta="不让用户纠结怎么选" title="不同想法，自然长出不同的呈现手感" caption="你只管聊想表达的事，系统会自动搭出最贴题材的气质和互动方式"
- title: 物理手艺与生活实验 | metric: 烘焙工坊 | tone: warn | symptom: 3D 实体器物 + 随滑块滑动的曲线游标 + 一键复现/救回的症状卡。 | action: 像在工作台亲手把东西调坏再调好，看一遍就忘不掉
- title: 分布式架构与读代码 | metric: 瑞士蓝图 | tone: accent | symptom: 左栏锁定判断与目录 + 右屏“拔网线”情景注入 + 圆柱 DB / WAL 槽位图。 | action: 也能一键扫描你手头的代码仓库，自动画出真实依赖图
- title: 产品方案与技术评审 | metric: 产品工作室 | tone: ok | symptom: 真实可点写信原型 + 标注钉直跳高亮 Diff 代码 + 可直接修改的 SQL。 | action: 选完几个关键取舍，一键送回 AI 直接进入写代码阶段
- title: 协议手册与汇报路演 | metric: 精装 / 仪器 | tone: neutral | symptom: 12 栏高密对照 + 丢包情景推演；同一份稿子按一下立刻切 16:9 幻灯片。 | action: 10 毫秒导出 Keynote / PowerPoint 原生可编辑 `.pptx`
:::

:::compare span=12 panel="取舍对照" meta="为什么不是简单拼装" title="和常见的单点做法比，真正拉开差距的地方"
columns: 体验切面 | 常见单点工具 / 让 AI 裸写 HTML | SkyShow
- 视觉质感与差异化 | 容易长成千篇一律的暗黑荧光或灰框周报 | 7 套题材专属谱系 + 温润去框分层 + 外观账本自动防撞脸
- 互动之间的呼应 | 图归图、表归表、字归字，各自孤立 | 滑块联动曲线游标、症状卡反控 3D 机器、情景一键拔网线、原型直跳 Diff
- 效率与多端交付 | 动辄 5,000 Token 吐半天，改个 PPT 还得重来 | ~800 Token 语义稿，本地 5ms 编译，零额外 Token 出齐 6 种格式
- 与 AI 的协作感 | 看完还得自己手打一大段修改意见贴回对话 | 页面内勾选方案、悬停代码某行留批注，一键精准送回 AI
:::

:::ask id="favorite_entry" title="平时用 SkyShow 时，你更希望默认怎么打开每一份作品？"
- 跟着题材自动配气质，随时在顶栏按 1/2/3 换版式（推荐）
- 默认左栏锁结论、右屏直出主图的瑞士双栏
- 默认把最核心的互动舞台顶在首屏正中央
:::
