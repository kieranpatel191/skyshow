---
title: TCP 协议核心机制全景：三次握手、状态机与四次挥手
subtitle: 以 12 栏瑞士工程手册密度，把 RFC 9293 建连握手、11 态有限状态机回放、2MSL 根因与首部标志位压进一页可交互速查图谱
mode: explainer
register: swiss
theme: light
author: SkyShow Engineering Sheet
tags: RFC 9293, 12 栏 Bento, 协议图谱
---

:::verdict
lead: **TCP 的一切复杂性只为解决一件事：在不可靠、会丢包、会乱序的 IP 网络上，向双方提供全双工、有序、不重不漏的字节流。**
highlight: 3 次握手同步双向序列号 · 全双工独立半关闭 · TIME_WAIT 2MSL 防旧包幽灵
takeaways:
  - 3 次握手是最少轮次：必须互相确认「我发你收」与「你发我收」两条独立信道均通畅
  - 4 次挥手源于全双工特性：被动关闭方收到 FIN 时可能仍有未发完的响应数据，必须先回 ACK 再择机发 FIN
  - 主动关闭方滞留 `TIME_WAIT`（2MSL ≈ 60s），确保最后一个 ACK 丢失时能重传，并让网络中残留旧分组自然消亡
:::

:::metrics
- label: 建连握手开销 | value: 1.5 RTT | note: 第 3 次 ACK 可携带首个 HTTP 请求 | tone: accent
- label: 经典最大报文段 | value: 1,460 B | note: 1500B 以太网 MTU − 20B IP − 20B TCP | tone: neutral
- label: 标准状态总数 | value: 11 态 | note: RFC 9293 覆盖建连 / 传输 / 半关闭 | tone: ok
- label: TIME_WAIT 驻留 | value: 2 MSL | note: Linux 默认 60s，防止旧连接幽灵包 | tone: warn
:::

:::topology id="tcp_handshake" kind="sequence" span=8 panel="A · 三次握手时序" meta="RFC 9293 §3.5 · 1 RTT" title="三次握手：同步双向初始序列号 (ISN)" caption="注意每一步报文携带的 seq / ack 变化与状态跃迁；第 3 步 ACK 允许捎带应用层数据"
nodes:
  - id: cli | label: Client 主动建连方 | role: entry
  - id: srv | label: Server 被动监听方 | role: core
edges:
  - from: cli | to: srv | verb: SYN, seq=x | kind: sync | note: 服务端 LISTEN → SYN_RCVD | noteOn: to
  - from: srv | to: cli | verb: SYN+ACK, seq=y, ack=x+1 | kind: sync | note: 客户端 SYN_SENT → ESTABLISHED | noteOn: to
  - from: cli | to: srv | verb: ACK, seq=x+1, ack=y+1 | kind: sync | note: 服务端进入 ESTABLISHED | noteOn: to
:::

:::kv id="why_three" span=4 panel="B · 为什么是 3 次？" meta="双向信道证明" title="握手轮次设计根因"
- 1 次握手 | 不可行 | 客户端无法得知服务端是否收到 | tone: danger
- 2 次握手 | 资源泄漏 | 失效旧 SYN 滞后抵达会令服务端白开连接 | tone: warn
- 3 次握手 | 数学最优 | 双向序列号与收发能力全部闭环确认 | tone: ok
- 4 次握手 | 多余延迟 | 服务端可将 SYN 与 ACK 合并为第 2 包 | tone: neutral
:::

:::topology id="tcp_fsm" kind="state-machine" span=8 panel="C · 核心状态机回放" meta="支持单步回放 & 路径探针" title="TCP 关键状态跃迁机（按「回放」完整演练）" caption="轻点任意八角状态节点聚焦上下游跃迁，或开启「路径探针」追踪从 CLOSED 到 TIME_WAIT 的最短路径"
nodes:
  - id: closed | label: CLOSED | group: 起点 | role: fsm | detail: 初始无连接状态，释放全部 TCB 控制块内存 | badge: 初始/终态
  - id: listen | label: LISTEN | group: 服务端 | role: fsm | detail: 服务端调用 listen() 监听端口，等待 SYN | badge: 被动等待
  - id: syn_sent | label: SYN_SENT | group: 客户端 | role: fsm | detail: 主动方发出 SYN，等待对端 SYN+ACK | badge: 建连中
  - id: syn_rcvd | label: SYN_RCVD | group: 服务端 | role: fsm | detail: 收到 SYN 并回复 SYN+ACK，驻留半连接队列 | badge: 半连接
  - id: estab | label: ESTABLISHED | group: 数据面 | role: fsm | detail: 全双工滑动窗口与拥塞控制正式双向收发数据 | badge: 稳态传输
  - id: time_wait | label: TIME_WAIT | group: 挥手面 | role: fsm | detail: 主动关闭方等待 2MSL（60s），吸收网络滞留旧分组 | badge: 2MSL 守护
edges:
  - from: closed | to: listen | verb: passive open | kind: sync
  - from: closed | to: syn_sent | verb: 发 SYN | kind: sync
  - from: listen | to: syn_rcvd | verb: 收 SYN 回 SYN+ACK | kind: sync
  - from: syn_sent | to: estab | verb: 收 SYN+ACK 回 ACK | kind: sync
  - from: syn_rcvd | to: estab | verb: 收最终 ACK | kind: sync
  - from: estab | to: time_wait | verb: 主动发 FIN→收 FIN 回 ACK | kind: async
  - from: time_wait | to: closed | verb: 2MSL 超时释放 | kind: fallback
steps:
  - title: 服务端监听 | active: closed,listen | edge: closed->listen | note: 服务端绑定端口并调用 listen()，准备接收新连接
  - title: 发起 SYN | active: closed,syn_sent | edge: closed->syn_sent | note: 客户端随机生成初始序列号 ISN=x，发出首个 SYN 报文
  - title: 服务端应答 | active: listen,syn_rcvd | edge: listen->syn_rcvd | note: 服务端分配半连接槽位，回复 SYN+ACK (seq=y, ack=x+1)
  - title: 双向就绪 | active: syn_sent,syn_rcvd,estab | edge: syn_sent->estab | note: 双方先后进入 ESTABLISHED，全双工字节流正式开通
  - title: 2MSL 善后 | active: estab,time_wait,closed | edge: estab->time_wait | note: 主动关闭方经四次挥手进入 TIME_WAIT，等待 2MSL 后彻底释放端口
:::

:::kv id="rfc_numbers" span=4 panel="D · RFC 9293 常量" meta="Linux 内核实测值" title="线上排障必背 6 个关键数字"
- 最小 TCP 首部 | 20 Bytes | 含可选字段最大 60 Bytes | tone: neutral
- 以太网标准 MSS | 1,460 Bytes | 避免 IP 层分片丢包放大 | tone: accent
- 初始拥塞窗口 | IW = 10 MSS | RFC 6928，首轮可发 ~14.6 KB | tone: ok
- Linux 2MSL 时长 | 60 秒固定 | `TCP_TIMEWAIT_LEN` 硬编码 | tone: warn
- 半连接队列上限 | somaxconn | Linux ≥5.4 默认提升至 4096 | tone: neutral
- 最小重传超时 | RTO_MIN 200ms | 动态跟踪 SRTT + 4×RTTVAR | tone: neutral
:::

:::callout span=6 tone="info" title="SYN Flood 攻击与 SYN Cookie"
若攻击者伪造海量源 IP 只发第 1 包 `SYN` 却永不回第 3 包 `ACK`，服务端半连接队列（`SYN_RCVD`）会被瞬间打满。现代内核开启 `tcp_syncookies` 后，用加密哈希编码状态塞进 `seq=y`，零内存分配扛过洪峰。
:::

:::callout span=6 tone="warn" title="千万别盲目开启 tcp_tw_recycle！"
Linux 4.12 已彻底移除 `tcp_tw_recycle`：在 NAT 出口共享公网 IP 环境下，它会导致时间戳错乱直接丢弃正常用户的 SYN 包。高并发短连接应优先启用连接池复用（Keep-Alive）或 `tcp_tw_reuse`。
:::

:::topology id="tcp_teardown" kind="sequence" span=7 panel="E · 四次挥手时序" meta="全双工独立半关闭" title="四次挥手：为什么关闭比建立多一次？" caption="收到对方的 FIN 仅代表「对方不再发数据」，被动方仍可在 CLOSE_WAIT 期间把剩余响应发完"
nodes:
  - id: act | label: 主动关闭方 | role: entry
  - id: pas | label: 被动关闭方 | role: core
edges:
  - from: act | to: pas | verb: FIN, seq=u | kind: sync | note: 主动方 FIN_WAIT_1 | noteOn: from
  - from: pas | to: act | verb: ACK, ack=u+1 | kind: sync | note: 被动方进入 CLOSE_WAIT | noteOn: from
  - from: pas | to: act | verb: FIN, seq=w, ack=u+1 | kind: async | note: 被动方 LAST_ACK | noteOn: from
  - from: act | to: pas | verb: ACK, seq=u+1, ack=w+1 | kind: sync | note: 主动方 TIME_WAIT (2MSL) | noteOn: from
:::

:::compare span=5 panel="F · 控制标志位" meta="TCP Header Offset 13" title="6 大核心控制标志位速查"
columns: 标志位 | 核心语义 | 排障定位信号
- `SYN` | 同步初始序列号，发起建连 | 突增伴随 `SYN_RCVD` 堆积 → 查 SYN Flood 或防火墙丢包
- `ACK` | 确认已收到的字节序号 | 除首个 SYN 外，后续几乎所有报文均置 1
- `FIN` | 优雅宣告本端发送流结束 | 大量 `CLOSE_WAIT` 堆积 → 业务代码漏调 `socket.close()`
- `RST` | 异常强制重置，立刻拆毁连接 | 对端进程崩溃、端口未监听或负载均衡超时踢除
- `PSH` | 要求接收端内核立刻上推应用层 | 交互式 SSH / RPC 小包降低缓冲延迟
- `URG` | 紧急指针字段有效（现代极少用） | 早期 Telnet 中断信号，现代协议多改由应用层控制流实现
:::
