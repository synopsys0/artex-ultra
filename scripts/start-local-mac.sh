#!/usr/bin/env bash
set -euo pipefail
umask 077
root_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$root_dir"
if [[ "$(uname -s)" != "Darwin" ]]; then
  echo "This launcher is for macOS." >&2
  exit 1
fi
if [[ ! -x ./artex ]]; then
  echo "Build the local binary with scripts/build-local-mac.sh first." >&2
  exit 1
fi
export ARTEX_LOCAL_ONLY=1
export ARTEX_ALLOW_REMOTE_SERVICES="${ARTEX_ALLOW_REMOTE_SERVICES:-1}"
export NO_UPDATE_NOTIFIER=1
export PATH="$root_dir/docker/node_modules/.bin:$PATH"
export PLAYWRIGHT_BROWSERS_PATH="$root_dir/.private/playwright"
export ARTEX_PRIVATE_DIR="$root_dir/.private"
mkdir -p "$ARTEX_PRIVATE_DIR"
chmod 0700 "$ARTEX_PRIVATE_DIR"
mkdir -p "$root_dir/data"
chmod 0700 "$root_dir/data"
if [[ -z "${ARTEX_PG_DSN:-}" && ! -f "$root_dir/config.json" ]]; then
  ./scripts/init-local-postgres.sh
  pg_pass="$(cat "$ARTEX_PRIVATE_DIR/postgres.password")"
  pg_port="${ARTEX_LOCAL_PG_PORT:-5433}"
  export ARTEX_PG_DSN="postgres://artex:${pg_pass}@127.0.0.1:${pg_port}/artex?sslmode=disable"
  unset pg_pass
fi
exec ./start.sh -addr 127.0.0.1:8787 -proxy 127.0.0.1:8788 "$@"
