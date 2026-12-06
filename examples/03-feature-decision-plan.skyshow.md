---
title: 定时发送：先点一下原型感受手感，再拍板三个细节
subtitle: 深夜写完一封重要消息不想立刻打扰对方，又怕明天一忙忘了发——这个方案完全不动现有即时发送通道，点完原型里的操作可以直接跳到背后对应的改动代码
mode: plan
register: atelier
theme: light
author: 产品与研发评审
tags: 产品工作室, 可点写信原型, 调用链直跳 Diff
---

:::verdict
lead: **把定时发送彻底隔在独立数据表和定时扫描器里，不改现有即时发送的任何一行核心逻辑，上线零回归压力。**
highlight: 改动极克制：+4 新文件 / ~3 旧文件 · 在本页点完 3 个细节即可一键发回 AI 动手写代码
takeaways:
  - 撰写页保留原本顺手的「立即发送」，只在旁边轻轻拆出一个 3 项预设浮层，老用户零适应成本
  - 后台扫描器用数据库行级原子抢占（CAS），开十个实例也不会把同一条消息发两遍
  - 原型里点「设定明早 9:00 发送」会直接带你切到待发队列；点标注钉里的链接就能直跳对应高亮 Diff 代码
:::

:::metrics
- label: 改动范围 | value: +4 / ~3 | note: 干净隔离在 scheduled 目录内 | tone: accent
- label: 主链路风险 | value: 极低 | note: 零触碰现有即时发送与草稿表 | tone: ok
- label: 投递准时度 | value: ±15s | note: 15 秒扫一次，可按需调密 | tone: neutral
- label: 等你拍板 | value: 3 件事 | note: 时区处理 / 失败重试 / 单人上限 | tone: warn
:::

:::mockup id="composer_mock" device="desktop" frame="composer" span=7 panel="交互原型" meta="点击主按钮真实流转状态 · 标注钉直跳代码" title="先点几下，确认这个发送手感舒不舒服" windowTitle="PostBox · 消息撰写与定时排期" caption="点一下「设定明早 9:00 发送」体验真实流转到待发队列；点击下方标注钉里的「看背后代码 →」，直接跳到对应改动代码"
state: 撰写与设时
to: 产品与架构评审组 (12 人)
subject: Q3 容灾演练复盘与下季度排期
body: 各位好，附件是昨晚拔网线压测的完整数据与零丢账核对记录，周三例会前过目即可……
menu: *明天上午 09:00::推荐 · 本地时间 | 下周一上午 09:30::工作日开场 | 自定义具体日期与时刻…::精确到分钟
actions: 设定明早 9:00 发送->1 | 立即发送 | 存为草稿
pin: 1 | 不破坏原本的发送肌肉记忆 | 只在发送键旁拆出 3 个高频预设，平时不碍眼，深夜想定时两下就能设好 | server/scheduled/routes.ts:18
pin: 2 | 底部标清当地时刻，库里存绝对 UTC | 写信人一眼看懂几点发，飞到别的时区也不怕发早或发晚 | server/scheduled/routes.ts:18

state: 待发队列
to: 待发箱 · 2 条已排期
subject: 还没发出去之前，随时可以提前发、改时间或撤回草稿
- label: Q3 容灾演练复盘 · 明早 09:00 发出 | value: 11 小时后 | tone: ok
- label: 客户续约提醒 · 周五 14:00 发出 | value: 3 天后 | tone: neutral
actions: 撤回至草稿->0 | 提前立即发出 | 修改时间
pin: 1 | 撤回和扫描同时撞车怎么办？ | 取消接口用 CAS 条件锁住 `pending` 态，真撞上了就老实提示“正在发出” | server/scheduled/routes.ts:18

state: 失败兜底态
to: 异常提醒 · 1 条没能发出去
subject: 绝不悄悄吞掉失败，第一时间把控制权交回给用户
- label: 客户续约提醒 · 上游邮件网关 504 超时 | value: 已温和重试 3 次 | tone: warn
actions: 立即重试一次->1 | 转回草稿编辑->0
pin: 1 | 哪怕发完瞬间服务器重启也不重发 | 请求头自带消息 ID 作为网关幂等键，重跑安全 | server/scheduled/worker.ts:41
:::

:::tree id="plan_files" span=5 panel="改动地图" meta="+4 新建 / ~3 修改" title="只动这 7 个文件，边界干干净净"
ui/ | 前端撰写与待发列表
  Composer.tsx | 挂载定时拆分按钮 | badge: ~ 微调
  SendLaterMenu.tsx | 3 项高频预设浮层 | badge: + 新建
  ScheduledList.tsx | 倒计时队列与失败兜底卡 | badge: + 新建
server/scheduled/ | 独立定时域（不污染主链路）
  routes.ts | 创建 / 改期 / CAS 取消接口 | badge: + 新建
  worker.ts | 15 秒 CAS 抢占扫描 + 削峰 | badge: + 新建
  quota.ts | 单人待发上限保护 | badge: + 新建
db/migrations/ | 增量建表（不锁旧表）
  042_scheduled.sql | 新增 scheduled_messages 表 | badge: ~ 索引
:::

:::callout span=12 tone="ok" title="零污染承诺"
这次迭代**一行不改**普通即时发送接口（`sendNow`）、历史草稿表和第三方邮件 SDK；真遇到意外，关掉特性开关 0 秒回滚。
:::

:::plan id="scheduled_send_plan" span=12 panel="方案树与代码证据" meta="点击右侧路径直达 Diff · 鼠标悬停代码行可直接写批注" title="从行为到代码：逐层展开看细节，并拍板三个问题" why="深夜写完消息不想打扰对方，想设个明早 9 点自动发；发出去之前随时能反悔改期或撤回。" files="+4 ~3"
- [what] 撰写框右下角长出轻量「定时」下拉，不动原本的即时发送手感 | tag: 界面与写入
  exhibit: calls
    ~ <Composer/> @ ui/Composer.tsx:42
      + <SendLaterMenu presets={3}/> @ ui/SendLaterMenu.tsx:1
      + POST /api/scheduled → createScheduledMessage(req) @ server/scheduled/routes.ts:18
        + assertUserQuota(req.userId) @ server/scheduled/quota.ts:12
        + db.scheduled.insert(row) @ server/scheduled/routes.ts:18
  - [how] 点完定时只落独立的 `scheduled_messages` 表，彻底绕开实时发送通道 | ref: server/scheduled/routes.ts:18
    exhibit: schema | sql
      CREATE TABLE scheduled_messages (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        payload_json TEXT NOT NULL,
        send_at_utc INTEGER NOT NULL,
        status TEXT NOT NULL DEFAULT 'pending', -- pending | sending | sent | failed | canceled
        retry_count INTEGER NOT NULL DEFAULT 0,
        created_at INTEGER NOT NULL
      );
      CREATE INDEX idx_sched_due ON scheduled_messages (status, send_at_utc);
    ask: timezone_rule | 用户设完定时后跨时区出差，消息该按哪个时间发出？ | options: 按设定那一刻折算成绝对 UTC（推荐，不因坐飞机漂移） ; 始终跟着手机当前所在时区变 | default: 0
  - [where] server/scheduled/routes.ts:18 · 创建定时单与防竞态取消 | ref: server/scheduled/routes.ts:18
    exhibit: code | ts | server/scheduled/routes.ts:18
      + export async function createScheduledMessage(req: CreateReq) {
      +   assertFutureTime(req.sendAtUtc, /* minLeadSec */ 60);
      +   await assertUserQuota(req.userId);
      +   return db.scheduled.insert({
      +     id: crypto.randomUUID(),
      +     ...req,
      +     status: 'pending',
      +     retryCount: 0,
      +   });
      + }
      + export async function cancelScheduled(id: string, userId: string) {
      ~   // CAS 防竞态：只有还在 pending 里的消息才能撤回
      +   const updated = await db.exec(
      +     "UPDATE scheduled_messages SET status = 'canceled' WHERE id = ? AND user_id = ? AND status = 'pending'",
      +     [id, userId]
      +   );
      +   if (updated.changes === 0) throw new ConflictError('消息刚好开始发出了，来不及撤回');
      + }
- [what] 到点自动准时发出去，遇到上游抽风能温和重试并把控制权交还用户 | tag: 后台投递
  exhibit: calls
    + scheduleTick(15_000ms) @ server/scheduled/worker.ts:41
      + claimDueJobs(nowUtc, batch=200) @ server/scheduled/worker.ts:41
      ~ gateway.send(msg, { idempotencyKey: msg.id }) @ server/scheduled/worker.ts:41
  - [how] 后台每 15 秒捞一次到期消息，用单条 SQL 原子改状态为 `sending`，多台机器一起跑也绝不重发 | ref: server/scheduled/worker.ts:41
    ask: retry_policy | 到点投递时如果上游邮件网关临时超时，怎么处理最妥当？ | options: 指数退避悄悄重试 3 次，还不行再提醒用户并转回草稿（推荐） ; 失败一次立刻弹通知让用户手动点 ; 后台一直重试 24 小时直到成功 | default: 0
  - [where] server/scheduled/worker.ts:41 · 多实例并发安全的原子抢占 SQL | ref: server/scheduled/worker.ts:41
    exhibit: code | sql | server/scheduled/worker.ts:41
      -- 多 Worker 并发安全：单条原子抢占，绝不会把同一条消息发两遍
      + UPDATE scheduled_messages
      + SET status = 'sending', updated_at = :now
      + WHERE id IN (
      +   SELECT id FROM scheduled_messages
      +   WHERE status = 'pending' AND send_at_utc <= :now
      +   ORDER BY send_at_utc ASC LIMIT 200
      + )
      + RETURNING *;
- [what] 给每个用户设一个合理的待发条数上限，防误操作也防恶意刷队列 | tag: 配额保护
  - [how] 写入前先查一下该用户当前 pending 数量，超了直接给清晰人话提示 | ref: server/scheduled/quota.ts:12
    ask: max_pending | 单个用户同时最多能排期多少条待发消息？ | options: 50 条（日常与高频运营都够用，推荐） ; 20 条（保持极简） ; 200 条（照顾重度批量运营） | default: 0
  - [where] server/scheduled/quota.ts:12 · 配额校验 | ref: server/scheduled/quota.ts:12
    exhibit: code | ts | server/scheduled/quota.ts:12
      + export async function assertUserQuota(userId: string, limit = 50) {
      +   const count = await db.scheduled.count({ userId, status: 'pending' });
      +   if (count >= limit) throw new QuotaError(`待发定时消息已达上限（${limit} 条）`);
      + }
- [scope] 明确不碰的范围：普通即时发送通道、历史草稿表结构、第三方邮件网关 SDK
:::

:::cases id="edge_cases" span=12 panel="上线前兜底" meta="最容易出事故的 4 个边角" title="4 个写代码前就得先想透的真实脏场景" caption="这 4 条直接写成自动化测试，避免上线半夜被叫醒"
- title: 跨国飞行撞上夏令时 | metric: UTC 锚定 | tone: ok | symptom: 设好明早 9 点后飞去另一个时区，容易莫名早发或晚发一小时。 | action: 数据库只存绝对 UTC，界面按设备时区写清楚“当地时间”
- title: 发送前 1 秒点撤回 | metric: CAS 互斥 | tone: accent | symptom: 手指刚按撤回，后台扫描器刚好在同一毫秒把消息捞去发了。 | action: 取消 SQL 带 `WHERE status='pending'`，没抢到就诚实反馈“正在发出”
- title: 发完还没落状态就崩了 | metric: 幂等键兜底 | tone: warn | symptom: 邮件已经递给网关，进程还没来得及写 `sent` 就重启了。 | action: 投递带消息 ID 作网关幂等键，重启重跑也不会给收件人发两封
- title: 早 9 点整万人同时发 | metric: 分批削峰 | tone: neutral | symptom: 八成人都选了“明早 9:00”，整点瞬间把邮件网关打穿。 | action: 扫描器每批限 200 条，叠加 0–8 秒随机微抖动平滑吐出
:::
