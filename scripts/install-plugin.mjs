/**
 * Install the self-contained SkyShow Antigravity Sidebar Plugin into
 * `~/.gemini/config/plugins/skyshow/` (or `--dest <dir>` for isolated verification).
 *
 * Zero `npm install` required: ships with prebuilt single-file `dist/app-shell.html`.
 * Pass `--rebuild` when developing `src/mcp-app/shell.js` to re-bundle via esbuild.
 * Pass `--trigger proactive|explicit` to override initial AI trigger policy.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { loadConfig, saveConfig } from '../src/core/config.mjs';
import { buildPluginRulesMarkdown } from '../src/plugin/rule-sync.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const REPO_URL = 'https://github.com/kieranpatel191/skyshow';

function assertNodeVersion() {
  const major = Number(process.versions.node.split('.')[0]);
  if (!Number.isFinite(major) || major < 20) {
    console.error(`[skyshow] Node.js >= 20 is required (current: v${process.versions.node}).`);
    process.exit(1);
  }
}

function getArgValue(flag) {
  const idx = process.argv.indexOf(flag);
  if (idx !== -1 && process.argv[idx + 1] && !process.argv[idx + 1].startsWith('--')) {
    return process.argv[idx + 1];
  }
  const prefix = `${flag}=`;
  const eq = process.argv.find((a) => a.startsWith(prefix));
  return eq ? eq.slice(prefix.length) : null;
}

function parseDest() {
  const custom = getArgValue('--dest');
  if (custom) return path.resolve(custom);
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
  assertNodeVersion();

  const forceRebuild = process.argv.includes('--rebuild');
  const shellPath = path.join(ROOT, 'dist', 'app-shell.html');
  let appShellSource = 'prebuilt';

  // 1. Use prebuilt single-file MCP App shell by default (zero npm-install needed);
  //    rebuild via esbuild only if --rebuild is explicitly requested or dist/app-shell.html is missing.
  if (forceRebuild || !fs.existsSync(shellPath)) {
    execFileSync(process.execPath, [path.join(ROOT, 'scripts', 'build-mcp-app.mjs')], { stdio: 'inherit' });
    appShellSource = 'rebuilt';
  }

  const dest = parseDest();
  const runtimeDir = path.join(dest, 'runtime');
  fs.mkdirSync(dest, { recursive: true });

  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
  const version = pkg.version || '2.0.0';

  // 2. Write plugin.json (strictly adhering to Antigravity allowed top-level fields)
  const pluginJson = {
    name: 'skyshow',
    displayName: 'SkyShow',
    description:
      '将复杂架构、方案决策、因果实验与代码库编译为高品味交互式可视化页面，原生运行于 Antigravity 右侧辅助栏、全局工作台与聊天内联卡，支持页内拍板批注一键发回 AI 与随时切换触发策略。',
    version,
    author: {
      name: 'SkyShow Contributors',
      url: REPO_URL,
    },
    homepage: REPO_URL,
    repository: REPO_URL,
    logo: 'assets/logo.svg',
    suggestedPrompts: [
      '用 SkyShow 扫描当前项目，在侧边栏画出带真实源码跳转的交互架构图',
      '把我们正在讨论的方案整理成可拍板、可批注的交互决策树放到侧边栏',
      '打开 SkyShow 工作台，调整我的默认视觉气质与 AI 触发策略',
    ],
  };
  fs.writeFileSync(path.join(dest, 'plugin.json'), JSON.stringify(pluginJson, null, 2) + '\n', 'utf8');

  // 3. Copy user-facing README & write high-contrast square SVG logo
  if (fs.existsSync(path.join(ROOT, 'README.md'))) {
    fs.copyFileSync(path.join(ROOT, 'README.md'), path.join(dest, 'README.md'));
  }
  fs.mkdirSync(path.join(dest, 'assets'), { recursive: true });
  fs.writeFileSync(path.join(dest, 'assets', 'logo.svg'), LOGO_SVG, 'utf8');

  // 4. Copy zero-runtime-dep engine into runtime/ (with Windows EBUSY tolerance)
  try {
    fs.rmSync(runtimeDir, { recursive: true, force: true, maxRetries: 4, retryDelay: 120 });
  } catch {
    // Overwrite in place if a running MCP handle temporarily locks directory deletion on Windows
  }
  fs.mkdirSync(path.join(runtimeDir, 'dist'), { recursive: true });
  fs.cpSync(path.join(ROOT, 'bin'), path.join(runtimeDir, 'bin'), { recursive: true, force: true });
  fs.cpSync(path.join(ROOT, 'src'), path.join(runtimeDir, 'src'), { recursive: true, force: true });
  fs.cpSync(path.join(ROOT, 'examples'), path.join(runtimeDir, 'examples'), { recursive: true, force: true });
  fs.copyFileSync(path.join(ROOT, 'package.json'), path.join(runtimeDir, 'package.json'));
  fs.copyFileSync(shellPath, path.join(runtimeDir, 'dist', 'app-shell.html'));

  // 5. Write cross-platform MCP launcher & unified single-source mcp_config.json (~/.skyshow shared by Sidebar, Studio & CLI!)
  const isWin = process.platform === 'win32';
  const binDir = path.join(dest, 'bin');
  fs.mkdirSync(binDir, { recursive: true });
  let mcpConfig;

  if (isWin) {
    const cmdPath = path.join(binDir, 'skyshow-mcp.cmd');
    const winLauncher = `@echo off
setlocal
set "SCRIPT_DIR=%~dp0"
for %%I in ("%SCRIPT_DIR%..") do set "PLUGIN_ROOT=%%~fI"
where node >nul 2>nul
if %ERRORLEVEL%==0 (
  node "%PLUGIN_ROOT%\\runtime\\bin\\skyshow.mjs" mcp %*
) else (
  "${process.execPath}" "%PLUGIN_ROOT%\\runtime\\bin\\skyshow.mjs" mcp %*
)
`;
    fs.writeFileSync(cmdPath, winLauncher, 'utf8');
    mcpConfig = {
      mcpServers: {
        skyshow: {
          command: 'cmd',
          args: [
            '/c',
            '${PLUGIN_ROOT}/bin/skyshow-mcp.cmd',
            '--rules_path=${PLUGIN_ROOT}/rules/AGENTS.md',
            '--seed-examples',
          ],
        },
      },
    };
  } else {
    const launcherPath = path.join(binDir, 'skyshow-mcp');
    const nodeFallback = process.execPath;
    // Prefer the verified Node >=20 runtime that ran the installer; fall back cleanly on relocated installs.
    const launcher = `#!/usr/bin/env bash
set -euo pipefail
SCRIPT_DIR="$(cd "$(dirname "\${BASH_SOURCE[0]}")" && pwd)"
PLUGIN_ROOT="$(cd "\${SCRIPT_DIR}/.." && pwd)"
NODE_BIN=""
for cand in "${nodeFallback}" "$(command -v node || true)" /opt/homebrew/bin/node /usr/local/bin/node; do
  if [[ -n "\${cand}" && -x "\${cand}" ]]; then
    NODE_BIN="\${cand}"
    break
  fi
done
if [[ -z "\${NODE_BIN}" ]]; then
  echo "[skyshow-mcp] Node.js >= 20 not found in PATH" >&2
  exit 1
fi
exec "\${NODE_BIN}" "\${PLUGIN_ROOT}/runtime/bin/skyshow.mjs" mcp "$@"
`;
    fs.writeFileSync(launcherPath, launcher, { mode: 0o755 });

    mcpConfig = {
      mcpServers: {
        skyshow: {
          command: 'bash',
          args: [
            '${PLUGIN_ROOT}/bin/skyshow-mcp',
            '--rules_path=${PLUGIN_ROOT}/rules/AGENTS.md',
            '--seed-examples',
          ],
        },
      },
    };
  }
  fs.writeFileSync(path.join(dest, 'mcp_config.json'), JSON.stringify(mcpConfig, null, 2) + '\n', 'utf8');

  // 6. Write rules/AGENTS.md honoring triggerPolicy (default: proactive)
  const triggerArg = getArgValue('--trigger');
  const cfg = loadConfig();
  let triggerPolicy = cfg.triggerPolicy || 'proactive';
  if (triggerArg === 'proactive' || triggerArg === 'explicit') {
    triggerPolicy = triggerArg;
    if (!getArgValue('--dest')) {
      saveConfig({ triggerPolicy });
    }
  }
  const rulesDir = path.join(dest, 'rules');
  fs.mkdirSync(rulesDir, { recursive: true });
  fs.writeFileSync(path.join(rulesDir, 'AGENTS.md'), buildPluginRulesMarkdown(triggerPolicy), 'utf8');

  // 7. Copy on-demand Skill manual & DSL cheatsheet into skills/skyshow/
  const skillDest = path.join(dest, 'skills', 'skyshow');
  fs.rmSync(skillDest, { recursive: true, force: true });
  fs.cpSync(path.join(ROOT, 'skill'), skillDest, { recursive: true });

  console.log(
    JSON.stringify(
      {
        ok: true,
        version,
        platform: process.platform,
        appShellSource,
        installedDir: dest,
        triggerPolicy,
        appShellBytes: fs.statSync(path.join(runtimeDir, 'dist', 'app-shell.html')).size,
      },
      null,
      2
    )
  );
}

main();
