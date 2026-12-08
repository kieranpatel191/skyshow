# SkyShow One-Click Installer for Antigravity (Windows PowerShell)
# Zero npm install required — ships with prebuilt offline MCP App shell.
# Usage:
#   irm https://raw.githubusercontent.com/kieranpatel191/skyshow/main/install.ps1 | iex

$ErrorActionPreference = "Stop"

$RepoUrl = if ($env:SKYSHOW_REPO_URL) { $env:SKYSHOW_REPO_URL } else { "https://github.com/kieranpatel191/skyshow.git" }
$SrcDir = if ($env:SKYSHOW_SRC_DIR) { $env:SKYSHOW_SRC_DIR } else { Join-Path $env:USERPROFILE ".skyshow\source" }

if (-not (Get-Command git -ErrorAction SilentlyContinue)) {
  throw "[skyshow] git is required. Install Git for Windows first."
}

$NodeCmd = Get-Command node -ErrorAction SilentlyContinue
if (-not $NodeCmd) {
  throw "[skyshow] Node.js >= 20 is required. Install from https://nodejs.org and retry."
}

$NodeVer = (& $NodeCmd.Source -v).TrimStart("v")
$NodeMajor = [int]($NodeVer.Split(".")[0])
if ($NodeMajor -lt 20) {
  throw "[skyshow] Node.js >= 20 is required (found v$NodeVer)."
}

$ParentDir = Split-Path -Parent $SrcDir
if (-not (Test-Path $ParentDir)) { New-Item -ItemType Directory -Path $ParentDir -Force | Out-Null }

if (Test-Path (Join-Path $SrcDir ".git")) {
  Write-Host "[skyshow] Updating existing clone in $SrcDir ..."
  git -C $SrcDir fetch --depth 1 origin main --quiet
  git -C $SrcDir reset --hard origin/main --quiet
} else {
  Write-Host "[skyshow] Cloning SkyShow into $SrcDir ..."
  if (Test-Path $SrcDir) { Remove-Item -Recurse -Force $SrcDir }
  git clone --depth 1 $RepoUrl $SrcDir --quiet
}

Write-Host "[skyshow] Installing Antigravity plugin via Node v$NodeVer (zero npm install)..."
& $NodeCmd.Source (Join-Path $SrcDir "scripts\install-plugin.mjs") @args

Write-Host ""
Write-Host "SkyShow installed to $env:USERPROFILE\.gemini\config\plugins\skyshow"
Write-Host "Open Antigravity -> Customizations -> SkyShow (or click '+' in the right sidebar -> SkyShow)."
