# SkyShow

**把任何想法、架构、流程、决策或代码库，用约 1/8 Token 的极简语义源稿，50ms 编译为高品味、100% 离线可交互的单文件 HTML。**

融合并超越 `Archify`、`html-plan`、`visual-explainer`、`answer-me-with-html` 与 `SIMULAB` 的核心优势：
- **1/8 Token 语义编译**：大模型只写极简 `.skyshow.md` 源稿，零外部依赖本地编译器 50ms 出单文件离线 HTML。
- **五大统一模态（一稿多用）**：
  1. 一页结论讲解（Verdict + Metrics + Compare + Steps）
  2. 10 类交互拓扑图与单步回放（含真实代码库静态扫描与架构诊断）
  3. 倒金字塔决策方案树与跨 Agent 双向回传（勾选、改 Schema、批注 → 一键回传 AI）
  4. 因果互动实验沙盒（先分章讲懂，再亲手调参，内置零 CDN 60fps 3D 正交剖面画布）
  5. 一键切换 16:9 演示幻灯片与高清 PNG / 帧序列导出
- **用户偏好优先引擎**：在 SkyShow Studio 后台自由设置首选工作方式、启用能力开关与默认审美谱系（`~/.skyshow/config.json`），所有 Agent（Antigravity / Claude Code / Codex / Cursor）自动遵循你的习惯。
- **博物馆级审美内核**：东方静奢编辑 × 瑞士建筑网格双旗舰浅色默认，Dieter Rams 精密仪器深色适配，95-4-1 克制配色与去框线排印，零 AI-Slop。

## 快速开始（Node >= 20，零依赖安装）

```bash
# 1. 编译 5 份内置旗舰交互示例
npm run build:examples

# 2. 启动本地 SkyShow Studio 工作台（作品画廊 + 工作方式偏好设置 + AI 回传收件箱）
npm run studio

# 3. 编译任意语义源稿
node bin/skyshow.mjs compile examples/04-espresso-causal-lab.skyshow.md --out /tmp/espresso.html

# 4. 扫描任意代码库并自动生成带 file:line 证据的交互架构诊断页
node bin/skyshow.mjs scan . --out dist/skyshow-self-arch.html

# 5. 运行全量单元测试、MCP/Studio 集成测试与原生 Chrome L3 浏览器实测
npm run test:all
```

## 接入跨平台 Agent（MCP & Skill）

- **MCP Server**：将 `node <path>/skyshow/bin/skyshow.mjs mcp` 配置为 stdio MCP 服务，即刻解锁 `skyshow_get_preferences` / `skyshow_compile` / `skyshow_scan_repo` / `skyshow_read_feedback` 等 7 个工具。
- **一键安装 Skill**：运行 `node bin/skyshow.mjs install-skill --target all`（支持 `antigravity | claude | codex | cursor | all`）。
