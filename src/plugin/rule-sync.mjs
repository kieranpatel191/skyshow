/**
 * SkyShow Antigravity Plugin Rule Generator & Live Trigger-Policy Sync.
 * Keeps ~/.gemini/config/plugins/skyshow/rules/AGENTS.md strictly synced with
 * the user's backend setting (`proactive` vs `explicit`) with zero manual editing.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';

export function buildPluginRulesMarkdown(triggerPolicy = 'proactive') {
  const isProactive = triggerPolicy !== 'explicit';
  if (isProactive) {
    return `# SkyShow 侧边栏可视化路由契约（当前策略：安静主动直出）

- **默认侧边栏直出（绝不退化为手写 Mermaid / ASCII）**：
  - 只要用户提到「用 SkyShow 展示 / 画架构 / 拆链路结构 / 做可视化」，或当你需要解释复杂系统架构、协议状态机、调用链、带拍板项的技术方案、多参数因果权衡时，**统一调用 MCP 服务 \`skyshow_skyshow\` 下唯一的侧边栏驱动工具 \`skyshow_compile\`**（写语义稿传 \`manuscript\`，扫描代码库传 \`repoPath\`，打开偏好/历史页传 \`tab\`）——这样无论连续刷新多少次，都会原地驱动同一个 **SkyShow** 侧边栏画布。
  - 严禁把“用 SkyShow 帮我展示 XX”误解为拿 SkyShow 举例并手写 Mermaid/纯文字塞在主会话里；也**不要**把常规可视化改调 \`skyshow_render_inline\`（仅当用户明确说“直接嵌在聊天里看个小图”时才用内联工具）。
- **克制边界**：1–3 句简短问答、纯改代码、查终端输出或普通小表格直接文本回复，不强行弹窗。
- **按需查语法、省 Token**：首次编写 \`.skyshow.md\` 语义稿前，先按需读取内置 \`skyshow\` Skill 并调用 \`skyshow_skyshow\` 的 \`skyshow_get_preferences\` 遵循用户偏好与品味笔记；严禁手写冗长裸 HTML/SVG。
- **动态切换**：用户可在 SkyShow 侧边栏「偏好」中随时改回「仅唤醒词触发」，或调用 \`skyshow_set_preferences({ triggerPolicy: "explicit" })\`。
`;
  }
  return `# SkyShow 侧边栏可视化路由契约（当前策略：仅唤醒词触发）

- **唤醒词触发（走侧边栏直出）**：仅当用户明确提到「用 SkyShow」「画个交互图」「做成可视化 / 幻灯片 / 实验沙盒」「在侧边栏展示」时，统一调用 MCP 服务 \`skyshow_skyshow\` 下的侧边栏驱动工具 \`skyshow_compile\`（语义稿传 \`manuscript\`，扫描仓库传 \`repoPath\`）在右侧辅助栏呈现交互画布，**不要退化为手写 Mermaid 或纯文字**；日常问答保持纯文本不主动弹窗。
- **按需查语法、省 Token**：触发后先按需读取内置 \`skyshow\` Skill 并调用 \`skyshow_get_preferences\` 遵循用户偏好与品味笔记；仅当用户明确要求“内联嵌在聊天里”时才用 \`skyshow_render_inline\`。
- **动态切换**：用户可在 SkyShow 侧边栏「偏好」中随时改回「安静主动直出」，或调用 \`skyshow_set_preferences({ triggerPolicy: "proactive" })\`。
`;
}

export function resolvePluginRulesPath() {
  if (process.env.SKYSHOW_PLUGIN_RULES_PATH) {
    return path.resolve(process.env.SKYSHOW_PLUGIN_RULES_PATH);
  }
  // Never touch global ~/.gemini during isolated temp-dir unit/E2E tests
  if (process.env.SKYSHOW_HOME) {
    return null;
  }
  const defaultPath = path.join(os.homedir(), '.gemini', 'config', 'plugins', 'skyshow', 'rules', 'AGENTS.md');
  return fs.existsSync(path.dirname(defaultPath)) ? defaultPath : null;
}

export function syncPluginRulesIfInstalled(triggerPolicy = 'proactive') {
  const target = resolvePluginRulesPath();
  if (!target) return { synced: false, path: null };
  try {
    fs.mkdirSync(path.dirname(target), { recursive: true });
    const tmp = `${target}.tmp.${process.pid}.${crypto.randomBytes(3).toString('hex')}`;
    fs.writeFileSync(tmp, buildPluginRulesMarkdown(triggerPolicy), 'utf8');
    try {
      fs.renameSync(tmp, target);
    } catch (err) {
      if (err && (err.code === 'EPERM' || err.code === 'EBUSY' || err.code === 'EACCES')) {
        fs.copyFileSync(tmp, target);
        fs.rmSync(tmp, { force: true });
      } else {
        throw err;
      }
    }
    return { synced: true, path: target, triggerPolicy };
  } catch {
    return { synced: false, path: target };
  }
}
