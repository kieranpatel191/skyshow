---
title: 定时发送能力 · 高保真原型、调用链 Diff 与双向决策树
subtitle: 先点一下带标注钉的真实撰写原型，再点调用链直跳语法高亮 Diff 代码与可改 SQL；选完 3 项决策一键回传 AI 动工
mode: plan
register: editorial
theme: light
author: 产品与架构协同
tags: 写信原型, 调用链跳转, 双向回传
---

:::verdict
lead: **新增「定时发送」完全不改动现有即时发送主链路，通过独立定时表 + CAS 原子扫描器零风险落地。**
highlight: 改动范围 +4 新文件 / ~3 旧文件 · 3 项决策待拍板 · 支持行级代码批注
takeaways:
  - 撰写界面保留原有主发送手感，仅在右侧增加 3 项高频预设浮层，零学习成本
  - 后台扫描器采用数据库行级 CAS 抢占，多实例并发部署也绝不重复发送同一条消息
  - 点击下方调用链任意 `@ file:line` 可直接展开并跳到对应语法高亮 Diff 代码块
:::

:::metrics
- label: 新增 / 改动文件 | value: +4 / ~3 | note: 严格隔离在 scheduled 模块内 | tone: accent
- label: 主链路回归风险 | value: 极低 | note: 零触碰即时发送与历史草稿表 | tone: ok
- label: 定时投递精度 | value: ±15s | note: 扫描间隔 15 秒，支持按需调密 | tone: neutral
- label: 待拍板决策 | value: 3 项 | note: 时区 / 重试策略 / 单用户配额 | tone: warn
:::

:::mockup id="composer_mock" device="desktop" frame="composer" span=7 panel="A · 真实写信原型" meta="带标注钉 · 3 态可切换" title="撰写区、定时浮层与待发队列原型" windowTitle="PostBox · 消息撰写与定时排期" caption="点击右上角 3 个状态切换标签，直接点击浮层选项与按钮体验手感"
state: 撰写与设时
to: 产品与架构评审组 (12 人)
subject: Q3 支付容灾复盘与下季度排期确认
body: 各位好，附件是本次双活压测的实证数据与 RPO=0 核账记录，请周三例会前过目……
menu: *明天上午 09:00::推荐 · 本地时间 | 下周一上午 09:30::工作日开场 | 自定义日期与时刻…::精确到分钟
actions: 设定明早 9:00 发送 | 立即发送 | 存为草稿
pin: 1 | 主发送键右侧拆分轻浮层 | 不改变原有即时发送肌肉记忆，展开仅呈现 3 个高频预设
pin: 2 | 底部自动显示绝对本地时区 | 内部统一换算 UTC 落库，消除跨时区出差与夏令时歧义

state: 待发队列
to: 待发箱 · 共 2 条已排期消息
subject: 发出前随时可提前发送、改期或撤回草稿
- label: Q3 支付容灾复盘纪要 · 明早 09:00 发出 | value: 11 小时后 | tone: ok
- label: 客户续约提醒 · 周五 14:00 发出 | value: 3 天后 | tone: neutral
actions: 提前立即发出 | 修改时间 | 撤回至草稿
pin: 1 | CAS 原子撤回保护 | 若撤回瞬间已被扫描器抢占为 sending，诚实提示“正在发出”

state: 失败兜底态
to: 异常提醒 · 1 条消息未能发出
subject: 绝不静默丢弃，自动交还用户控制权
- label: 客户续约提醒 · 上游邮件网关 504 超时 | value: 已指数重试 3 次 | tone: warn
actions: 立即重试一次 | 转回草稿编辑
pin: 1 | 幂等键防重发 | 网关重发携带 scheduled_messages.id，即使进程崩溃重启也不重发
:::

:::tree id="plan_files" span=5 panel="B · 改动影响面" meta="+4 新增 / ~3 修改" title="精确改动文件清单"
ui/ | 前端撰写与待发列表
  Composer.tsx | 挂载定时拆分按钮 | badge: ~ 修改
  SendLaterMenu.tsx | 3 项高频预设浮层 | badge: + 新增
  ScheduledList.tsx | 倒计时队列与失败兜底卡 | badge: + 新增
server/scheduled/ | 独立定时域（零污染主链路）
  routes.ts | 创建 / 改期 / CAS 取消接口 | badge: + 新增
  worker.ts | 15s CAS 抢占扫描器 + 削峰 | badge: + 新增
  quota.ts | 单用户 pending 上限守卫 | badge: + 新增
db/migrations/ | 增量迁移（零锁表）
  042_scheduled.sql | 新增 scheduled_messages 表 | badge: ~ 新增索引
:::

:::callout span=12 tone="ok" title="隔离边界承诺"
本次开发 **严禁修改** 普通即时发送接口 (`sendNow`)、历史草稿表结构与第三方邮件网关 SDK；任何时刻关掉特性开关即可 0 秒回滚。
:::

:::plan id="scheduled_send_plan" span=12 panel="C · 方案决策树" meta="点击调用链直跳 Diff · 悬停代码行可批注" title="实施方案树（Why › What › How › Where）" why="用户希望在深夜写完消息后，设定次日早上 9:00 自动发出，且发送前随时可以取消或改期。" files="+4 ~3"
- [what] 撰写框底部新增「定时发送」下拉入口，不改变默认即时发送手感 | tag: 行为 1
  exhibit: calls
    ~ <Composer/> @ ui/Composer.tsx:42
      + <SendLaterMenu presets={3}/> @ ui/SendLaterMenu.tsx:1
      + POST /api/scheduled → createScheduledMessage(req) @ server/scheduled/routes.ts:18
        + assertUserQuota(req.userId) @ server/scheduled/quota.ts:12
        + db.scheduled.insert(row) @ server/scheduled/routes.ts:18
  - [how] 点击「定时发送」只写入独立定时队列表，绝不触发实时投递通道 | ref: server/scheduled/routes.ts:18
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
    ask: timezone_rule | 用户跨时区出差时，已设定的定时消息按哪个时区发出？ | options: 按设定当下换算为绝对 UTC 时间（推荐，不因飞行漂移） ; 始终跟随设备当前本地时区 | default: 0
  - [where] server/scheduled/routes.ts:18 · createScheduledMessage() 与原子取消 | ref: server/scheduled/routes.ts:18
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
      ~   // CAS 条件防竞态：仅 pending 态允许取消
      +   const updated = await db.exec(
      +     "UPDATE scheduled_messages SET status = 'canceled' WHERE id = ? AND user_id = ? AND status = 'pending'",
      +     [id, userId]
      +   );
      +   if (updated.changes === 0) throw new ConflictError('消息已在投递中，无法撤回');
      + }
- [what] 到点自动投递，并在发生临时网络故障时优雅重试与兜底 | tag: 行为 2
  exhibit: calls
    + scheduleTick(15_000ms) @ server/scheduled/worker.ts:41
      + claimDueJobs(nowUtc, batch=200) @ server/scheduled/worker.ts:41
      ~ gateway.send(msg, { idempotencyKey: msg.id }) @ server/scheduled/worker.ts:41
  - [how] 后台每 15 秒扫描到期任务，使用行级 CAS 原子将状态置为 sending 防止多实例重复发送 | ref: server/scheduled/worker.ts:41
    ask: retry_policy | 定时任务到点投递失败时如何处理？ | options: 指数退避重试 3 次，仍失败则通知用户并转回草稿 (推荐) ; 失败一次立刻通知用户手动处理 ; 持续重试 24 小时直到成功 | default: 0
  - [where] server/scheduled/worker.ts:41 · claimDueJobs() 原子抢占 | ref: server/scheduled/worker.ts:41
    exhibit: code | sql | server/scheduled/worker.ts:41
      -- 多 Worker 并发安全：单条原子抢占，绝不重复吐出同一条消息
      + UPDATE scheduled_messages
      + SET status = 'sending', updated_at = :now
      + WHERE id IN (
      +   SELECT id FROM scheduled_messages
      +   WHERE status = 'pending' AND send_at_utc <= :now
      +   ORDER BY send_at_utc ASC LIMIT 200
      + )
      + RETURNING *;
- [what] 单用户同时可保留的待发定时消息设置合理上限，防止滥用 | tag: 行为 3
  - [how] 写入前校验 pending 状态计数，超限时给出清晰引导而非模糊报错 | ref: server/scheduled/quota.ts:12
    ask: max_pending | 单用户同时最多允许排期多少条待发消息？ | options: 50 条（兼顾高频运营与队列健康，推荐） ; 20 条（极简克制） ; 200 条（重度自动化场景） | default: 0
  - [where] server/scheduled/quota.ts:12 · assertUserQuota() | ref: server/scheduled/quota.ts:12
    exhibit: code | ts | server/scheduled/quota.ts:12
      + export async function assertUserQuota(userId: string, limit = 50) {
      +   const count = await db.scheduled.count({ userId, status: 'pending' });
      +   if (count >= limit) throw new QuotaError(`待发定时消息已达上限（${limit} 条）`);
      + }
- [scope] 本次严格不改动：普通即时发送通道、历史草稿表结构、第三方邮件网关 SDK
:::

:::cases id="edge_cases" span=12 panel="D · 脏场景属性测试" meta="上线前必过 4 关" title="4 类必须兜住的真实脏场景边界" caption="上线前直接转成自动化属性测试，杜绝边缘事故"
- title: 跨国飞行与夏令时跳变 | metric: UTC 锚定 | tone: ok | symptom: 设定后飞往另一时区或遭遇夏令时切换，容易误发早/晚 1 小时。 | action: 落库统一存绝对 UTC 时间戳，前端按当前时区清晰标注“当地时间”
- title: 定时前 1 秒点击取消 | metric: CAS 原子互斥 | tone: accent | symptom: 用户点取消的同一毫秒，后台扫描器刚好捞到该任务。 | action: 取消接口执行 `WHERE status='pending'`，若已被抢占则诚实反馈“正在发出”
- title: Worker 进程发出后崩溃 | metric: 幂等键保护 | tone: warn | symptom: 邮件已交给上游网关但进程还没来得及把状态改回 `sent` 就重启。 | action: 投递请求携带 `scheduled_messages.id` 作为网关幂等键，重启重跑不重发
- title: 整点 09:00 万人并发洪峰 | metric: 分批削峰 | tone: neutral | symptom: 80% 用户都选“明早 9:00”，整点瞬间打爆邮件网关限流。 | action: 扫描器按每批 200 条平滑吐出，并做 0–8 秒均匀微抖动削峰
:::
