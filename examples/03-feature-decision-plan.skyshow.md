---
title: 定时发送能力 · 高保真原型与双向决策方案树
subtitle: 先点一下可交互原型确认手感，再按「概览 / 标准 / 全部」逐层钻取到代码与 SQL；选完方案直接一键回传 AI 动工
mode: plan
register: editorial
theme: light
author: 产品与架构协同
tags: 交互原型, 决策方案树, 双向回传
---

:::verdict
lead: **新增「定时发送」完全不改动现有即时发送主链路，通过独立定时表 + CAS 原子扫描器零风险落地。**
highlight: 改动范围 +4 新文件 / ~3 旧文件 · 3 项关键决策待拍板
takeaways:
  - 撰写界面保留原有主发送手感，仅在右侧增加轻盈预设下拉，零学习成本
  - 后台扫描器采用数据库行级 CAS 抢占，多实例并发部署也绝不重复发送同一条消息
  - 在本页直接点选 3 项决策、可微调 SQL 字段并写批注，点底栏「回传给 AI」即刻进入开发
:::

:::metrics
- label: 新增 / 改动文件 | value: +4 / ~3 | note: 严格隔离在 scheduled 模块内 | tone: accent
- label: 主链路回归风险 | value: 极低 | note: 零触碰即时发送与历史草稿表 | tone: ok
- label: 定时投递精度 | value: ±15s | note: 扫描间隔 15 秒，支持按需调密 | tone: neutral
- label: 待拍板决策 | value: 3 项 | note: 时区 / 重试策略 / 单用户配额 | tone: warn
:::

:::mockup id="composer_mock" device="desktop" title="交互界面预览：撰写区与待发队列（可直接点击切换状态）" windowTitle="PostBox · 消息撰写与定时排期" caption="点击右上角 3 个状态切换标签，提前验收真实界面流转，确认后再写一行代码"
state: 撰写与设时
headline: 新消息 · 项目季度复盘纪要
body: 正文撰写完成后，点击右侧「定时 ▾」仅展示 3 个高频预设，保持 ≤3 步极简直觉。
- label: 明天上午 09:00（本地时间） | value: 推荐预设 | tone: accent
- label: 下周一上午 09:30 | value: 工作日开场 | tone: neutral
- label: 自定义具体日期与时刻… | value: 精确到分钟 | tone: neutral
actions: 设定明早 9:00 发送 | 立即发送 | 存为草稿

state: 待发队列
headline: 已排期 2 条消息（发出前随时可改期或撤回）
body: 所有待发消息集中展示倒计时，用户无需翻找草稿箱。
- label: 项目季度复盘纪要 · 明早 09:00 发出 | value: 11 小时后 | tone: ok
- label: 客户续约提醒 · 周五 14:00 发出 | value: 3 天后 | tone: neutral
actions: 提前立即发出 | 修改时间 | 撤回至草稿

state: 失败兜底态
headline: 1 条定时消息因网关超时未能发出
body: 达到最大重试次数后绝不静默吞掉，自动以柔和琥珀色浮出并交还控制权。
- label: 客户续约提醒 · 原因：上游邮件网关 504 超时 | value: 已重试 3 次 | tone: warn
actions: 立即重试一次 | 转回草稿编辑
:::

:::plan id="scheduled_send_plan" title="实施方案树（Why › What › How › Where）" why="用户希望在深夜写完消息后，设定次日早上 9:00 自动发出，且发送前随时可以取消或改期。" files="+4 ~3"
- [what] 撰写框底部新增「定时发送」下拉入口，不改变默认即时发送手感 | tag: 行为 1
  exhibit: mock | 撰写框右下角保留主按钮 [立即发送]，右侧紧邻极简下拉 [定时 ▾]：展开仅显示 3 个高频预设（明早 9:00 / 周一上午 / 自定义时间），符合 ≤3 步直觉。
  - [how] 点击「定时发送」只写入定时队列表，绝不调用实时投递通道 | ref: server/scheduled/routes.ts:18
    exhibit: schema | sql | CREATE TABLE scheduled_messages (\n  id TEXT PRIMARY KEY,\n  user_id TEXT NOT NULL,\n  payload_json TEXT NOT NULL,\n  send_at_utc INTEGER NOT NULL,\n  status TEXT NOT NULL DEFAULT 'pending',\n  retry_count INTEGER NOT NULL DEFAULT 0\n);
    ask: timezone_rule | 用户跨时区出差时，已设定的定时消息按哪个时区发出？ | options: 按设定当下换算为绝对 UTC 时间（推荐，不因飞行漂移） ; 始终跟随设备当前本地时区 | default: 0
  - [where] server/scheduled/routes.ts:18 · createScheduledMessage() | ref: server/scheduled/routes.ts:18
    exhibit: code | ts | export async function createScheduledMessage(req: CreateReq) {\n  assertFutureTime(req.sendAtUtc);\n  return db.scheduled.insert({ ...req, status: 'pending' });\n}
- [what] 到点自动投递，并在发生临时网络故障时优雅重试与兜底 | tag: 行为 2
  exhibit: mock | 待发送列表清晰展示剩余倒计时；若投递失败，卡片高亮柔和琥珀提示并提供「立即重试 / 转回草稿」两个动作。
  - [how] 后台每 15 秒扫描到期任务，使用 CAS 乐观锁将状态原子置为 sending 防止多实例重复发送 | ref: server/scheduled/worker.ts:41
    ask: retry_policy | 定时任务到点投递失败时如何处理？ | options: 指数退避重试 3 次，仍失败则通知用户并转回草稿 (推荐) ; 失败一次立刻通知用户手动处理 ; 持续重试 24 小时直到成功 | default: 0
  - [where] server/scheduled/worker.ts:41 · claimDueJobs() | ref: server/scheduled/worker.ts:41
    exhibit: code | ts | UPDATE scheduled_messages SET status = 'sending'\nWHERE status = 'pending' AND send_at_utc <= ?\nRETURNING *;
- [what] 单用户同时可保留的待发定时消息设置合理上限，防止滥用 | tag: 行为 3
  - [how] 写入前校验 pending 状态计数，超限时给出清晰引导而非模糊报错 | ref: server/scheduled/quota.ts:12
    ask: max_pending | 单用户同时最多允许排期多少条待发消息？ | options: 50 条（兼顾高频运营与队列健康，推荐） ; 20 条（极简克制） ; 200 条（重度自动化场景） | default: 0
- [scope] 本次严格不改动：普通即时发送通道、历史草稿表结构、第三方邮件网关 SDK
:::

:::cases id="edge_cases" title="4 类必须兜住的真实脏场景边界" caption="上线前直接转成自动化属性测试，杜绝边缘事故"
- title: 跨国飞行与夏令时跳变 | metric: UTC 锚定 | tone: ok | symptom: 设定后飞往另一时区或遭遇夏令时切换，容易误发早/晚 1 小时。 | action: 落库统一存绝对 UTC 时间戳，前端按当前时区清晰标注“当地时间”
- title: 定时前 1 秒点击取消 | metric: CAS 原子互斥 | tone: accent | symptom: 用户点取消的同一毫秒，后台扫描器刚好捞到该任务。 | action: 取消接口执行 `WHERE status='pending'`，若已被抢占则诚实反馈“正在发出”
- title: Worker 进程发出后崩溃 | metric: 幂等键保护 | tone: warn | symptom: 邮件已交给上游网关但进程还没来得及把状态改回 `sent` 就重启。 | action: 投递请求携带 `scheduled_messages.id` 作为网关幂等键，重启重跑不重发
- title: 整点 09:00 万人并发洪峰 | metric: 分批令牌桶 | tone: neutral | symptom: 80% 用户都选“明早 9:00”，整点瞬间打爆邮件网关限流。 | action: 扫描器按每批 200 条平滑吐出，并做 0–8 秒均匀微抖动削峰
:::
