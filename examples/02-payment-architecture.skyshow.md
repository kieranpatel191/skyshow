---
title: 高可用支付账本：双活链路与故障自动切换
subtitle: 用瑞士建筑网格与单步回放，看懂 99.999% 账本如何在主库宕机时做到零重复扣款、零丢账
mode: topology
register: swiss
theme: light
author: 架构评审组
tags: 分布式架构, 故障回放, 瑞士网格
---

:::verdict
lead: **高可用不是“永不宕机”，而是主库失联后 3 秒内切入 WAL 缓冲并保证每笔支付严格幂等。**
highlight: RTO < 3s · RPO = 0 · 全链路幂等键贯穿
takeaways:
  - 入口层强制校验客户端幂等键（Intent ID），彻底消灭弱网重试导致的重复扣款
  - 账本主库心跳超时后，熔断状态机附带冷却迟滞，防止主备来回震荡切换
:::

:::metrics
- label: 切换恢复时间 (RTO) | value: 2.4s | note: 含心跳探测与冷却窗口 | tone: accent
- label: 数据丢失量 (RPO) | value: 0 笔 | note: 故障窗口由本地 WAL 承接 | tone: ok
- label: 重复扣款率 | value: 0.00% | note: 全链路唯一幂等键约束 | tone: ok
- label: 峰值吞吐 | value: 18,500 TPS | note: 无锁路由 + 分片账本 | tone: neutral
:::

:::topology id="payment_ha" kind="architecture" title="支付账本双活与容灾拓扑" caption="按下「回放」完整演练一次主库故障→WAL 缓冲→备库升主→幂等对账的 6 步闭环"
nodes:
  - id: app | label: 客户端 App | group: 接入层 | role: entry | detail: 下单即生成全局唯一 Intent-ID，弱网重试复用同键 | ref: client/pay.ts:24 | badge: 幂等源头
  - id: gw | label: 支付网关 | group: 接入层 | role: core | detail: 验签、限流与幂等缓存拦截 | ref: gateway/router.go:88 | badge: P99 6ms
  - id: fsm | label: 熔断状态机 | group: 核心控制层 | role: core | detail: 连续 3 次探针失败熔断，附 30s 冷却防抖 | ref: core/circuit.go:52 | badge: FSM+迟滞
  - id: ledger_a | label: 账本主库 A | group: 存储与容灾层 | role: store | detail: 强一致事务主分片 | ref: db/ledger.sql:12 | badge: Primary
  - id: wal | label: 本地持久化 WAL | group: 存储与容灾层 | role: store | detail: 主库不可达时原子接管写请求，防丢单 | ref: core/wal.go:104 | badge: Fail-Safe
  - id: ledger_b | label: 备库 B (热备) | group: 存储与容灾层 | role: store | detail: 同步流复制，主库失联后接管写入与回放对账 | ref: db/replica.sql:9 | badge: Standby
edges:
  - from: app | to: gw | verb: 携带幂等键提交 | kind: sync
  - from: gw | to: fsm | verb: 路由与健康判定 | kind: sync
  - from: fsm | to: ledger_a | verb: 正常强一致落账 | kind: sync
  - from: fsm | to: wal | verb: 熔断降级写入缓冲 | kind: fallback
  - from: ledger_a | to: ledger_b | verb: 同步流复制 | kind: async
  - from: wal | to: ledger_b | verb: 升主后幂等重放 | kind: async
steps:
  - title: 幂等请求入境 | active: app,gw | edge: app->gw | note: 客户端提交带 Intent-ID 的支付单，网关先查幂等表避免重复扣款
  - title: 正常链路落账 | active: fsm,ledger_a | edge: fsm->ledger_a | note: 健康态下请求直写主库 A，平均耗时 11ms
  - title: 探测异常触发熔断 | active: gw,fsm | edge: gw->fsm | note: 主库 A 连续 3 次探针超时，状态机切入 OPEN 熔断态并锁住冷却期
  - title: 原子切换 WAL 缓冲 | active: fsm,wal | edge: fsm->wal | note: 不直接报错拒单，而是将已签名意图安全刷盘至 WAL，确保 RPO=0
  - title: 备库 B 升主接管 | active: ledger_a,ledger_b | edge: ledger_a->ledger_b | note: 确认旧主隔离（防脑裂）后，备库 B 晋升为主库开放写入
  - title: WAL 幂等重放对齐 | active: wal,ledger_b | edge: wal->ledger_b | note: 按序将缓冲交易幂等重放进新主库，全量对账一致后关闭降级
diagnosis:
  - level: ok | title: 脑裂防护已闭环 | detail: 切主前强制吊销旧主租约，且所有重放交易带 Intent-ID 唯一约束。
  - level: warn | title: 关注 WAL 磁盘水位 | detail: 极端长故障超过 15 分钟时需触发上游限流，避免本地盘写满。
:::

:::steps title="上线前 3 项硬核实证门禁"
1. 注入主库网络黑洞 | 真实断网 60 秒验证是否 0 笔丢账、0 笔重复扣款 | 混沌演练
2. 验证冷却防抖不震荡 | 模拟抖动链路（通 1 秒断 2 秒），确认状态机不反复切主 | FSM 不变量
3. 核对脱敏诊断快照 | 确认一键导出的故障轨迹不含任何用户卡号与密钥 | 隐私红线
:::
