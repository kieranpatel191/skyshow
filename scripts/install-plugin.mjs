/**
 * Build and install the self-contained SkyShow Antigravity Sidebar Plugin into
 * `~/.gemini/config/plugins/skyshow/` (or `--dest <dir>` for isolated verification).
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { loadConfig } from '../src/core/config.mjs';
import { buildPluginRulesMarkdown } from '../src/plugin/rule-sync.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

function parseDest() {
  const idx = process.argv.indexOf('--dest');
  if (idx !== -1 && process.argv[idx + 1]) return path.resolve(process.argv[idx + 1]);
  return path.join(os.homedir(), '.gemini', 'config', 'plugins', 'skyshow');
}

const LOGO_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" width="128" height="128" fill="none">
  <rect x="14" y="14" width="100" height="100" rx="22" fill="#171614"/>
  <rect x="15.5" y="15.5" width="97" height="97" rx="20.5" stroke="#EFE8DC" stroke-opacity="0.22" stroke-width="3"/>
  <rect x="28" y="30" width="26" height="68" rx="6" fill="#EFE8DC" fill-opacity="0.16"/>
  <rect x="34" y="38" width="14" height="5" rx="2.5" fill="#E48B4E"/>
  <rect x="34" y="50" width="14" height="3.5" rx="1.75" fill="#EFE8DC" fill-opacity="0.65"/>
  <rect x="34" y="60" width="10" height="3.5" rx="1.75" fill="#EFE8DC" fill-opacity="0.45"/>
  <rect x="62" y="30" width="38" height="68" rx="8" fill="#FBF8F2"/>
  <path d="M70 74 C76 54, 84 62, 92 44" stroke="#B5531A" stroke-width="4.5" stroke-linecap="round"/>
  <circle cx="92" cy="44" r="4.5" fill="#1E3BA5"/>
  <line x1="70" y1="84" x2="92" y2="84" stroke="#171614" stroke-opacity="0.22" stroke-width="3" stroke-linecap="round"/>
</svg>
`;

function main() {
  // 1. Rebuild single-file MCP App shell fresh
  execFileSync(process.execPath, [path.join(ROOT, 'scripts', 'build-mcp-app.mjs')], { stdio: 'inherit' });

  const dest = parseDest();
  const runtimeDir = path.join(dest, 'runtime');
  fs.mkdirSync(dest, { recursive: true });

  // 2. Write plugin.json (strictly adhering to Antigravity allowed top-level fields)
  const pluginJson = {
    name: 'skyshow',
    displayName: 'SkyShow',
    description:
      '将复杂架构、方案决策、因果实验与代码库编译为高品味交互式可视化页面，原生运行于 Antigravity 右侧辅助栏、全局工作台与聊天内联卡，支持页内拍板批注一键发回 AI 与随时切换触发策略。',
    version: '2.0.0',
    logo: 'assets/logo.svg',
    suggestedPrompts: [
      '用 SkyShow 扫描当前项目，在侧边栏画出带真实源码跳转的交互架构图',
      '把我们正在讨论的方案整理成可拍板、可批注的交互决策树放到侧边栏',
      '打开 SkyShow 工作台，调整我的默认视觉气质与 AI 触发策略',
    ],
  };
  fs.writeFileSync(path.join(dest, 'plugin.json'), JSON.stringify(pluginJson, null, 2) + '\n', 'utf8');

  // 3. Write high-contrast square SVG logo
  fs.mkdirSync(path.join(dest, 'assets'), { recursive: true });
  fs.writeFileSync(path.join(dest, 'assets', 'logo.svg'), LOGO_SVG, 'utf8');

  // 4. Copy zero-runtime-dep engine into runtime/
  fs.rmSync(runtimeDir, { recursive: true, force: true });
  fs.mkdirSync(path.join(runtimeDir, 'dist'), { recursive: true });
  fs.cpSync(path.join(ROOT, 'bin'), path.join(runtimeDir, 'bin'), { recursive: true });
  fs.cpSync(path.join(ROOT, 'src'), path.join(runtimeDir, 'src'), { recursive: true });
  fs.cpSync(path.join(ROOT, 'examples'), path.join(runtimeDir, 'examples'), { recursive: true });
  fs.copyFileSync(path.join(ROOT, 'package.json'), path.join(runtimeDir, 'package.json'));
  fs.copyFileSync(path.join(ROOT, 'dist', 'app-shell.html'), path.join(runtimeDir, 'dist', 'app-shell.html'));

  // 5. Write resilient bash launcher resolving Node >=20 cleanly under macOS GUI PATH
  const binDir = path.join(dest, 'bin');
  fs.mkdirSync(binDir, { recursive: true });
  const launcherPath = path.join(binDir, 'skyshow-mcp');
  const nodeFallback = process.execPath;
  const launcher = `#!/usr/bin/env bash
set -euo pipefail
SCRIPT_DIR="$(cd "$(dirname "\${BASH_SOURCE[0]}")" && pwd)"
PLUGIN_ROOT="$(cd "\${SCRIPT_DIR}/.." && pwd)"
NODE_BIN="$(command -v node || true)"
if [[ -z "\${NODE_BIN}" ]]; then
  for cand in "${nodeFallback}" /opt/homebrew/bin/node /usr/local/bin/node; do
    if [[ -x "\${cand}" ]]; then NODE_BIN="\${cand}"; break; fi
  done
fi
exec "\${NODE_BIN}" "\${PLUGIN_ROOT}/runtime/bin/skyshow.mjs" mcp "$@"
`;
  fs.writeFileSync(launcherPath, launcher, { mode: 0o755 });

  // 6. Write mcp_config.json (namespaced server key "skyshow", uses ${PLUGIN_ROOT} and ${PLUGIN_DATA})
  const mcpConfig = {
    mcpServers: {
      skyshow: {
        command: 'bash',
        args: [
          '${PLUGIN_ROOT}/bin/skyshow-mcp',
          '--data_dir=${PLUGIN_DATA}',
          '--rules_path=${PLUGIN_ROOT}/rules/AGENTS.md',
          '--seed-examples',
        ],
      },
    },
  };
  fs.writeFileSync(path.join(dest, 'mcp_config.json'), JSON.stringify(mcpConfig, null, 2) + '\n', 'utf8');

  // 7. Write rules/AGENTS.md honoring current triggerPolicy (default: proactive)
  const cfg = loadConfig();
  const rulesDir = path.join(dest, 'rules');
  fs.mkdirSync(rulesDir, { recursive: true });
  fs.writeFileSync(path.join(rulesDir, 'AGENTS.md'), buildPluginRulesMarkdown(cfg.triggerPolicy || 'proactive'), 'utf8');

  // 8. Copy on-demand Skill manual & DSL cheatsheet into skills/skyshow/
  const skillDest = path.join(dest, 'skills', 'skyshow');
  fs.rmSync(skillDest, { recursive: true, force: true });
  fs.cpSync(path.join(ROOT, 'skill'), skillDest, { recursive: true });

  console.log(
    JSON.stringify(
      {
        ok: true,
        installedDir: dest,
        triggerPolicy: cfg.triggerPolicy || 'proactive',
        appShellBytes: fs.statSync(path.join(runtimeDir, 'dist', 'app-shell.html')).size,
      },
      null,
      2
    )
  );
}

main();
