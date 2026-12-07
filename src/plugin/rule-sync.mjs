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
    return `# SkyShow 可视化路由契约（当前策略：安静主动直出）

- **默认触发（安静主动直出）**：当需要解释复杂系统架构 / 协议流程 / 代码调用链、展示带拍板决策项的技术方案、演示多参数因果权衡，或交付结构化多页复盘时，**优先调用 \`skyshow_compile\`（或扫描仓库用 \`skyshow_scan_repo\`）直接在右侧辅助栏呈现交互可视化**，替代大段纯文本堆砌或粗糙 ASCII 图；轻量单图（单条曲线/小型对比/快速拍板）可调用 \`skyshow_render_inline\` 内联展示。
- **克制边界（绝不滥用）**：1–3 句简短问答、纯改代码、查终端输出或普通 Markdown 小表格即可说清的内容，直接文本回复，不要强行弹窗。
- **按需查手册、省 Token**：首次编写 \`.skyshow.md\` 语义稿前，先按需读取本插件内置的 \`skyshow\` Skill（\`SKILL.md\` 与语法速查）并调用 \`skyshow_get_preferences\` 遵循用户视觉气质与品味笔记；严禁手写冗长裸 HTML/SVG。
- **切换方式**：用户可在 SkyShow 侧边栏「偏好」中随时改回「仅唤醒词触发」，或直接口头要求切换（调用 \`skyshow_set_preferences({ triggerPolicy: "explicit" })\`）。
`;
  }
  return `# SkyShow 可视化路由契约（当前策略：仅唤醒词触发）

- **触发边界（仅唤醒词触发）**：仅当用户明确提到「用 SkyShow」「画个交互图」「做成可视化页面 / 幻灯片 / 实验沙盒」「在侧边栏展示」等明确请求时，才调用 \`skyshow_compile\` / \`skyshow_scan_repo\` / \`skyshow_render_inline\`；日常问答与常规方案讨论保持纯文本回复，不主动弹窗。
- **按需查手册、省 Token**：触发后先按需读取本插件内置的 \`skyshow\` Skill 并调用 \`skyshow_get_preferences\` 遵循用户偏好与品味笔记；用精简 \`.skyshow.md\` 语义稿交给编译器，严禁手写冗长裸 HTML/SVG。
- **切换方式**：用户可在 SkyShow 侧边栏「偏好」中随时改回「安静主动直出」，或调用 \`skyshow_set_preferences({ triggerPolicy: "proactive" })\`。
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
    fs.renameSync(tmp, target);
    return { synced: true, path: target, triggerPolicy };
  } catch {
    return { synced: false, path: target };
  }
}
