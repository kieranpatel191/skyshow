#!/usr/bin/env bash
set -euo pipefail

# SkyShow One-Click Installer for Antigravity (macOS & Linux)
# Zero npm install required — ships with prebuilt offline MCP App shell.
# Usage:
#   curl -fsSL https://raw.githubusercontent.com/kieranpatel191/skyshow/main/install.sh | bash
#   curl -fsSL https://raw.githubusercontent.com/kieranpatel191/skyshow/main/install.sh | bash -s -- --trigger explicit

REPO_URL="${SKYSHOW_REPO_URL:-https://github.com/kieranpatel191/skyshow.git}"
SRC_DIR="${SKYSHOW_SRC_DIR:-$HOME/.skyshow/source}"

find_node20() {
  local cand ver major
  for cand in \
    "${NODE_BIN:-}" \
    "$(command -v node 2>/dev/null || true)" \
    /opt/homebrew/bin/node \
    /usr/local/bin/node \
    "$HOME"/.local/node-v2*/bin/node \
    "$HOME"/.nvm/versions/node/v2*/bin/node; do
    if [[ -n "$cand" && -x "$cand" ]]; then
      ver="$("$cand" -v 2>/dev/null || true)"
      major="${ver#v}"
      major="${major%%.*}"
      if [[ "$major" =~ ^[0-9]+$ ]] && (( major >= 20 )); then
        printf '%s\n' "$cand"
        return 0
      fi
    fi
  done
  return 1
}

if ! command -v git >/dev/null 2>&1; then
  echo "[skyshow] Error: git is required. Please install git first." >&2
  exit 1
fi

NODE_EXEC="$(find_node20 || true)"
if [[ -z "$NODE_EXEC" ]]; then
  echo "[skyshow] Error: Node.js >= 20 is required (not found in PATH or standard locations)." >&2
  echo "          Install Node 20+ via https://nodejs.org or 'brew install node', then re-run." >&2
  exit 1
fi

mkdir -p "$(dirname "$SRC_DIR")"
if [[ -d "$SRC_DIR/.git" ]]; then
  echo "[skyshow] Updating existing clone in $SRC_DIR ..."
  git -C "$SRC_DIR" fetch --depth 1 origin main --quiet
  git -C "$SRC_DIR" reset --hard origin/main --quiet
else
  echo "[skyshow] Cloning SkyShow into $SRC_DIR ..."
  rm -rf "$SRC_DIR"
  git clone --depth 1 "$REPO_URL" "$SRC_DIR" --quiet
fi

echo "[skyshow] Installing Antigravity plugin via $("$NODE_EXEC" -v) (zero npm install)..."
"$NODE_EXEC" "$SRC_DIR/scripts/install-plugin.mjs" "$@"

echo ""
echo "SkyShow installed to ~/.gemini/config/plugins/skyshow"
echo "Open Antigravity -> Customizations -> SkyShow (or click '+' in the right sidebar -> SkyShow)."
