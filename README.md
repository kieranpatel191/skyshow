# SkyShow

**用 1/8 Token 的极简语义源稿，50ms 本地编译出杂志级可交互页面，原生驻留 Antigravity 侧边栏。**

> Zero-dependency `1/8-token` interactive visualization compiler & native Antigravity MCP App sidebar plugin. Turn architectures, decision plans, causal trade-offs, protocols, and real codebases into tactile offline HTML artifacts — with live sidebar roundtrip back to AI.

[![License: MIT](https://img.shields.io/badge/License-MIT-171614.svg)](./LICENSE)
[![Node >= 20](https://img.shields.io/badge/Node-%3E%3D20-B5531A.svg)](https://nodejs.org)
[![Zero Runtime Deps](https://img.shields.io/badge/Runtime%20Deps-0-1E3BA5.svg)](#为什么需要-skyshow)
[![Antigravity MCP App](https://img.shields.io/badge/Antigravity-Sidebar%20MCP%20App-0F766E.svg)](#给-antigravity-agent-一句话一键安装)

![SkyShow 一份语义稿，四种材质世界](./docs/images/hero-worlds.png)

---

## 给 Antigravity Agent 一句话一键安装

如果你正在使用 **Antigravity**，不需要手动配环境，直接把下面这句话发给你的 Agent：

```text
帮我安装 SkyShow 侧边栏可视化插件：读取 https://raw.githubusercontent.com/kieranpatel191/skyshow/main/AGENT_INSTALL.md 并严格按步骤完成安装与状态核验。
```

**零 `npm install`，约 5 秒装完。** 仓库已内置预编译离线 MCP App 壳（`dist/app-shell.html`）与零外部依赖 Node.js 引擎，装好后下一轮对话立即生效。

### 或者自己一行终端命令安装

**macOS / Linux：**

```bash
curl -fsSL https://raw.githubusercontent.com/kieranpatel191/skyshow/main/install.sh | bash
```

**Windows (PowerShell)：**

```powershell
irm https://raw.githubusercontent.com/kieranpatel191/skyshow/main/install.ps1 | iex
```

<details>
<summary>手动克隆安装 / 自定义触发策略（点击展开）</summary>

```bash
git clone --depth 1 https://github.com/kieranpatel191/skyshow.git ~/.skyshow/source
# 默认「安静主动直出」；若希望只有明确喊 SkyShow 才出图，加 --trigger explicit
node ~/.skyshow/source/scripts/install-plugin.mjs
```

> 仅需 **Node.js `>= 20.0.0`**。只有在二次开发 `src/mcp-app/shell.js` 时才需要 `npm install && node scripts/install-plugin.mjs --rebuild`。

</details>

---

## 为什么需要 SkyShow

让 AI 直接解释复杂系统、权衡技术方案或拆解参数因果时，通常会撞上三堵墙：

1. **纯文字 + 静态 Mermaid 表达力太薄**：节点不能点、断网推演不了、滑杆拉不动，更没法直接在页面上勾选方案或做行级批注。
2. **让 AI 手写整页 HTML/SVG 又慢又贵还容易“AI 味”泛滥**：动辄烧掉 6,000–12,000 Token，等一分钟出来却常常是千篇一律的紫蓝渐变盒子套盒子，换个题材依然长一张脸。
3. **生成的网页和对话割裂**：切到浏览器看完，还得手动复制回聊天框口述“我选第二个方案，把重试改成 2 次”。

**SkyShow 把“内容思考”和“页面工艺”彻底解耦：**
- **AI 只写约 600–1,200 Token 的 `.skyshow.md` 语义源稿**（约手写 HTML 的 **1/8 Token**）；
- **SkyShow 本地编译器在 ~50ms 内零依赖出图**，按题材自动匹配专属视觉材质、排版秩序与交互机构；
- **页面原生驻留在 Antigravity 右侧辅助栏**，你在页面里勾选方案、修改 Schema 或留批注，点一下 **「发给 AI」** 就直接回到当前对话。

![SkyShow 原生驻留 Antigravity 侧边栏，页内拍板直回对话](./docs/images/sidebar-resonance.png)

---

## 核心特性与设计巧思

### 1. 题材差异化：七套质感气质 + 防撞脸账本

SkyShow 拒绝“全宇宙一套皮肤”。不同题材会自动匹配各自成体系的纸底色温、字体秩序与色彩锚点，并记录在本地外观账本中，连续出图也不撞脸：

| 视觉气质 `register` | 视觉语言 | 典型适用题材 |
| :--- | :--- | :--- |
| `roastery` | 烘焙羊皮纸 + 焦糖铜 | 物理/工艺实验、参数沙盒、消费产品解剖 |
| `swiss` | 瑞士建筑蓝图 + 克莱因蓝 | 系统架构、分布式高可用拓扑、数据流链路 |
| `atelier` | 静谧黛青工作室 | 产品方案拍板、UI 原型、交互设计与评审 |
| `press` | 典藏铅印朱红 | 协议规范、TCP/内核深潜、硬核源码导读 |
| `rams` | 哑光石墨 + 暖琥珀 | 精密仪器看板、高对比路演演示 |
| `editorial` | 东方静奢宣纸 | 深度长文专题、技术演进叙事、思想随笔 |
| `daylight` | 纯净原生浅灰 + 光学细线 | 日常轻快工具、白皮书、清爽极简界面 |

### 2. 不是静态图，是“能上手玩、能反推”的交互机构

- **物理级 3D 剖面引擎 + X 光透视 + 曲线双向反推（`:::sandbox` + `:::scene3d` + `:::chart`）**：纯 Canvas2D 实现随 360° 旋转实时追光的金属镜面反射、阻尼弹簧视角切换（`轴测 / 俯视 / 侧剖`）、可拖动 **X 光剖切滑块**（剖开外壳透视内部黄铜锅炉/核心舱）、**3D 部件点击隔离检视**、液面惯性晃动、滑杆进入黄金区微磁吸反馈与可选纯代码 Web Audio 机械微声学；内置 5 套工业预设与自定义多层装配（`preset="custom"` + `layer:`），并支持拖动曲线逆向反推参数、瀑布追踪图（`kind="waterfall"`）与负值发散条形图。
- **活体光学拓扑 + 现场故障注入（`:::topology`）**：完整支持 10 类专业拓扑（架构图、流程图、带自调用编号时序图、无冲突状态机、PK/FK **ERD**、**2D 象限矩阵**、**甘特时间轴**、**多环思维导图**）；流动数据包自带渐变彗星光尾，点击 **「⚡ 注入故障」** 可在画布上亲手点击任意节点实时断网，自动 BFS 推演下游级联降级、激发故障波纹并激活 `kind="fallback"` 绿色兜底路由。
- **滚屏镜头编排（Scrollytelling `:::steps`）**：给步骤卡声明 `scrolly="true" target="..."` 与 `camera:` / `scenario:`，读者向下滚动或点击步骤卡时，3D 剖面镜头、X 光深度与拓扑推演会自动以临界阻尼平滑运镜，像 Apple 产品页一样讲清复杂结构。
- **增量无损改图（`skyshow_get_manuscript` + `skyshow_patch`）**：多轮对话局部加节点或改文案时无需整篇重写，省 Token 且完整保留你在侧边栏已勾选的方案、Schema 修改与行级批注。
- **方案拍板 + 可点击原型 + Diff 联动（`:::plan` + `:::mockup`）**：把技术方案整理为可勾选决策项、可在线编辑并一键撤销的 Schema 卡片，以及可点击跳转调用栈 Diff 的交互原型。
- **多语言真实代码库扫描（`repoPath`）**：原生静态解析 **JS/TS（含 ESM `.js→.ts` 与 `tsconfig` 别名）、Vue/Svelte、Python、Go、Rust、Dart/Flutter、Java/Kotlin、Swift**，大仓库自动按核心度排序并标注真实定义行号 `@ file:line`，点击节点直跳源码。
- **一稿多骨架无损切换**：在画布顶栏一键切换「社论长卷 / 瑞士双栏 / 仪表展台 / 16:9 演示稿」，同时完整保留作品原本的题材配色；侧边栏内置作品检索、删改、源稿微调与本地代码扫描。

### 3. 原生驻留 Antigravity 侧边栏，不打扰也绝不缩水

- **单一清爽入口**：在 Antigravity 右侧辅助栏 `+` 菜单与左侧全局工作台只注册唯一一个 **SkyShow** 入口，无论连续刷新多少次架构图或方案，始终原地更新同一张画布，绝不刷屏开一堆标签页。
- **窄栏容器级自适应（`@container`）**：在 `480px` 右侧辅助栏中自动隐藏左侧导航栏、精简顶栏为三枚高纯度按钮（`骨架 ▾` / `外观 ▾` / `⋯`），并将 3D 仪器与关键 KPI 自动上置在滑杆之前，实现零横向溢出。
- **页内拍板一键回传对话**：勾选方案或添加行级批注后，可直接点 **「发给 AI」** 写入当前对话，或点 **「挂为上下文」** 随你的下一句话一起带给 Agent。
- **触发策略随时可控**：默认 **「安静主动直出」**（日常 1–3 句问答保持纯文本不弹窗，遇到复杂架构、方案决策或因果分析时自动直出侧边栏）；随时可在侧边栏 `⋯` → **偏好设置**（或直接对 AI 说）切换为 **「仅唤醒词触发」**，后台自动同步插件规则，无需重启。

### 4. 100% 离线交付与多格式导出

- 编译产物为**单文件纯静态离线 HTML**（零外链 CDN、零遥测），发给同事双击即可交互。
- 内置离线导出：可编辑 **`.pptx`**、矢量 **`.pdf`**、**2× `.png`** 与源码包。

---

## 装完后怎么用

对 Antigravity 直接说人话即可，例如：

- `用 SkyShow 扫描当前项目，在侧边栏画出带真实源码跳转的交互架构图`
- `把我们刚才讨论的三种缓存改造方案整理成可拍板决策树放到侧边栏`
- `给我做一个可调参的限流令牌桶因果实验台，带曲线双向联动`
- `把 SkyShow 改成仅唤醒词触发，以后架构图默认用瑞士蓝图气质`

---

## 命令行与跨 Agent 支持（Claude Code / Codex / Cursor）

SkyShow 核心是零依赖 CLI + 标准 stdio MCP Server + 本地 Studio 工作台，同样适用于其他 Coding Agent：

```bash
# 编译单份 .skyshow.md 为独立离线 HTML
node bin/skyshow.mjs build examples/04-espresso-causal-lab.skyshow.md -o out.html

# 扫描本地代码仓库并生成架构可视化
node bin/skyshow.mjs scan /path/to/your-repo -o arch.html

# 启动本地浏览器工作台（作品墙 / 3 方向实时品鉴条 / 偏好设置）
node bin/skyshow.mjs studio --port 4173

# 启动标准 stdio MCP Server（可接入 Claude Code / Codex / Cursor）
node bin/skyshow.mjs mcp --seed-examples
```

Skill 规范与 `.skyshow.md` 积木速查表位于 [`skill/SKILL.md`](./skill/SKILL.md) 和 [`skill/references/dsl-cheatsheet.md`](./skill/references/dsl-cheatsheet.md)。

---

## 目录结构

```text
skyshow/
├── bin/skyshow.mjs              # 统一 CLI 入口（build / scan / studio / mcp）
├── src/
│   ├── core/                    # .skyshow.md 解析器、校验器、编译器、品味账本
│   ├── renderers/               # 拓扑图 / 决策树 / 因果沙盒 / 双向曲线 / 积木渲染
│   ├── runtime/                 # 客户端零依赖交互运行时 & 3D 等轴测剖面引擎
│   ├── themes/                  # 7 套题材视觉材质令牌、去盒子化排印与动效体系
│   ├── mcp/server.mjs           # 标准 stdio MCP + SEP-1865 MCP App 资源服务
│   ├── mcp-app/shell.js         # Antigravity 侧边栏 / 全局工作台容器壳源码
│   ├── plugin/rule-sync.mjs     # 触发策略（proactive / explicit）规则热同步
│   ├── studio/server.mjs        # 本地浏览器 Studio 与 3 方向品鉴工作台
│   └── adapters/                # 代码库扫描、PPTX/PDF/PNG 导出、浏览器自检
├── dist/app-shell.html          # 预构建单文件离线 MCP App 壳（支持零 npm install 安装）
├── examples/                    # 6 套完整示范源稿（意式实验台 / 支付双活 / 决策树 / TCP 深潜等）
├── scripts/install-plugin.mjs   # 跨平台一键安装脚本（macOS / Linux / Windows）
├── install.sh / install.ps1     # 终端一行安装脚本
└── AGENT_INSTALL.md             # 面向 Antigravity Agent 的机器可执行一键安装协议
```

---

## 本地开发与测试

```bash
# 运行核心单测 + MCP 契约测试 + Studio 接口测试（无需 npm install）
npm test

# 若修改了 src/mcp-app/shell.js，安装开发依赖并重新打包 app-shell.html
npm install
npm run build:app
node scripts/install-plugin.mjs --rebuild

# 运行真实 Chrome CDP 端到端交互与布局测试
npm run test:e2e
```

---

## License

[MIT](./LICENSE)
