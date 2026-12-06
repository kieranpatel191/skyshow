# SkyShow — Product Requirements Document (PRD)

> **Status**: Active Contract (v0.1)  
> **Positioning**: AI 时代的活文档与交互表达引擎 —— 将想法、架构、流程、方案决策与因果模型，通过约 1/8 Token 的极简语义源稿，在 50ms 内编译为博物馆级审美、100% 离线便携、支持双向批注回传的单文件交互 HTML。

---

## 1. 五大融合模态（共享唯一语义真源）

1. **一页结论讲解（Explainer）**
   - 首屏即答案（Verdict Hero + 核心指标/核心图示），图文比例受控，告别终端文字墙。
2. **架构/流程拓扑与单步回放（Topology & Replay）**
   - 支持 10 种结构视图（`architecture` / `flow` / `sequence` / `state-machine` / `pipeline` / `erd` / `layered` / `matrix` / `timeline` / `mindmap`）。
   - 每条箭头强制带动作语义（verb），支持节点点击高亮上下游可达路径、单步故障/流程回放、以及可选的真实代码库证据扫描（附 `file:line` 锚点与架构诊断）。
3. **倒金字塔决策方案树与双向回传（Plan Tree & Respond Loop）**
   - 按 `Why › What › How › Where` 分层折叠；首层按用户可判断的行为拆分。
   - 决策点（`:::ask`）直接落在所影响的观点下方；支持单选/多选/文本批注/Schema 在线编辑，底部浮条实时显示“待拍板数”，点 **回传给 AI（Respond）** 时走双轨协议：本地 Studio 在线时直接回传给等待中的 Agent，离线打开时自动降级为一键复制结构化回执与下载 `.skyshow-reply.json`。
4. **因果互动实验沙盒（Causal Sandbox · 2D + 3D 剖面）**
   - 继承 SIMULAB“先分章讲懂（错法 → 正解 → 过头），再让你亲手玩坏它”的方法论。
   - 同一套受控安全数学公式驱动所有实时读数、仪表与状态结论，零 `eval` 风险；空间/机械题材支持零 CDN 纯本地 3D 正交剖面画布（拖拽旋转 + 爆炸视图 + 同步能量/流体粒子）。
5. **一键演示幻灯片与多格式导出（Deck & Export）**
   - 同一份作品内置「阅读长页 ↔ 16:9 演示幻灯片（键盘/触控翻页 + 演讲进度）」无损切换。
   - 内置单文件 HTML、结构化 Markdown 摘要、原生 Chrome CDP 高清 PNG 导出与幻灯片帧序列导出。

---

## 2. 用户偏好优先的工作方式引擎（Preference-First Engine）

- 唯一配置真源：`~/.skyshow/config.json`（原子写入 + 零数据丢失迁移）。
- 用户可在 **SkyShow Studio 后台设置**（或 CLI `skyshow config` / MCP `skyshow_set_preferences`）自由定制：
  - **首选工作方式（Preferred Mode）**：`smart`（智能匹配并向常用模式加权）/ `explainer` / `topology` / `plan` / `sandbox` / `deck`
  - **启用能力集合**：五大模态均可独立启用/关闭与排序，并可将任一模态钉选为“默认优先”
  - **默认审美谱系**：`auto`（题材自动匹配）/ `editorial`（东方静奢编辑）/ `swiss`（瑞士建筑网格）/ `rams`（Dieter Rams 精密仪器）/ `daylight`（Apple 纯净原生）
  - **默认明暗主题**：`light`（默认宣纸/纸白）/ `dark`（哑光石墨仪器）/ `system`
  - **回传偏好**：`bridge_first`（本地直连回传优先，离线自动降级复制）/ `copy_only`
  - **自动学习权重**：记录各模式使用频次，在 `smart` 模式下自动向用户偏好的工作方式倾斜。
- 所有外部 Agent（Antigravity / Claude Code / Codex / Cursor）在动笔前读取同一份配置，确保行为始终贴合用户习惯。

---

## 3. 审美与工艺铁律（编译期硬门禁）

- **双旗舰默认**：浅色为东方静奢宣纸/温润纸白（`#F7F5F0`）× 瑞士精密网格排印；深色为 Dieter Rams 哑光石墨仪器（`#0E1013`）。
- **95-4-1 克制用色**：95% 沉静中性面，≤4% 单一高置信强调色（克莱因蓝 `#002FA7` / 朱砂 `#B83B28` / 仪器琥珀 `#C87A19`），≤1% 语义状态微点。
- **De-boxing 去框线化**：拒绝卡片套卡片、拒绝全屏 1px 框线墙、拒绝荧光霓虹与紫粉 AI 渐变、拒绝工程黑话暴露在主界面。
- **双语光学排版**：CJK 衬线（`Songti SC / Noto Serif SC`）与拉丁几何/衬线精准配对，数字强制 `tabular-nums`，正文对比度满足高可读标准。
- **零记忆力 ≤3 步与 5 态完备**：首屏即答案，工具条克制，完整覆盖空态/加载/成功/错误/窄屏与超长文案边界。
