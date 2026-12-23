#!/usr/bin/env bash
# Private PostgreSQL cluster for development when Docker is not available.
# Uses the PostgreSQL binaries already on this computer and keeps all data in .local/pgdata,
# so an existing PostgreSQL server and its databases are never touched.
#
#   scripts/local-db.sh run      start and stay attached until Ctrl+C (use this on Windows)
#   scripts/local-db.sh start    start and return
#   scripts/local-db.sh stop | status | reset
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
DATA="$ROOT/.local/pgdata"
LOG="$ROOT/.local/postgres.log"
PORT="${CV_DB_PORT:-55432}"
DB_USER="${POSTGRES_USER:-carevoyage}"
DB_NAME="${POSTGRES_DB:-carevoyage}"
DB_PASSWORD="${POSTGRES_PASSWORD:-carevoyage_dev}"

if [ -z "${PGBIN:-}" ]; then
  for candidate in "/c/Program Files/PostgreSQL/"*/bin /usr/lib/postgresql/*/bin /opt/homebrew/opt/postgresql@*/bin; do
    if [ -x "$candidate/initdb" ] || [ -x "$candidate/initdb.exe" ]; then PGBIN="$candidate"; fi
  done
fi
[ -n "${PGBIN:-}" ] || { echo "PostgreSQL binaries not found. Set PGBIN or use docker compose."; exit 1; }

is_running() { "$PGBIN/pg_ctl" -D "$DATA" status > /dev/null 2>&1; }

start_server() {
  if [ ! -f "$DATA/PG_VERSION" ]; then
    mkdir -p "$ROOT/.local"
    local pwfile="$ROOT/.local/pgpass.tmp"
    printf '%s' "$DB_PASSWORD" > "$pwfile"
    "$PGBIN/initdb" -D "$DATA" -U "$DB_USER" -E UTF8 --locale=C \
      --auth-local=scram-sha-256 --auth-host=scram-sha-256 --pwfile="$pwfile" > /dev/null
    rm -f "$pwfile"
  fi
  if ! is_running; then
    # pg_ctl also drops administrator rights on Windows, which postgres itself requires.
    # All three streams are detached, otherwise the server holds the caller's pipe open.
    "$PGBIN/pg_ctl" -D "$DATA" -l "$LOG" -w \
      -o "-p $PORT -c listen_addresses=127.0.0.1 -c shared_buffers=128MB" start < /dev/null > /dev/null 2>&1
  fi
  # When its helper processes were ended by force, the server can keep its port on Windows without answering anybody.
  local tries=0 pid
  until "$PGBIN/pg_isready" -q -h 127.0.0.1 -p "$PORT" -t 2; do
    tries=$((tries + 1))
    if [ "$tries" -ge 4 ]; then
      pid="$(head -n 1 "$DATA/postmaster.pid" 2> /dev/null || true)"
      echo "PostgreSQL does not answer on port $PORT. End its process ${pid:-} (on Windows: taskkill //F //T //PID ${pid:-number}) and start again. See $LOG"
      exit 1
    fi
    sleep 1
  done
  export PGPASSWORD="$DB_PASSWORD"
  if ! "$PGBIN/psql" -h 127.0.0.1 -p "$PORT" -U "$DB_USER" -d postgres -tAc \
      "SELECT 1 FROM pg_database WHERE datname='$DB_NAME'" | grep -q 1; then
    "$PGBIN/createdb" -h 127.0.0.1 -p "$PORT" -U "$DB_USER" "$DB_NAME"
  fi
  echo "PostgreSQL is running on 127.0.0.1:$PORT, database $DB_NAME"
}

case "${1:-run}" in
  run)
    trap '"$PGBIN/pg_ctl" -D "$DATA" -m fast stop < /dev/null > /dev/null 2>&1 || true' EXIT
    trap 'exit 0' INT TERM
    start_server
    while is_running; do sleep 5; done
    echo "PostgreSQL stopped. See $LOG"
    ;;
  start)  start_server ;;
  stop)   "$PGBIN/pg_ctl" -D "$DATA" -m fast stop ;;
  status) "$PGBIN/pg_ctl" -D "$DATA" status ;;
  reset)
    export PGPASSWORD="$DB_PASSWORD"
    "$PGBIN/dropdb" -h 127.0.0.1 -p "$PORT" -U "$DB_USER" --if-exists --force "$DB_NAME"
    "$PGBIN/createdb" -h 127.0.0.1 -p "$PORT" -U "$DB_USER" "$DB_NAME"
    echo "Database $DB_NAME was recreated empty. Flyway fills it on the next backend start."
    ;;
  *) echo "Usage: $0 run|start|stop|status|reset"; exit 1 ;;
esac
