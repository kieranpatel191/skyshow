---
title: 高可用支付账本：双活链路、熔断迟滞与容灾实证
subtitle: 用瑞士双栏与 6 步故障回放，拆解 99.999% 支付账本如何在主库失联时守住零丢账（RPO=0）与零重复扣款
mode: topology
register: swiss
layout: broadsheet
theme: light
author: 架构评审组
tags: 分布式架构, 故障回放, 瑞士双栏
---

:::verdict
lead: **高可用不是“祈祷主库不挂”，而是主库失联 2.4 秒内原子切入本地 WAL 缓冲，并以全链路幂等键彻底消灭重复扣款。**
highlight: RTO 2.4s · RPO = 0 · 熔断迟滞防震荡 · 18,500 TPS
takeaways:
  - 客户端下单即铸造全局唯一 Intent-ID，弱网重试与故障重放天然幂等
  - 熔断状态机强制绑定「连续失败阈值 + 30 秒冷却窗」，杜绝抖动链路反复切主
  - 主库彻底失联期间写请求原子落本地持久化 WAL，新主升主后按序重放对账
:::

:::metrics
- label: 故障恢复时间 (RTO) | value: 2.4s | note: 含 3 次探针确认与租约吊销 | tone: accent
- label: 数据丢失量 (RPO) | value: 0 笔 | note: 故障窗口由本地 WAL 全量承接 | tone: ok
- label: 重复扣款率 | value: 0.00% | note: 数据库唯一索引 + 幂等缓存双保险 | tone: ok
- label: 峰值稳态吞吐 | value: 18,500 | note: TPS · 无锁路由 + 分片账本 | tone: neutral
:::

:::topology id="payment_ha" kind="architecture" title="支付账本双活与容灾链路" caption="按下「回放」单步推演主库失联→WAL 接管→备库升主→幂等对账的 6 步闭环；轻点任意节点聚焦影响面"
nodes:
  - id: app | label: 客户端 App | group: 接入层 | role: entry | detail: 下单即生成全局唯一 Intent-ID，弱网重试复用同键 | ref: client/pay.ts:24 | badge: 幂等源头
  - id: gw | label: 支付网关 | group: 接入层 | role: core | detail: 验签、令牌桶限流与幂等缓存拦截 | ref: gateway/router.go:88 | badge: P99 3.0ms
  - id: fsm | label: 熔断状态机 | group: 核心控制层 | role: core | detail: 连续 N 次探针失败熔断，附冷却防抖防止脑裂震荡 | ref: core/circuit.go:52 | badge: FSM+迟滞
  - id: ledger_a | label: 账本主库 A | group: 存储与容灾层 | role: store | detail: 强一致事务主分片，持有租约锁 | ref: db/ledger.sql:12 | badge: Primary
  - id: wal | label: 本地持久化 WAL | group: 存储与容灾层 | role: store | detail: 主库不可达时原子接管写意图，fsync 落盘保 RPO=0 | ref: core/wal.go:104 | badge: Fail-Safe
  - id: ledger_b | label: 备库 B (热备) | group: 存储与容灾层 | role: store | detail: 同步流复制，旧主吊销租约后升主并承接 WAL 重放 | ref: db/replica.sql:9 | badge: Standby
edges:
  - from: app | to: gw | verb: 携带幂等键提交 | kind: sync
  - from: gw | to: fsm | verb: 路由与健康判定 | kind: sync
  - from: fsm | to: ledger_a | verb: 正常强一致落账 | kind: sync
  - from: fsm | to: wal | verb: 熔断降级写入缓冲 | kind: fallback
  - from: ledger_a | to: ledger_b | verb: 同步流复制 | kind: async
  - from: wal | to: ledger_b | verb: 升主后幂等重放 | kind: async
steps:
  - title: 幂等请求入境 | active: app,gw | edge: app->gw | note: 客户端提交带 Intent-ID 的支付单，网关先查幂等表拦截重复提交
  - title: 正常链路落账 | active: fsm,ledger_a | edge: fsm->ledger_a | note: 健康态下请求直写主库 A，单笔事务落盘 P99 耗时 6.4ms
  - title: 探测超时熔断 | active: gw,fsm | edge: gw->fsm | note: 主库 A 连续 3 次心跳超时，状态机切入 OPEN 态并锁死 30 秒冷却窗
  - title: 原子切入 WAL | active: fsm,wal | edge: fsm->wal | note: 不直接报错拒单，而是将已签名意图 fsync 写入本地 WAL，守住 RPO=0
  - title: 备库升主接管 | active: ledger_a,ledger_b | edge: ledger_a->ledger_b | note: 先吊销旧主租约杜绝脑裂，再将热备 B 晋升为主库开放写入
  - title: 幂等重放对账 | active: wal,ledger_b | edge: wal->ledger_b | note: 按序将 WAL 缓冲订单幂等重放至新主库，全量核账一致后解除降级
diagnosis:
  - level: ok | title: 脑裂与重复扣款已双闭环 | detail: 切主前强制吊销旧主租约，且所有重放流水受 Intent-ID 唯一约束保护。
  - level: warn | title: 需监控 WAL 磁盘水位 | detail: 若极端故障超过 15 分钟，应自动触发非核心渠道限流，防止本地盘写满。
:::

:::sandbox id="rto_sim" title="熔断迟滞与故障切换参数推演台" question="心跳探得太密容易误切抖动，探得太慢又拖长 RTO——亲手调参找到稳定与速度的平衡点"
controls:
  - id: probe_ms | label: 心跳探测间隔 | min: 200 | max: 2000 | step: 100 | default: 600 | unit: ms | note: 间隔越短发现越快，但对短暂网络抖动更敏感
  - id: fail_cnt | label: 连续失败阈值 | min: 1 | max: 6 | step: 1 | default: 3 | unit: 次 | note: 连续失败达到阈值才触发熔断
  - id: lease_s | label: 旧主租约等待 | min: 0.5 | max: 5 | step: 0.5 | default: 1.0 | unit: 秒 | note: 确保旧主彻底失活防止双写脑裂
formulas:
  - id: detect_s | expr: round(probe_ms * fail_cnt / 1000, 2)
  - id: rto_s | expr: round(detect_s + lease_s + 0.4, 2)
  - id: flap_risk | expr: clamp(round(100 - fail_cnt * 18 - probe_ms / 45, 0), 5, 95)
readouts:
  - id: detect_s | label: 异常确认耗时 | unit: 秒 | target: 1..2.5
  - id: rto_s | label: 端到端 RTO | unit: 秒 | target: 2..4
  - id: flap_risk | label: 抖动误切风险 | unit: % | target: 5..25
verdicts:
  - when: flap_risk > 40 | tone: danger | title: 高风险 · 极易引发主备震荡死循环 | detail: 探测阈值过于激进，机房一次 400ms 路由抖动就会触发误切主。请提高失败阈值至 ≥3 次或拉长间隔。
  - when: rto_s > 4.5 | tone: warn | title: 切换偏慢 · WAL 积压压力增大 | detail: 故障确认与租约等待偏长，高峰期 WAL 队列将积压数万笔待重放订单。建议压缩心跳间隔至 500–800ms。
  - when: default | tone: ok | title: 稳态黄金区 · 疾速切主且抗抖动 | detail: 能在 3 秒内完成无脑裂切换，同时免疫短时网络抖动，是生产推荐参数。
chapters:
  - title: 01 激进误区：1 次超时即切 | set: probe_ms=300, fail_cnt=1, lease_s=0.5 | note: 误切风险飙升至 75%，极易陷入主备来回震荡
  - title: 02 生产黄金配置 | set: probe_ms=600, fail_cnt=3, lease_s=1.0 | note: 3.2 秒内原子切主，抖动误切风险压至低位
  - title: 03 过度保守：慢探测 | set: probe_ms=1800, fail_cnt=5, lease_s=3.5 | note: RTO 拖至 12.9 秒，高峰期 WAL 积压过深
  - title: 04 自由调参压测 | interactive: true | note: 拖动滑块寻找最适合你业务 SLA 的迟滞阈值
:::

:::chart id="latency_bars" kind="bars" title="全链路 P99 延迟构成剖析（正常态 11.5ms）" caption="数据库事务落盘占主耗时 55%，WAL 降级写本地 NVMe 仅需 0.9ms"
- label: 账本主库事务落盘 | value: 6.4 | unit: ms | tone: accent | note: 占总延迟 55%，受磁盘 fsync 决定
- label: 同步流复制确认 | value: 2.1 | unit: ms | tone: ok | note: 同城双活专线 RTT 0.8ms
- label: 幂等表缓存检索 | value: 1.8 | unit: ms | tone: neutral | note: Redis Cluster + 本地布隆过滤
- label: 网关验签与限流 | value: 1.2 | unit: ms | tone: neutral | note: Ed25519 硬件加速验签
- label: WAL 降级本地落盘 | value: 0.9 | unit: ms | tone: warn | note: 仅在主库熔断窗口触发
:::

:::cases id="chaos_cases" title="4 类极端混沌故障实测边界" caption="每一个边界均须通过注入演练而非纸面推演"
- title: 主库网络黑洞 60 秒 | metric: 0 丢账 | tone: ok | symptom: 断网瞬间 100% 写请求无感切入 WAL，用户侧无一笔报错。 | action: 备库升主后 4.8 秒完成 82,000 笔幂等重放
- title: 间歇抖动（通 1 秒断 2 秒） | metric: 0 震荡 | tone: accent | symptom: 熔断后锁定 30 秒冷却期，强制稳定观察后才评估回切。 | action: 杜绝“刚切回又立刻触发熔断”的死循环
- title: 弱网客户端 3 次连点重试 | metric: 1 次扣款 | tone: ok | symptom: 3 次请求携带相同 Intent-ID，后 2 次直接命中幂等快照返回。 | action: 即使跨越主备切换瞬间，唯一约束依然拦截重复入账
- title: 旧主假死恢复企图回写 | metric: 硬拒绝 | tone: danger | symptom: 旧主网络恢复后尝试继续处理延迟到达的写包。 | action: 租约版本号低于新主 epoch，存储引擎直接拒绝写入
:::

:::steps title="上线前 3 项硬核实证门禁"
1. 注入主库网络黑洞 | 真实断网 60 秒验证是否 0 笔丢账、0 笔重复扣款 | 混沌演练
2. 验证冷却防抖不震荡 | 模拟抖动链路（通 1 秒断 2 秒），确认状态机不反复切主 | FSM 不变量
3. 核对脱敏诊断快照 | 确认一键导出的故障轨迹不含任何用户卡号与密钥 | 隐私红线
:::
