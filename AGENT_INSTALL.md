# SkyShow — Antigravity Agent 一键安装与验证协议

> 本文档专为 **Antigravity Agent**（及其他具备终端执行能力的 Coding Agent）编写。
> 当用户要求你安装、升级或修复 **SkyShow** 侧边栏可视化插件时，请**严格按以下 4 步顺序执行**，全程无需 `npm install`（仓库已内置零依赖编译引擎与预构建离线 MCP App 壳 `dist/app-shell.html`），通常 **5 秒内完成**。

---

## 前置检查

- 运行环境仅需 `git` 与 **Node.js `>= 20.0.0`**（零运行时 npm 依赖）。
- 目标安装目录（用户全局插件目录）：
  - macOS / Linux：`~/.gemini/config/plugins/skyshow`
  - Windows：`%USERPROFILE%\.gemini\config\plugins\skyshow`
- **禁止行为**：
  - 严禁手动编辑 `~/.gemini/config/config.json`。
  - 严禁从终端调用受限的语言服务写状态 RPC（如 `JetboxWriteState` / `DeletePlugin` / `InstallCustomization`）。
  - 严禁读取未过滤的 `GetAllPlugins` 原始输出（必须用 `jq` 裁剪字段，避免撑爆上下文）。

---

## Step 1：检查 Node.js 版本并拉取仓库

在终端执行（macOS / Linux）：

```bash
set -euo pipefail

# 1. 找到 Node >= 20
NODE_EXEC=""
for cand in "$(command -v node 2>/dev/null || true)" /opt/homebrew/bin/node /usr/local/bin/node "$HOME"/.local/node-v2*/bin/node "$HOME"/.nvm/versions/node/v2*/bin/node; do
  if [[ -n "$cand" && -x "$cand" ]]; then
    MAJOR="$("$cand" -v | sed 's/^v//' | cut -d. -f1)"
    if [[ "$MAJOR" =~ ^[0-9]+$ ]] && (( MAJOR >= 20 )); then
      NODE_EXEC="$cand"
      break
    fi
  fi
done

if [[ -z "$NODE_EXEC" ]]; then
  echo "ERROR: Node.js >= 20 not found. Ask user to install Node 20+ first." >&2
  exit 1
fi
echo "Using Node: $NODE_EXEC ($("$NODE_EXEC" -v))"

# 2. 浅克隆或更新源码到 ~/.skyshow/source
SRC_DIR="$HOME/.skyshow/source"
mkdir -p "$(dirname "$SRC_DIR")"
if [[ -d "$SRC_DIR/.git" ]]; then
  git -C "$SRC_DIR" fetch --depth 1 origin main --quiet
  git -C "$SRC_DIR" reset --hard origin/main --quiet
else
  rm -rf "$SRC_DIR"
  git clone --depth 1 https://github.com/kieranpatel191/skyshow.git "$SRC_DIR" --quiet
fi
```

Windows PowerShell 等效命令：

```powershell
$ErrorActionPreference = "Stop"
$NodeMajor = [int]((node -v).TrimStart("v").Split(".")[0])
if ($NodeMajor -lt 20) { throw "Node.js >= 20 is required" }
$SrcDir = Join-Path $env:USERPROFILE ".skyshow\source"
New-Item -ItemType Directory -Force -Path (Split-Path -Parent $SrcDir) | Out-Null
if (Test-Path (Join-Path $SrcDir ".git")) {
  git -C $SrcDir fetch --depth 1 origin main --quiet
  git -C $SrcDir reset --hard origin/main --quiet
} else {
  git clone --depth 1 https://github.com/kieranpatel191/skyshow.git $SrcDir --quiet
}
```

---

## Step 2：零依赖安装 Antigravity 插件

无需执行 `npm install`，直接运行安装脚本：

```bash
# 默认策略为「安静主动直出」(proactive)；若用户明确要求仅唤醒词触发，可追加 --trigger explicit
"$NODE_EXEC" "$HOME/.skyshow/source/scripts/install-plugin.mjs"
```

Windows PowerShell：

```powershell
node "$env:USERPROFILE\.skyshow\source\scripts\install-plugin.mjs"
```

**成功判据**：标准输出返回 JSON，且满足：
- `"ok": true`
- `"appShellSource": "prebuilt"`
- `"installedDir"` 指向 `~/.gemini/config/plugins/skyshow`（Windows 为 `%USERPROFILE%\.gemini\config\plugins\skyshow`）
- `"appShellBytes" > 500000`

该命令会自动在插件目录中生成完整的自包含结构：
- `plugin.json`（仅含 Antigravity 合法顶层字段，不引入无效字段）
- `assets/logo.svg`
- `mcp_config.json`（声明命名空间服务 `skyshow`，自动适配 macOS/Linux Bash 启动器或 Windows Node 路径）
- `rules/AGENTS.md`（根据当前 `triggerPolicy` 自动写入路由规则，后台切换时实时同步）
- `skills/skyshow/`（按需加载的 `.skyshow.md` 语义源稿语法与品味参考手册）
- `runtime/`（零外部依赖引擎 + 6 个示范源稿 + 离线 `dist/app-shell.html`）

---

## Step 3：刷新并核验 Antigravity 插件与 MCP 状态

若当前环境存在 Antigravity 本地语言服务（`$ANTIGRAVITY_LS_ADDRESS` 与 `$ANTIGRAVITY_CSRF_TOKEN` 已注入到 shell），请执行以下只读核验与 MCP 刷新（macOS / Linux）：

```bash
: "${ANTIGRAVITY_LS_ADDRESS:=localhost:5387}"
if [[ -n "${ANTIGRAVITY_CSRF_TOKEN:-}" ]]; then
  lsrpc() {
    curl -sS --noproxy '*' -X POST \
      "http://${ANTIGRAVITY_LS_ADDRESS}/exa.language_server_pb.LanguageServerService/$1" \
      -H "Content-Type: application/json" \
      -H "x-codeium-csrf-token: ${ANTIGRAVITY_CSRF_TOKEN}" \
      -d "$2"
  }

  # 1. 触发 MCP 服务列表刷新
  lsrpc RefreshMcpServers '{}' >/dev/null || true
  sleep 2

  # 2. 核验插件已被识别（严禁去掉 jq 过滤）
  lsrpc GetAllPlugins '{}' | jq '[.plugins[] | select(.name=="skyshow") | {
    name,
    dir: (.path | split("/") | last),
    disabled: (.disabled // false),
    skills: [.skills[]?.name],
    rules: [.rules[]?.absolutePath],
    mcp: [.mcpServers[]?.name]
  }]'

  # 3. 核验 skyshow_skyshow MCP 服务就绪且仅暴露单一 SkyShow 入口
  lsrpc GetMcpServerStates '{}' | jq '[.states[] | select(.serverId | contains("skyshow")) | {
    serverId,
    status,
    toolsCount: (.tools | length)
  }]'
fi
```

如果不在 Antigravity 语言服务环境或 `RefreshMcpServers` 暂未生效，也可用离线 stdio 冒烟测试确保 MCP Server 本身 100% 健康：

```bash
"$NODE_EXEC" -e '
import { spawn } from "node:child_process";
import os from "node:os";
import path from "node:path";
const p = spawn(process.execPath, [
  path.join(os.homedir(), ".gemini/config/plugins/skyshow/runtime/bin/skyshow.mjs"),
  "mcp", "--seed-examples"
], { stdio: ["pipe", "pipe", "pipe"] });
let buf = "";
p.stdout.on("data", (d) => {
  buf += d.toString();
  for (const line of buf.split("\n")) {
    if (!line.trim()) continue;
    const msg = JSON.parse(line);
    if (msg.id === 1) {
      p.stdin.write(JSON.stringify({ jsonrpc: "2.0", id: 2, method: "tools/list", params: {} }) + "\n");
    } else if (msg.id === 2) {
      console.log(JSON.stringify({ ok: true, tools: msg.result.tools.map((t) => t.name) }));
      p.kill();
      process.exit(0);
    }
  }
});
p.stdin.write(JSON.stringify({ jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-03-26", capabilities: {}, clientInfo: { name: "verify", version: "1.0" } } }) + "\n");
setTimeout(() => { console.error("TIMEOUT"); p.kill(); process.exit(1); }, 8000);
'
```

---

## Step 4：向用户交付结果

安装和核验完成后，向用户简明汇报：
1. 已将 **SkyShow v2.0** 安装到 `~/.gemini/config/plugins/skyshow`（零 `npm install`），并确认 `skyshow_skyshow` 状态。
2. 附上 Antigravity 自定义管理页直达链接：**[SkyShow](customization://skyshow)**（注意必须使用安装目录名 `skyshow`，不要使用 `plugin://`）。
3. 说明使用方法：
   - 插件从**下一轮对话起自动生效**，默认策略为 **「安静主动直出」**（日常短问答保持纯文本，遇到复杂架构/方案决策/因果推演时直接驱动右侧 **SkyShow** 辅助栏）。
   - 用户也可随时点击右侧栏 `+` → **SkyShow** 打开画布，在右上角 `⋯` → **偏好设置** 中一键切换为 **「仅唤醒词触发」**，或调整默认视觉气质。
   - 推荐第一句试玩指令：`用 SkyShow 扫描当前项目，在侧边栏画出带真实源码跳转的交互架构图`。

---

## 升级与卸载

- **升级到最新版**：重新执行 Step 1 + Step 2 即可覆盖刷新，用户个人偏好与品味笔记（保存在 `~/.skyshow/` 与插件数据目录）不会丢失。
- **停用或卸载**：引导用户点击 **[SkyShow](customization://skyshow)** 在 Antigravity 插件管理页一键开关或卸载。
