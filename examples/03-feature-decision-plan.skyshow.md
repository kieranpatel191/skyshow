---
title: 定时发送能力 · 双向交互实施方案树
subtitle: 折叠即一分钟高管摘要，展开直达代码行与数据库表；直接在页面里拍板选项、修改 Schema 并一键回传 AI
mode: plan
register: editorial
theme: light
author: 产品与架构协同
tags: 决策方案树, 双向回传, RFC
---

:::verdict
lead: **新增「定时发送」不触碰现有即时发送主链路，通过独立定时任务表 + 幂等扫描器零风险落地。**
highlight: 预计改动 +4 新文件 / ~3 现有文件 · 含 3 项待拍板决策
takeaways:
  - 顶层完全按用户可感知的行为拆分，无需读代码即可判断方案是否符合直觉
  - 底部悬浮条实时汇总你的选择、Schema 编辑与页面批注，点击「确认并回传」即可驱动 AI 执行
:::

:::plan id="scheduled_send_plan" title="定时发送实施方案树（Why › What › How › Where）" why="用户希望在深夜写完消息后，设定次日早上 9:00 自动发出，且发送前随时可以取消或改期。" files="+4 ~3"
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
