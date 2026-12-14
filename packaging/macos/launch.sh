#!/usr/bin/env bash
set -euo pipefail
umask 077

app_root="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
resources="$app_root/Contents/Resources"
support="${ARTEX_APP_DATA_DIR:-$HOME/Library/Application Support/ARTEX Ultra Local}"
mkdir -p "$support" "$support/private" "$support/data"
chmod 0700 "$support" "$support/private" "$support/data"
exec >>"$support/app.log" 2>&1

export PATH="/opt/homebrew/bin:/usr/local/bin:$resources/browser-tools/node_modules/.bin:$PATH"
export LANG=en_US.UTF-8
export LC_ALL=en_US.UTF-8
export ARTEX_LOCAL_ONLY=1
export ARTEX_ALLOW_REMOTE_SERVICES="${ARTEX_ALLOW_REMOTE_SERVICES:-1}"
export ARTEX_DOCKER_LOCAL=0
export ARTEX_PRIVATE_DIR="$support/private"
export ARTEX_SKILL_DIR="$support/skills"
export PLAYWRIGHT_BROWSERS_PATH="$resources/playwright"
export NO_UPDATE_NOTIFIER=1
export npm_config_audit=false
export npm_config_fund=false
export npm_config_update_notifier=false
ARTEX_SETUP_TOKEN="$(openssl rand -hex 16)"
export ARTEX_SETUP_TOKEN

if [[ ! -f "$support/skills/.installed" ]]; then
  mkdir -p "$support/skills"
  ditto "$resources/skills" "$support/skills"
  touch "$support/skills/.installed"
fi

if ! command -v initdb >/dev/null || ! command -v pg_ctl >/dev/null; then
  osascript -e 'display alert "ARTEX Ultra Local needs PostgreSQL" message "Install PostgreSQL locally, then open the app again." as critical' || true
  exit 1
fi

app_port="${ARTEX_APP_PORT:-8877}"
export ARTEX_LOCAL_PG_PORT="${ARTEX_LOCAL_PG_PORT:-55431}"
if lsof -nP -iTCP:"$app_port" -sTCP:LISTEN >/dev/null 2>&1; then
  osascript -e 'display alert "ARTEX Ultra Local port is busy" message "Close the process using port 8877, then open the app again." as critical' || true
  exit 1
fi

"$resources/scripts/init-local-postgres.sh"
pg_password_value="$(cat "$support/private/postgres.password")"
export ARTEX_PG_DSN="postgres://artex:${pg_password_value}@127.0.0.1:${ARTEX_LOCAL_PG_PORT}/artex?sslmode=disable"
unset pg_password_value

cd "$support"
if [[ "${ARTEX_APP_OPEN_BROWSER:-1}" == "1" ]]; then
  (
    for ((attempt=0; attempt<80; attempt++)); do
      if curl --silent --fail --max-time 1 "http://127.0.0.1:${app_port}/api/health" >/dev/null; then
        open "http://127.0.0.1:${app_port}/"
        auth_status="$(curl --silent --fail --max-time 1 "http://127.0.0.1:${app_port}/api/auth/status" || true)"
        if [[ "$auth_status" == *'"initialized":false'* ]]; then
          printf 'display dialog "First-run setup token: %s" with title "ARTEX Ultra Local" buttons {"OK"} default button "OK"\n' "$ARTEX_SETUP_TOKEN" | osascript - || true
        fi
        exit 0
      fi
      sleep 0.25
    done
    osascript -e 'display alert "ARTEX Ultra Local did not start" message "Check the app.log file in Application Support for details." as critical' || true
  ) &
fi

app_pid=0
stop_app() {
  trap - EXIT INT TERM
  if (( app_pid > 0 )); then
    kill -TERM "$app_pid" 2>/dev/null || true
    wait "$app_pid" 2>/dev/null || true
  fi
  pg_ctl -D "$support/private/postgres" -m fast -w stop >/dev/null 2>&1 || true
}
trap stop_app EXIT INT TERM
"$app_root/Contents/MacOS/artex" -addr "127.0.0.1:${app_port}" -proxy "127.0.0.1:$((app_port+1))" -data "$support/data" &
app_pid=$!
wait "$app_pid"
