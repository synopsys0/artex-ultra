#!/usr/bin/env bash
set -euo pipefail
umask 077

root_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$root_dir"
if [[ "$(uname -s)" != "Darwin" ]]; then
  echo "This build script is for macOS." >&2
  exit 1
fi
command -v go >/dev/null || { echo "Go is required." >&2; exit 1; }
command -v npm >/dev/null || { echo "Node.js and npm are required." >&2; exit 1; }
if [[ "$(go env GOTELEMETRY)" == "on" ]]; then
  echo "Go toolchain telemetry upload is enabled. Turn it off before this local build." >&2
  exit 1
fi
mkdir -p .private
chmod 0700 .private

# npm downloads locked dependencies, but its advisory report and Next's build
# telemetry must never run in this build. Lifecycle scripts are suppressed.
export NEXT_TELEMETRY_DISABLED=1
export npm_config_audit=false
export npm_config_fund=false
export npm_config_update_notifier=false
export NO_UPDATE_NOTIFIER=1
export npm_config_cache="$root_dir/.private/npm-cache"
export GOMODCACHE="$root_dir/.private/go-mod-cache"
export GOCACHE="$root_dir/.private/go-build-cache"
export PLAYWRIGHT_BROWSERS_PATH="$root_dir/.private/playwright"
npm_install_flags=(--ignore-scripts --no-audit --no-fund)
if [[ "${ARTEX_OFFLINE_BUILD:-0}" == "1" ]]; then
  npm_install_flags+=(--offline)
  export GOPROXY=off GOSUMDB=off
  export PLAYWRIGHT_DOWNLOAD_HOST=http://127.0.0.1:9
fi
(
  cd web
  npm ci --include=dev "${npm_install_flags[@]}"
  npm run build:static
)
(
  cd docker
  npm ci "${npm_install_flags[@]}"
  ./node_modules/.bin/playwright install chromium
)
(
  cd skills/api-recon/scripts
  npm ci "${npm_install_flags[@]}"
)
mkdir -p server/webui/dist
rsync -a --delete web/out/ server/webui/dist/
CGO_ENABLED=0 GOTOOLCHAIN=local go build -tags embedui -trimpath -o artex ./cmd/artex
echo "Built $(pwd)/artex from the current checkout."
