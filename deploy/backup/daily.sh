#!/usr/bin/env bash
# Makes a backup every night at BACKUP_TIME (UTC), and one right away if there is none yet.
set -uo pipefail
trap 'exit 0' TERM INT

run() { backup.sh || echo "The backup failed. The next try is tomorrow, please look at the messages above." >&2; }

if ! compgen -G "${BACKUP_DIR:-/backups}/carevoyage-*.dump.gpg" > /dev/null; then run; fi
while true; do
  now=$(date -u +%s)
  next=$(date -u -d "today ${BACKUP_TIME:-01:30}" +%s)
  if [ "$next" -le "$now" ]; then next=$(date -u -d "tomorrow ${BACKUP_TIME:-01:30}" +%s); fi
  echo "Next backup: $(date -u -d "@$next" '+%F %H:%M UTC')"
  # In the background, so that the container stops at once when it is asked to
  sleep $((next - now)) &
  wait $!
  run
done
