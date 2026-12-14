#!/usr/bin/env bash
set -euo pipefail
umask 077

root_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
private_dir="${ARTEX_PRIVATE_DIR:-$root_dir/.private}"
pg_dir="$private_dir/postgres"
pass_file="$private_dir/postgres.password"
port="${ARTEX_LOCAL_PG_PORT:-5433}"

if [[ "$(uname -s)" != "Darwin" ]]; then echo "macOS is required." >&2; exit 1; fi
if [[ ! "$port" =~ ^[0-9]{1,5}$ ]] || (( port < 1024 || port > 65535 )); then echo "Invalid ARTEX_LOCAL_PG_PORT." >&2; exit 1; fi
for binary in initdb pg_ctl psql createdb openssl; do
  command -v "$binary" >/dev/null || { echo "PostgreSQL, psql, and OpenSSL are required." >&2; exit 1; }
done
mkdir -p "$private_dir"
chmod 0700 "$private_dir"

if [[ ! -f "$pg_dir/PG_VERSION" ]]; then
  if [[ -e "$pg_dir" ]]; then echo "Incomplete PostgreSQL directory at $pg_dir" >&2; exit 1; fi
  openssl rand -hex 32 > "$pass_file"
  chmod 0600 "$pass_file"
  initdb -D "$pg_dir" --username=artex --auth-local=scram-sha-256 --auth-host=scram-sha-256 --pwfile="$pass_file" >/dev/null
fi
if [[ ! -f "$pass_file" ]]; then echo "Missing local database password at $pass_file" >&2; exit 1; fi
if ! pg_ctl -D "$pg_dir" status >/dev/null 2>&1; then
  # Darwin limits Unix socket paths to 103 bytes. The checkout can be long.
  socket_dir="$(mktemp -d /tmp/artex-pg.XXXXXX)"
  chmod 0700 "$socket_dir"
  pg_ctl -D "$pg_dir" -l "$private_dir/postgres.log" -o "-h 127.0.0.1 -p $port -k $socket_dir -c unix_socket_permissions=0700" -w start >/dev/null
fi
export PGPASSWORD
PGPASSWORD="$(cat "$pass_file")"
if [[ "$(psql -h 127.0.0.1 -p "$port" -U artex -d postgres -tAc "SELECT 1 FROM pg_database WHERE datname = 'artex'")" != "1" ]]; then
  createdb -h 127.0.0.1 -p "$port" -U artex artex
fi
echo "Local PostgreSQL is available on 127.0.0.1:$port."
