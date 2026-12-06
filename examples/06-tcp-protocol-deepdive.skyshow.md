---
title: TCP 为什么偏要三次握手、四次挥手？
subtitle: 别死背八股文。试着点一下图上的「假如第 3 个包丢了」和「为什么不能只要两次」，一页看透这套跑了四十年的可靠性设计究竟在防什么
mode: explainer
register: press
theme: light
author: 网络协议精装手记
tags: 典藏专刊, RFC 9293, 丢包推演
---

:::verdict
lead: **TCP 的所有弯弯绕绕只为干成一件事：在会丢包、会乱序、会重复送达的不可靠 IP 网络上，给双方铺出一条像水管一样严丝合缝的双向字节流。**
highlight: 试着点下方「⚡ 假如第 3 包 ACK 丢了？」看协议怎么自救
takeaways:
  - 三次握手不是多此一举，而是双方各自确认「我发得出、你收得到，你发得出、我也收得到」的数学最少轮次
  - 四次挥手是因为全双工各自独立关闭：收到对方的 FIN 只说明对方话说完了，自己手里可能还有半截响应没发完
  - 主动关闭方非要在 `TIME_WAIT` 等满 2MSL（60 秒），既是为了防最后一个 ACK 丢了能重传，也是等网络里游荡的旧包彻底散干净
:::

:::metrics
- label: 建连往返开销 | value: 1.5 RTT | note: 第 3 包 ACK 可直接捎带首个请求 | tone: accent
- label: 单包净荷上限 | value: 1,460 B | note: 1500B 以太网帧扣掉 40B IP+TCP 头 | tone: neutral
- label: 完整状态数 | value: 11 态 | note: RFC 9293 覆盖建连、传输与半关闭 | tone: ok
- label: TIME_WAIT 等待 | value: 2 MSL | note: Linux 默认 60 秒，防旧连接幽灵包 | tone: warn
:::

:::topology id="tcp_handshake" kind="sequence" span=8 panel="三次握手" meta="RFC 9293 §3.5 · 1 RTT" title="三次握手：两边怎么对表，才能放心开始传数据？" caption="点一下上方「试试如果」，看看第 3 个包真的在半路丢了会发生什么"
nodes:
  - id: cli | label: Client 主动建连方 | role: entry
  - id: srv | label: Server 被动监听方 | role: core
edges:
  - from: cli | to: srv | verb: SYN, seq=x | kind: sync | note: 服务端 LISTEN → SYN_RCVD | noteOn: to
  - from: srv | to: cli | verb: SYN+ACK, seq=y, ack=x+1 | kind: sync | note: 客户端 SYN_SENT → ESTABLISHED | noteOn: to
  - from: cli | to: srv | verb: ACK, seq=x+1, ack=y+1 | kind: sync | note: 服务端进入 ESTABLISHED | noteOn: to
scenarios:
  - title: 正常三次握手 | active: cli,srv | edges: cli->srv,srv->cli | tone: ok | note: 来回 1.5 个 RTT，双方交换了各自的初始序列号（ISN），并且双向收发能力全部验通。
  - title: ⚡ 假如第 3 包 ACK 丢了？ | fault: srv | active: cli,srv | edges: srv->cli | tone: warn | note: 此时客户端已经以为连上了（ESTABLISHED），服务端却还卡在 SYN_RCVD。两种自救：要么客户端直接发出首个带 ACK 的数据包顺手救活服务端，要么服务端超时重发第 2 包 SYN+ACK。
  - title: ⚡ 为什么不能只要 2 次？ | fault: srv | active: cli,srv | edges: cli->srv | tone: danger | note: 假如网络里堵了一个 10 秒前过期的老 SYN 包突然溜到服务端：只有 2 次握手的话，服务端回完包就白白开辟内存死等，客户端早就关掉了——资源会被幽灵连接吃光。
:::

:::kv id="why_three" span=4 panel="轮次证明" meta="为什么不是 2 次也不是 4 次" title="一次看懂握手轮次的底线"
- 1 次握手 | 不成立 | 发完根本不知道对面活没活着 | tone: danger
- 2 次握手 | 会漏内存 | 滞后的旧 SYN 会让服务端白开连接 | tone: warn
- 3 次握手 | 刚好最优 | 双向序列号与收发能力全部验闭环 | tone: ok
- 4 次握手 | 白多半趟 | 服务端完全能把 SYN 和 ACK 拼进同一包 | tone: neutral
:::

:::topology id="tcp_fsm" kind="state-machine" span=8 panel="状态机演练" meta="平面无交叉 · 支持路径探针" title="一个连接从生到死，真正会走过哪几个关键状态？" caption="按「回放」完整走一遍，或者点「路径探针」先后点 CLOSED 和 TIME_WAIT 追踪最短路径"
nodes:
  - id: closed | label: CLOSED | group: 起点 | role: fsm | detail: 初始无连接状态，释放全部连接控制块内存 | badge: 初始/终态
  - id: listen | label: LISTEN | group: 服务端 | role: fsm | detail: 服务端绑定端口并调用 listen()，安静等 SYN 上门 | badge: 等待来电
  - id: syn_sent | label: SYN_SENT | group: 客户端 | role: fsm | detail: 主动方刚发出 SYN，正等对面回 SYN+ACK | badge: 拨号中
  - id: syn_rcvd | label: SYN_RCVD | group: 服务端 | role: fsm | detail: 收到 SYN 回了 SYN+ACK，暂存在半连接队列里 | badge: 半连接
  - id: estab | label: ESTABLISHED | group: 数据面 | role: fsm | detail: 滑动窗口和拥塞控制全开，全双工高速收发数据 | badge: 稳态通话
  - id: time_wait | label: TIME_WAIT | group: 挥手面 | role: fsm | detail: 主动关闭方默默等满 2MSL（60s），吸收网络滞留旧包 | badge: 2MSL 守夜
edges:
  - from: closed | to: listen | verb: passive open | kind: sync
  - from: closed | to: syn_sent | verb: 发 SYN | kind: sync
  - from: listen | to: syn_rcvd | verb: 收 SYN 回 SYN+ACK | kind: sync
  - from: syn_sent | to: estab | verb: 收 SYN+ACK 回 ACK | kind: sync
  - from: syn_rcvd | to: estab | verb: 收最终 ACK | kind: sync
  - from: estab | to: time_wait | verb: 主动发 FIN→收 FIN 回 ACK | kind: async
  - from: time_wait | to: closed | verb: 2MSL 超时释放 | kind: fallback
scenarios:
  - title: 客户端拨号路径 | active: closed,syn_sent,estab | edges: closed->syn_sent,syn_sent->estab | tone: ok | note: 客户端从 CLOSED 发 SYN 进入 SYN_SENT，收到 SYN+ACK 立刻进入 ESTABLISHED，只花 1 RTT 就能发出第一字节业务数据。
  - title: ⚡ 半连接打满（SYN Flood） | fault: syn_rcvd | active: listen,syn_rcvd | edges: listen->syn_rcvd | tone: danger | note: 攻击者伪造海量 IP 只发 SYN 绝不回第 3 包，把 SYN_RCVD 队列塞满。开启 tcp_syncookies 后内核用哈希编码进序列号，不占内存直接扛过攻击。
  - title: ⚡ 主动关闭守 60 秒 | active: estab,time_wait,closed | edges: estab->time_wait,time_wait->closed | tone: warn | note: 谁先说“我挂了”（主动发 FIN），谁就要进 TIME_WAIT 守 2MSL——所以高并发网关尽量让客户端主动关连接，或用 Keep-Alive 连接池复用。
steps:
  - title: 服务端监听 | active: closed,listen | edge: closed->listen | note: 服务端绑定端口进入 LISTEN，等待连接到来
  - title: 发起 SYN | active: closed,syn_sent | edge: closed->syn_sent | note: 客户端随机挑选初始序列号 ISN=x，发出首个 SYN
  - title: 服务端应答 | active: listen,syn_rcvd | edge: listen->syn_rcvd | note: 服务端登记半连接槽位，回复 SYN+ACK (seq=y, ack=x+1)
  - title: 双向就绪 | active: syn_sent,syn_rcvd,estab | edge: syn_sent->estab | note: 两边先后进入 ESTABLISHED，全双工字节流正式接通
  - title: 2MSL 善后 | active: estab,time_wait,closed | edge: estab->time_wait | note: 主动关闭方经四次挥手进入 TIME_WAIT，等满 2MSL 后才彻底释放端口
:::

:::kv id="rfc_numbers" span=4 panel="内核实测数" meta="线上排障常查" title="真正排障时最常翻的 6 个数"
- 最小 TCP 头 | 20 Bytes | 带时间戳等选项最多 60 Bytes | tone: neutral
- 以太网 MSS | 1,460 Bytes | 刚好不触发 IP 层分片丢包放大 | tone: accent
- 初始拥塞窗 | IW = 10 MSS | RFC 6928，首轮就能吐出 ~14.6 KB | tone: ok
- Linux 2MSL | 60 秒硬编码 | `TCP_TIMEWAIT_LEN` 默认不动 | tone: warn
- 半连接上限 | somaxconn | Linux ≥5.4 默认抬高到 4096 | tone: neutral
- 最小重传窗 | RTO_MIN 200ms | 随实际往返波动动态伸缩 | tone: neutral
:::

:::callout span=6 tone="info" title="遇到 SYN Flood 为什么 SYN Cookie 能零内存扛住？"
普通实现收到第 1 包 `SYN` 就得在内核里分配一块半连接状态；开启 `tcp_syncookies` 后，服务端干脆不存状态，而是把连接信息加盐哈希算成自己的初始序列号 `seq=y` 发出去——等正常客户端带着 `ack=y+1` 回来时当场反推验证，假包压根耗不动内存。
:::

:::callout span=6 tone="warn" title="排障老坑：千万别照旧博客去开 tcp_tw_recycle"
Linux 4.12 早就彻底删掉了 `tcp_tw_recycle`：在公司或运营商 NAT 共享同一个公网 IP 的环境里，不同手机的系统时间戳不一样，打开它会导致内核把正常用户的建连请求当成旧包直接丢弃。解决 `TIME_WAIT` 多，优先开长连接复用或 `tcp_tw_reuse`。
:::

:::topology id="tcp_teardown" kind="sequence" span=7 panel="四次挥手" meta="全双工独立半关闭" title="四次挥手：为什么挂电话比打电话多说一句？" caption="收到对方的 FIN 只代表「对方话说完了」，被动方手头如果还有半截响应没吐完，完全可以先回一句 ACK 再慢慢发完"
nodes:
  - id: act | label: 主动关闭方 | role: entry
  - id: pas | label: 被动关闭方 | role: core
edges:
  - from: act | to: pas | verb: FIN, seq=u | kind: sync | note: 主动方 FIN_WAIT_1 | noteOn: from
  - from: pas | to: act | verb: ACK, ack=u+1 | kind: sync | note: 被动方进入 CLOSE_WAIT | noteOn: from
  - from: pas | to: act | verb: FIN, seq=w, ack=u+1 | kind: async | note: 被动方 LAST_ACK | noteOn: from
  - from: act | to: pas | verb: ACK, seq=u+1, ack=w+1 | kind: sync | note: 主动方 TIME_WAIT (2MSL) | noteOn: from
:::

:::compare span=5 panel="首部控制位" meta="抓包排障对照" title="Wireshark 里最关键的 6 个标志位"
columns: 标志位 | 一句话含义 | 抓包看到大量出现说明什么
- `SYN` | 同步序列号，申请建连 | 突增且服务端堆满 `SYN_RCVD` → 查 SYN Flood 或回包被防火墙吞了
- `ACK` | 确认收到对方发来的字节 | 除第 1 包外几乎包都有；只发不收多半是链路单向丢包
- `FIN` | 礼貌宣告自己这边发完了 | 机器上堆满 `CLOSE_WAIT` → 多半是业务代码忘调 `socket.close()`
- `RST` | 直接掀桌强拆连接 | 进程崩了、端口压根没监听，或者负载均衡超时把长连接踢了
- `PSH` | 别攒缓冲区了，立刻交应用层 | SSH / RPC 这种实时交互小包降低卡顿
- `URG` | 夹带紧急字节（现代极少用） | 早期 Telnet 传 Ctrl+C 用的，现代协议基本都在应用层自己做
:::
