---
title: 同一袋豆子，为什么昨天焦糖甜、今天又酸又苦？
subtitle: 把 9 Bar 萃取拆进 28 秒里看：拖动滑块，下方风味曲线的实时游标会跟着走；点一下你早上喝到的翻车口感，机器立刻还原并帮你救回来
mode: sandbox
register: roastery
theme: light
author: 咖啡萃取手记
tags: 烘焙工坊, 联动游标, 3D 意式机
---

:::verdict
lead: **问题几乎从来不在豆子，而在水流穿过粉饼那 28 秒里，三种风味跑得不一样快。** 前 12 秒先冲出来的是尖锐果酸，中段才溶出焦糖甜感，拖过 30 秒则开始榨出干涩苦味。
highlight: 试着先点一个翻车杯型，再按「萃一杯」看压力指针与油脂的变化
takeaways:
  - 磨太粗时水流穿堂而过，只来得及带走前段酸质，甜感还没出场萃取就结束了
  - 磨太细或粉太厚会堵住水流，高压高温闷煮 40 秒，把尾段木质单宁全榨了出来
  - 调参时不用瞎猜——下方实验台、0–45 秒溶出曲线和 4 种翻车症状卡全部实时联动
:::

:::metrics
- label: 理想出液时长 | value: 25–32s | note: 9 Bar 稳压下 18g 粉出 36g 液 | tone: accent
- label: 甜感萃取率 (EY) | value: 18–22% | note: 果酸干净、焦糖甜感最饱满的窗口 | tone: ok
- label: 入口醇厚度 (TDS) | value: 8–11% | note: 决定油脂绵密度与加奶穿透力 | tone: neutral
- label: 经典粉液比 | value: 1 : 2 | note: 新豆开袋最稳妥的基准起点 | tone: neutral
:::

:::sandbox id="espresso_lab" span=12 panel="萃取实验台" meta="实时联动下方风味曲线与症状卡" title="动手拧坏这杯浓缩，再亲手把它救回来" question="先切几个常见翻车状态对比，再拖动滑块、按右侧「萃一杯」盯着压力表与电子秤，也可以直接拖拽旋转整台机器。"
controls:
  - id: grind | label: 研磨粗细 | min: 1 | max: 10 | step: 0.5 | default: 4.5 | unit: 档 | note: 数字越小粉越细，水流阻力越强
  - id: temp | label: 萃取水温 | min: 86 | max: 98 | step: 1 | default: 93 | unit: °C | note: 温度越高，尾段苦涩单宁析出越快
  - id: dose | label: 咖啡粉量 | min: 14 | max: 22 | step: 0.5 | default: 18 | unit: g | note: 固定出液 36g，粉床越厚阻力越高
formulas:
  - id: flow_time | expr: clamp(round(11 + (10 - grind) * 3.1 + (dose - 18) * 1.4, 1), 8, 65)
  - id: ey | expr: clamp(round(12.2 + (flow_time - 14) * 0.44 + (temp - 90) * 0.48, 1), 10, 30)
  - id: tds | expr: round(ey * dose / 36, 2)
readouts:
  - id: flow_time | label: 出液时长 | unit: 秒 | target: 25..32
  - id: ey | label: 萃取率 (EY) | unit: % | target: 18..22
  - id: tds | label: 浓缩浓度 (TDS) | unit: % | target: 8..11
verdicts:
  - when: ey < 18 | tone: warn | title: 萃取不足 · 像柠檬水一样尖酸、尾韵空 | detail: 水流跑得太快，只冲出了前段果酸，中段焦糖甜感还没来得及溶出来。把研磨调细 1–2 档，让时间拉回 27 秒左右。
  - when: ey > 22 | tone: danger | title: 过度萃取 · 干涩焦苦、喝完锁喉 | detail: 粉床太细太密把水堵住了，高温高压把尾段单宁全榨了出来。把研磨调粗 1–2 档，深烘豆顺手把水温降到 90–92°C。
  - when: default | tone: ok | title: 刚好甜美平衡 · 油脂像榛果糖浆一样绵密 | detail: 萃取率稳稳停在 18%–22% 甜感带里，入口先有明亮果香，中段涌出焦糖甜，收尾干净不涩口。
chapters:
  - title: 磨太粗（13 秒酸水） | set: grind=8.5, temp=89, dose=16 | note: 压力掉到 5 Bar 以下，13 秒哗啦冲完一大杯稀水，只剩尖锐生酸。
  - title: 刚好平衡（28 秒糖浆） | set: grind=4.5, temp=93, dose=18 | note: 指针稳停 9 Bar 绿区，28 秒流完 36g，下方曲线游标正好落在甜感高点。
  - title: 磨太细（41 秒焦苦） | set: grind=1.5, temp=97, dose=21 | note: 压力顶破 12 Bar，前 10 秒几乎不出液，尾段焦苦彻底盖掉花果香。
  - title: 自由上手调参 | interactive: true | note: 自己拖动左侧滑块，按「萃一杯」可连续记录最近 3 杯实测结果做对比。
scene3d:
  preset: espresso-machine
  title: 3D 意式浓缩机（拖拽旋转机身 · 点「萃一杯」实测）
  bindFlow: flow_time
  bindHeat: temp
  bindQuality: ey
  topLabel: 锅炉恒温水舱
  midLabel: 冲煮头与手柄粉饼
  botLabel: 0.1g 电子秤与浓缩杯
:::

:::chart id="extraction_curve" kind="curve" bindSandbox="espresso_lab" bindX="flow_time" span=7 panel="风味溶出动力学" meta="随上方滑块实时移动游标" title="这 28 秒里，酸、甜、苦是谁先跑出来的？" caption="拖动上方滑块时，竖直游标会跟着当前出液秒数滑动，一眼看清此刻杯子里酸甜苦的比例" xUnit="秒" yUnit="%" zone="25..32" zoneLabel="甜感截停窗 25–32s"
- label: 果酸（跑得最快） | tone: warn | points: 0:0, 6:48, 12:82, 20:94, 30:98, 45:100
- label: 焦糖甜感（中段发力） | tone: ok | points: 0:0, 8:14, 16:46, 25:78, 32:90, 45:95
- label: 苦涩单宁（后程陡增） | tone: danger | points: 0:0, 12:4, 20:14, 28:28, 36:62, 45:92
:::

:::kv id="espresso_physics" span=5 panel="冲煮物理常识" meta="SCA 参考基准" title="几个记在心里就够用的数字"
- 冲煮泵压甜区 | 8.5 – 9.5 Bar | 过低油脂薄，过高易压裂粉饼 | tone: accent
- 稳态流速手感 | 1.2 – 1.5 g/s | 像温热蜂蜜拉出一根细亮老鼠尾 | tone: ok
- 黄金萃取率 EY | 18.0 – 22.0 % | 甜感与干净度同时在线的区间 | tone: ok
- 浓缩浓度 TDS | 8.0 – 11.0 % | 决定美式醇厚度与拿铁融合度 | tone: neutral
- 低压预浸泡 | 4 – 6 秒 (2 Bar) | 先轻轻浸湿粉饼，大幅减少穿孔通道 | tone: neutral
:::

:::callout span=12 tone="warn" title="最容易调反方向的一种翻车：又酸又苦（通道效应）"
如果你喝到一杯**入口尖酸、咽下去又干涩发苦**的浓缩，别急着调粗细——那往往是布粉结块或压粉歪了，高压热水在粉饼里冲出一条缝：缝里的粉被冲焦了（苦），其余粉层根本没湿透（酸）。先用布粉针打散结块、水平压平，再动磨豆机。
:::

:::cases id="defect_cases" targetSandbox="espresso_lab" span=12 panel="对症反查" meta="点一下，直接在实验台复现或救回" title="你今天喝到的那杯，更像下面哪一种？" caption="当前实验台的参数会自动点亮对应的杯型卡；你也可以点卡片上的按钮，直接让机器复现翻车或一键调回甜感区"
- title: 尖酸稀薄 · 15 秒冲完 | metric: EY < 18% | tone: warn | symptom: 压力表爬不上去，出液发白发快、表面油脂一吹就散，喝起来像稀柠檬水。 | action: 第一动作：研磨调细 1.5–2 档，把出液时间拉回 28 秒 | preset: grind=8.5, temp=89, dose=16 | presetLabel: 复现酸水 | fixPreset: grind=4.5, temp=93, dose=18 | fixLabel: 一键救回 | match: ey < 18
- title: 刚好甜美平衡 · 油脂绵密 | metric: EY 18–22% | tone: ok | symptom: 压力稳在 9 Bar 绿区，像暖蜂蜜一样匀速流出，表层浮起细腻虎斑油脂。 | action: 记下今天的磨豆机刻度，换新豆前不用再动它 | preset: grind=4.5, temp=93, dose=18 | presetLabel: 切回这杯基准 | match: ey >= 18 && ey <= 22 && tds >= 8
- title: 焦苦锁喉 · 41 秒滴漏 | metric: EY > 22% | tone: danger | symptom: 前 10 秒一滴不出，随后呈黑褐细线慢慢滴落，咽下去舌根发干发涩。 | action: 第一动作：研磨调粗 1.5 档，深烘豆把水温降到 90°C | preset: grind=1.5, temp=97, dose=21 | presetLabel: 复现焦苦 | fixPreset: grind=4.5, temp=92, dose=18 | fixLabel: 一键救回 | match: ey > 22
- title: 不酸不苦，但喝起来偏水 | metric: TDS < 8% | tone: accent | symptom: 味道干净没杂味，但入口轻飘飘的，一倒进牛奶里咖啡味就没了。 | action: 保持研磨不动，粉量多加 1–1.5g，或提前在 32g 截停 | preset: grind=5.0, temp=92, dose=14.5 | presetLabel: 复现偏水 | fixPreset: grind=4.5, temp=93, dose=18.5 | fixLabel: 加粉提醇 | match: ey >= 18 && ey <= 22 && tds < 8
:::

:::compare span=12 panel="豆种起点" meta="换豆不用从零摸索" title="拿到一袋新豆子，第一杯该怎么起手？"
columns: 豆子烘焙度 | 推荐起始水温 | 粉液比 | 目标时长 | 顺手诀窍
- 浅烘（柑橘花香） | 94–95°C | 1 : 2.3 | 28–33 秒 | 浅烘豆质地硬、难萃出甜感，水温高一点、出液略长能把尖酸拉甜
- 中烘（坚果焦糖） | 92–93°C | 1 : 2.0 | 26–30 秒 | 容错率最高，直接套用上面实验台的默认基准就很顺口
- 深烘（黑巧醇厚） | 88–90°C | 1 : 1.7 | 23–27 秒 | 豆质疏松极易过萃出焦苦，降水温并提前截停，油脂最厚
:::
