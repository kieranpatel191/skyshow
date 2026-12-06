---
title: 为什么你的意式浓缩要么发酸要么发苦？
subtitle: 一个真实萃取因果模型：先按 4 个章节看懂错法与正解，再亲手把研磨度拧坏，观察实时读数与 3D 冲煮头剖面变化
mode: sandbox
register: editorial
theme: light
author: SkyShow Causal Lab
tags: 因果沙盒, 3D 剖面, 咖啡物理
---

:::verdict
lead: **好喝的意式浓缩本质是一场「阻力与时间」的精准平衡：萃取率（EY）落在 18%–22% 时酸甜苦完全对齐。**
highlight: 黄金基准 · 研磨 4.5 档 · 水温 93°C · 粉量 18g → 28 秒出液 36g
takeaways:
  - 咖啡里最快溶出的是尖锐果酸，其次是焦糖甜感，最后才是干涩木质苦味
  - 研磨太粗导致水流“穿堂而过”只带走酸味；磨太细导致高压堵塞过度浸泡带出苦味
:::

:::sandbox id="espresso_lab" title="意式浓缩实时萃取因果实验室" question="先点上方章节对比「磨太粗 / 黄金正解 / 磨太细」，再亲自拖动滑块，把这杯咖啡调坏再救回来。"
controls:
  - id: grind | label: 研磨粗细 | min: 1 | max: 10 | step: 0.5 | default: 4.5 | unit: 档 | note: 数值越小粉末越细、水流阻力越大
  - id: temp | label: 萃取水温 | min: 86 | max: 98 | step: 1 | default: 93 | unit: °C | note: 高温加速深层苦味物质溶解
  - id: dose | label: 咖啡粉量 | min: 14 | max: 22 | step: 0.5 | default: 18 | unit: g | note: 固定出液 36g，粉越厚阻力与浓度越高
formulas:
  - id: flow_time | expr: clamp(round(11 + (10 - grind) * 3.1 + (dose - 18) * 1.4, 1), 8, 65)
  - id: ey | expr: clamp(round(12.2 + (flow_time - 14) * 0.44 + (temp - 90) * 0.48, 1), 10, 30)
  - id: tds | expr: round(ey * dose / 36, 2)
readouts:
  - id: flow_time | label: 萃取时长 | unit: 秒 | target: 25..32
  - id: ey | label: 萃取率 (EY) | unit: % | target: 18..22
  - id: tds | label: 浓缩浓度 (TDS) | unit: % | target: 8..11
verdicts:
  - when: ey < 18 | tone: warn | title: 萃取不足 · 尖锐发酸、尾韵空洞 | detail: 研磨偏粗或水温过低，水流穿过粉饼太快，只冲出了最易溶的前段酸质，甜感还没来得及释放。试试把研磨调细 1–2 档！
  - when: ey > 22 | tone: danger | title: 过度萃取 · 干涩焦苦、锁喉 | detail: 粉床太细太厚导致阻力飙升，高温高压把末尾的木质单宁与苦涩全榨了出来。试试把研磨调粗或把水温降到 92°C！
  - when: default | tone: ok | title: 甜感黄金带 · 平衡丝滑、油脂绵密 | detail: 萃取率稳稳落在 18%–22% 甜感窗口，果酸明亮不尖锐，醇厚甜感与干净余韵完美平衡！
chapters:
  - title: 01 错法：磨太粗 | set: grind=8.5, temp=89, dose=16 | note: 13 秒就冲完一大杯稀水，EY 跌破 14%，入口只有尖锐生酸。
  - title: 02 正解：黄金平衡 | set: grind=4.5, temp=93, dose=18 | note: 28 秒稳态流速，EY 20% 落入甜感黄金带，右侧 3D 剖面呈稳健翠绿平衡流态。
  - title: 03 过头：磨太细堵死 | set: grind=1.5, temp=97, dose=21 | note: 41 秒高压闷煮，EY 突破 27%，焦苦彻底掩盖豆子原本香气。
  - title: 04 自由破坏：亲手调参 | interactive: true | note: 拖动左侧 3 个滑块 + 拖拽旋转右侧 3D 剖面，点「剖面展开」看清锅炉→粉饼→出液舱的物理联动！
scene3d:
  preset: cutaway-machine
  title: 冲煮头实时物理剖面（拖拽可 360° 旋转）
  bindFlow: flow_time
  bindHeat: temp
  bindQuality: ey
  topLabel: 恒温高压水舱
  midLabel: 压缩咖啡粉饼
  botLabel: 浓缩萃取液舱
:::

:::compare title="一杯不满意，3 秒精准排障口诀"
columns: 你喝到的感觉 | 物理根因 | 第一优先级调整
- 又尖又酸、像柠檬水 | 萃取不足（EY < 18%） | 研磨调细 1 档，把时间拉回 27–30 秒
- 又苦又涩、喝完嘴干 | 过度萃取（EY > 22%） | 研磨调粗 1 档，或水温下调 2°C
- 味道平衡但口感偏稀 | 萃取正常但粉液比偏低 | 保持研磨不变，粉量增加 1g 提升 TDS
:::
