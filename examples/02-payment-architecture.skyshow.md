---
title: 主库突然断网的 2.4 秒，支付账本怎么做到一分不丢、一笔不多扣？
subtitle: 试着点一下架构图顶部的「拔掉主库网线」，亲眼看着写请求绕过死掉的主库、无感切进本地 NVMe WAL，再自己调乱心跳参数看看为什么“切得太快”反而会酿成大祸
mode: topology
register: swiss
layout: broadsheet
theme: light
author: 支付稳定性手记
tags: 瑞士蓝图, 故障情景演练, 3D 机架
---

:::verdict
lead: **真正的高可用不是祈祷数据库永远不挂，而是主库失联的那 2.4 秒内，把每一笔支付意图先原子落进本地 WAL，同时靠幂等键让弱网重传绝不扣两遍钱。**
highlight: 试着点击右图「⚡ 拔掉主库网线」，观察粒子流实时改道
takeaways:
  - 手机点下支付那一刻就铸造唯一 Intent-ID，哪怕用户狂点三次或切换主备瞬间重传，也只扣一次
  - 熔断器绝不因为一次抖动就切主，强制绑定「连续失败次数 + 30 秒冷却窗」防止主备来回抽风
  - 主库彻底失联期间不报错拒单，而是 0.9ms 写进本地 NVMe WAL，新主升主后按序补账核平
:::

:::metrics
- label: 无感切主耗时 | value: 2.4s | note: 含 3 次心跳确认与旧主租约吊销 | tone: accent
- label: 断网丢账笔数 | value: 0 笔 | note: 故障窗口写请求全量落本地 WAL | tone: ok
- label: 重复扣款率 | value: 0.00% | note: 幂等缓存 + 账本唯一索引双保险 | tone: ok
- label: 稳态峰值吞吐 | value: 18,500 | note: TPS · 无锁路由 + 分片事务 | tone: neutral
:::

:::topology id="payment_ha" kind="architecture" span=12 panel="双活容灾架构" meta="圆柱=数据库 · 槽位=WAL · 八角=熔断状态机" title="支付主链路与断网接管拓扑" caption="点上方情景按钮直接注入故障，或开启底部「路径探针」追踪任意两个组件之间的最短路径"
nodes:
  - id: app | label: 客户端 App | group: 接入层 | role: entry | detail: 下单即生成全局唯一 Intent-ID，弱网重试永远带同一个键 | ref: client/pay.ts:24 | badge: 幂等源头
  - id: gw | label: 支付网关 | group: 接入层 | role: core | detail: Ed25519 验签、令牌桶限流与幂等缓存拦截 | ref: gateway/router.go:88 | badge: P99 3.0ms
  - id: fsm | label: 熔断状态机 | group: 核心控制层 | role: fsm | detail: 连续 N 次探针失败切入 OPEN 态，锁死 30s 冷却窗防抖 | ref: core/circuit.go:52 | badge: FSM+迟滞
  - id: ledger_a | label: 账本主库 A | group: 存储与容灾层 | role: store | detail: 强一致事务主分片，持有单调递增 Epoch 租约 | ref: db/ledger.sql:12 | badge: Primary
  - id: wal | label: 本地 NVMe WAL | group: 存储与容灾层 | role: wal | detail: 主库失联时原子接管写意图，0.9ms fsync 落盘保零丢账 | ref: core/wal.go:104 | badge: Fail-Safe
  - id: ledger_b | label: 热备库 B | group: 存储与容灾层 | role: store | detail: 同步流复制；旧主租约吊销后升主，按序重放 WAL 追平 | ref: db/replica.sql:9 | badge: Standby
edges:
  - from: app | to: gw | verb: 携带幂等键提交 | kind: sync
  - from: gw | to: fsm | verb: 路由与健康判定 | kind: sync
  - from: fsm | to: ledger_a | verb: 正常强一致落账 | kind: sync
  - from: fsm | to: wal | verb: 熔断降级写入缓冲 | kind: fallback
  - from: ledger_a | to: ledger_b | verb: 同步流复制 | kind: async
  - from: wal | to: ledger_b | verb: 升主后幂等重放 | kind: async
scenarios:
  - title: 稳态正常跑 | active: app,gw,fsm,ledger_a,ledger_b | edges: app->gw,gw->fsm,fsm->ledger_a,ledger_a->ledger_b | tone: ok | note: 主库健康，单笔支付经网关直写主库 A 并同步复制到热备 B，全程 P99 仅 11.5ms。
  - title: ⚡ 拔掉主库网线 | fault: ledger_a | active: app,gw,fsm,wal | edges: app->gw,gw->fsm,fsm->wal | tone: danger | note: 主库 A 心跳连续 3 次超时！熔断器立刻跳入 OPEN 态并锁 30 秒冷却，粒子流当场改道落入本地 NVMe WAL（0.9ms fsync），用户侧无一笔报错、一笔账也不丢。
  - title: 备库升主追平 | fault: ledger_a | active: wal,ledger_b | edges: wal->ledger_b | tone: accent | note: 先吊销旧主 A 的 Epoch 租约彻底堵死脑裂，热备 B 升主后将 WAL 缓冲订单按 Intent-ID 幂等重放核账，4.8 秒全部追平。
steps:
  - title: 幂等请求入境 | active: app,gw | edge: app->gw | note: 客户端带着 Intent-ID 发起支付，网关先查幂等缓存拦截重复点击
  - title: 正常链路落账 | active: fsm,ledger_a | edge: fsm->ledger_a | note: 健康态下直写主库 A，单笔事务落盘 P99 耗时 6.4ms
  - title: 探测超时熔断 | active: gw,fsm | edge: gw->fsm | note: 主库 A 连续 3 次心跳超时，状态机切入 OPEN 态并锁定 30 秒冷却窗
  - title: 原子切入 WAL | active: fsm,wal | edge: fsm->wal | note: 不直接报错拒单，把已签名意图 0.9ms 写入本地 WAL，守住 RPO=0
  - title: 备库升主接管 | active: ledger_a,ledger_b | edge: ledger_a->ledger_b | note: 先吊销旧主租约防止双写脑裂，再把热备 B 晋升为主库
  - title: 幂等重放对账 | active: wal,ledger_b | edge: wal->ledger_b | note: 按序把 WAL 里的订单幂等重放进新主库，全量核账一致后恢复常规流量
diagnosis:
  - level: ok | title: 脑裂与重复扣款已双保险 | detail: 切主前强制升级租约 Epoch 版本号，旧主就算假死醒来也会被存储层拒收；所有重放流水受 Intent-ID 唯一索引兜底。
  - level: warn | title: 留意 WAL 本地盘水位 | detail: 若极端机房事故持续超过 15 分钟，应自动降级非核心渠道，避免本地 NVMe 写满。
dimensions:
  - label: 接入验签 3.0ms | key: false
  - label: 主库事务落盘 6.4ms（最慢一跳） | key: true
  - label: WAL 降级 fsync 0.9ms | key: false
:::

:::topology id="retry_sequence" kind="sequence" span=12 panel="断网重试时序" meta="为什么用户连点也不会扣两遍钱" title="拆到毫秒看：主库断网那瞬间，弱网重试是怎么被吸收的？" caption="自上而下看这 6 条消息——哪怕第 3 步弱网重传刚好撞在主备切换的缝隙里，依然稳稳只扣一次钱"
nodes:
  - id: cli | label: 客户端 App | role: entry
  - id: gw | label: 网关与熔断器 | role: fsm
  - id: wal | label: 本地 WAL | role: wal
  - id: db | label: 热备库 B | role: store
edges:
  - from: cli | to: gw | verb: POST /pay (key=K9) | kind: sync | note: 首次下单 | noteOn: from
  - from: gw | to: wal | verb: 主库超时 → 落盘 K9 | kind: fallback | note: OPEN 熔断 · RPO=0 | noteOn: to
  - from: cli | to: gw | verb: 弱网重试 (同键 K9) | kind: sync | note: 命中幂等缓存 | noteOn: to
  - from: gw | to: cli | verb: 直接返回已受理回执 | kind: async | note: 零重复扣款 | noteOn: to
  - from: wal | to: db | verb: 备库升主 → 重放 K9 | kind: async | note: Epoch+1 校验 | noteOn: to
  - from: db | to: gw | verb: 落账确认并恢复常规 | kind: sync | note: 恢复稳态 | noteOn: to
:::

:::kv id="ha_invariants" span=12 cols=2 panel="生产红线" meta="上线绝不妥协的 6 条约束" title="这套容灾靠什么真正经得住线上考验？"
- 租约隔离机制 | 单调递增 Epoch | 旧主假死恢复后发出的写包直接被拒 | tone: accent
- 幂等键存活窗 | 72 小时 | Redis 热表 + 账本表唯一索引双兜底 | tone: ok
- 熔断冷却窗口 | 30 秒硬锁 | 防止机房闪断引发主备来回抽风 | tone: warn
- WAL 落盘模式 | O_DIRECT + fsync | 单笔 0.9ms，整机断电不丢已回执单 | tone: ok
- 备库同步策略 | 同城半同步复制 | 专线往返仅 0.8ms | tone: neutral
- 重放限速保护 | 20,000 tx/s | 升主追平时给新订单留足 I/O 余量 | tone: neutral
:::

:::callout span=12 tone="warn" title="为什么千万别设成「心跳失败 1 次就立刻切主」？"
跨机房专线偶尔会有 300–500ms 的瞬时抖动。如果失败 1 次就急着切主，系统会在十几秒里主备来回翻滚，比直接宕机还可怕。在下方推演台里亲手把「连续失败阈值」拉到 1 次看看误切风险怎么瞬间飙红。
:::

:::sandbox id="rto_sim" span=12 panel="参数推演台" meta="实时公式 + 3D 双活机架" title="亲手找一个既切得快、又不怕网络抖动的阈值" question="心跳探得太密容易被闪断骗着误切，探得太慢又会把切主拖长——拖动滑块，感受两个矛盾之间的张力"
controls:
  - id: probe_ms | label: 心跳探测间隔 | min: 200 | max: 2000 | step: 100 | default: 600 | unit: ms | note: 越短发现越快，但也越容易被 400ms 瞬时抖动骗到
  - id: fail_cnt | label: 连续失败阈值 | min: 1 | max: 6 | step: 1 | default: 3 | unit: 次 | note: 连续失联达到这么多次才真正触发熔断
  - id: lease_s | label: 旧主租约等待 | min: 0.5 | max: 5 | step: 0.5 | default: 1.0 | unit: 秒 | note: 等旧主彻底过期，彻底杜绝双写脑裂
formulas:
  - id: detect_s | expr: round(probe_ms * fail_cnt / 1000, 2)
  - id: rto_s | expr: round(detect_s + lease_s + 0.4, 2)
  - id: flap_risk | expr: clamp(round(92 - fail_cnt * 18 - probe_ms / 38, 0), 5, 95)
readouts:
  - id: detect_s | label: 异常确认耗时 | unit: 秒 | target: 1..2.5
  - id: rto_s | label: 端到端切主 | unit: 秒 | target: 2..4
  - id: flap_risk | label: 抖动误切风险 | unit: % | target: 5..25
verdicts:
  - when: flap_risk > 40 | tone: danger | title: 危险 · 一次网络闪断就会引发主备反复抽风 | detail: 探测阈值太敏感了，机房偶发 400ms 路由抖动就会误触发切主。把连续失败阈值调到 ≥3 次，或适当放宽探测间隔。
  - when: rto_s > 4.5 | tone: warn | title: 切得偏慢 · 高峰期 WAL 队列会越积越深 | detail: 确认加上租约等待偏长，大促高峰期本地 WAL 会瞬间攒出几万笔待重放订单。试着把心跳间隔压回 500–800ms。
  - when: default | tone: ok | title: 稳态平衡区 · 3 秒级无脑裂切主，又能扛住闪断 | detail: 既能在 3.2 秒内干净完成主备交接，又不会被偶发抖动骗着误切，是线上跑得最踏实的参数组合。
chapters:
  - title: 切太急：失败 1 次就切 | set: probe_ms=300, fail_cnt=1, lease_s=0.5 | note: 误切风险飙到 66%，网络一抖就开始主备来回翻滚
  - title: 线上推荐配置 | set: probe_ms=600, fail_cnt=3, lease_s=1.0 | note: 3.2 秒稳妥切主，抖动误切风险压在 22% 安全带内
  - title: 过于保守：慢探测 | set: probe_ms=1800, fail_cnt=5, lease_s=3.5 | note: 切主拖到 12.9 秒，高峰期 WAL 积压压力剧增
  - title: 自己调参压测 | interactive: true | note: 拖动左侧滑块并旋转右侧 3D 双活机架，试试不同 SLA 下的状态联动
scene3d:
  preset: server-rack
  title: 3D 双活账本与 NVMe WAL 机架（可拖拽旋转 / 剖面展开）
  bindFlow: rto_s
  bindHeat: flap_risk
  topLabel: 网关与熔断路由
  midLabel: 主/备账本圆柱舱
  botLabel: NVMe WAL 队列
:::

:::chart id="latency_bars" kind="bars" span=6 panel="延迟构成" meta="正常态 P99 = 11.5ms" title="每一笔正常支付，时间花在哪了？" caption="主库磁盘 fsync 占了大头；断网降级写本地 WAL 反而更快（0.9ms）"
- label: 主库事务落盘 | value: 6.4 | unit: ms | tone: accent | note: 占总耗时 55%，受磁盘 fsync 决定
- label: 同步流复制确认 | value: 2.1 | unit: ms | tone: ok | note: 同城双活专线往返 0.8ms
- label: 幂等缓存检索 | value: 1.8 | unit: ms | tone: neutral | note: Redis + 本地布隆过滤器
- label: 网关验签与限流 | value: 1.2 | unit: ms | tone: neutral | note: Ed25519 硬件加速
- label: WAL 降级本地写 | value: 0.9 | unit: ms | tone: warn | note: 仅在主库熔断窗口触发
:::

:::cases id="chaos_cases" targetSandbox="rto_sim" span=6 panel="真实混沌演练" meta="上生产前必跑 4 关" title="4 类最狠的极端故障，真拔网线才算数" caption="点击卡片上的按钮，可直接把对应的极端参数代入上方推演台验证"
- title: 主库断网 60 秒 | metric: 0 丢账 | tone: ok | symptom: 断网瞬间写请求无感切进 WAL，用户端零报错。 | action: 升主后 4.8 秒补完 82,000 笔幂等流水 | preset: probe_ms=600, fail_cnt=3, lease_s=1.0 | presetLabel: 看稳态表现 | match: rto_s <= 4 && flap_risk <= 25
- title: 链路间歇闪断 | metric: 0 震荡 | tone: accent | symptom: 通 1 秒断 2 秒最容易把激进配置打进切主死循环。 | action: 熔断后硬锁 30 秒冷却，绝不刚切回又立刻断 | preset: probe_ms=300, fail_cnt=1, lease_s=0.5 | presetLabel: 复现误切震荡 | match: flap_risk > 40
- title: 弱网连点 3 次 | metric: 1 次扣款 | tone: ok | symptom: 同一个 Intent-ID 连续打过来，后两次直接命中快照返回。 | action: 就算刚好撞上主备切换，唯一索引依然守住不重扣 | preset: probe_ms=600, fail_cnt=3, lease_s=1.0 | presetLabel: 核对稳态窗口
- title: 旧主假死醒来 | metric: 直接拒写 | tone: danger | symptom: 旧主恢复网络后企图继续处理延迟到的老请求。 | action: 租约 Epoch 已经过期，存储引擎直接拒绝写入 | preset: probe_ms=1800, fail_cnt=5, lease_s=3.5 | presetLabel: 复现长等待 | match: rto_s > 4.5
:::
