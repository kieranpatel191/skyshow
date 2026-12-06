# SkyShow v0.4 vs 六大上游标杆 · 源码级多维对标与 v1.0 升维方案

> 实证采样对象：`tt-a1i/archify`、`anthropics/claude-plugins-community (html-plan)`、`nicobailon/visual-explainer`、`QingYunA/answer-me-with-html`、`ecapri-dev/simulab-skill`、`alchaincyf/huashu-design`（全部已直读源码与成品样例）。

## 一、8 维残酷对标矩阵（不护短）

| 评估维度 | 上游最强标杆做法（源码实证） | SkyShow v0.4 现状短板 | SkyShow v1.0 升维超越目标 |
| :--- | :--- | :--- | :--- |
| **1. 单屏信息密度与空间编排** | `answer-me-with-html` (`tcp.md` 1.1KB)：3 栏 Bento 网格 + `{span=2}` 图文并排 + `A/B/C/D/E/F` 编号面板 + KV 字典 + 警示条，一屏装 3 倍信息量 | 单栏博客式上下堆叠，留白过大、文字薄，滚 3 屏才看到 4 块内容 | 新增 **12 栏编辑部 Bento 网格**（`span=4/6/8/12` + 编号面板）+ `:::kv` + `:::callout` + `:::tree`，单屏密度 ×3 且零杂乱 |
| **2. 3D 物理实验室真实感** | `SIMULAB` (`engine.js` + `cafe.js`)：纯 Canvas 3-Tone 墨线光照 + 圆柱/铸影 + 真实意式咖啡机（0–15 Bar 指针压力表 + 手柄 + 0.1g 电子秤 LCD + 液面油脂分层 + 「萃一杯」按钮 + 3 杯战绩） | 仅用 3 个长方体方块 + 6 个下落圆点应付，一眼像玩具占位 | 自研纯 Canvas **3-Tone 墨线工业实体引擎** (`iso3d.js`)：真实压力表指针、手柄、电子秤读数、动态萃取液面与虎斑油脂、一键「萃一杯」与 3 杯对比战绩 + 双活服务器剖面预设 |
| **3. 拓扑图与时序图专业度** | `visual-explainer` + `Archify`：数据库用圆柱体、队列用格槽、边界用虚线域；45° 建筑尺寸标注线；沿真实 `<path>` 流动的流量粒子；缩放/平移/A→B 路径探针；编号时序消息 + 内联状态框 | 所有节点都是同款扁矩形；无尺寸线；无路径粒子；无缩放平移；无 A→B 路径探针；时序图缺编号与状态盒 | 全面升级语义几何（圆柱 DB / 格槽队列 / 切角控制节点 / 药丸入口）+ 45° 尺寸标注线 + 真实 `<path>` 粒子流 + 缩放/拖拽平移 + A→B 路径探针 + 编号时序图 |
| **4. 方案树与代码证据深度** | `html-plan` (`scheduled-send.html`)：真实 `<doc-calls>` 交互调用栈（带 `+ / ~` Diff 标识，点行直跳对应代码）、语法高亮 + Diff 槽代码块、真实微缩 UI + `<doc-pin>` 图钉标注 | 仅 3 行静态列表原型、无调用栈直跳代码、无语法高亮与 Diff 槽、无图钉标注 | 新增 `exhibit: calls` 交互调用栈（点击 `@ file:line` 自动展开并定位代码）、零依赖语法高亮 + `+/-/~` Diff 槽 + 行级批注、真实应用窗口/终端原型 + 编号图钉标注 |
| **5. 视觉流派差异化** | `huashu-design` (`INDEX.md`)：Pentagram 巨型数字锚点与红黑瑞士网格 / Build 极简暖金 / Takram 自然柔科技与艺术图表 | 虽已有 3 套结构骨架，但内容厚度不足导致差异化震撼力打折 | 3 套异构骨架（高密 12 栏 Bento 社论 / 巨字锚点瑞士双栏 / 实机主角前置仪表展台）配丰满内容，真正一眼像三家顶级工作室出品 |
| **6. 效率、Token 成本与离线便携** | `answer-me-with-html` 1/8 Token 50ms 编译；`SIMULAB` 依赖重型构建；`Archify` 2,300+ 文件 | 核心极速（1–8ms）零依赖已领先，但信息组件种类少 | **保持 0 外部依赖与 <15ms 编译**，通过丰富的语义积木让模型仍只需 ~700–1,200 Token 即可产出媲美手写万行 HTML 的成品 |
| **7. 双向协同与多格式交付** | `html-plan` 仅限 Claude Code；`huashu-design` 靠 Python/Playwright 导 PPTX/PDF | 已打通跨 Agent MCP + Studio 双向回传 + 零依赖 PPTX/PDF | 保留全部领先优势，并与升级后的高密内容和实机模拟深度共振 |
| **8. 动效与零障碍体验** | `SIMULAB` 自组装开场 + `visual-explainer` 事件单步回放 | 已有 60fps 统一动效曲线与 1:1 选台条 | 增加 3D 自组装入场、路径粒子流与点击调用栈平滑跳转高亮，全部尊重 `prefers-reduced-motion` |
