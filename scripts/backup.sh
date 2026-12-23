#!/usr/bin/env bash
# Writes one encrypted copy of the database. Nothing readable touches the disk.
#
#   PGHOST PGPORT PGUSER PGPASSWORD PGDATABASE   the usual PostgreSQL settings
#   BACKUP_PUBLIC_KEY    file with the public key. The private key is only needed to restore and must not be on this server.
#   BACKUP_DIR           folder for the copies (default ./backups)
#   BACKUP_KEEP_DAYS     older copies in this folder are deleted (default 30)
#   BACKUP_REMOTE        optional second place for rclone, for example offsite:carevoyage-backups
#   BACKUP_METRICS_DIR   optional folder with the result for Prometheus
#
# A key pair is made once, on another computer (docs/08-operations.md):
#   gpg --quick-generate-key "CareVoyage backup" default default never
set -euo pipefail
umask 077

key="${BACKUP_PUBLIC_KEY:?Set BACKUP_PUBLIC_KEY to the file with the public key}"
[ -r "$key" ] || { echo "The public key $key cannot be read." >&2; exit 1; }
dir="${BACKUP_DIR:-./backups}"
keep="${BACKUP_KEEP_DAYS:-30}"
name="carevoyage-$(date -u +%Y%m%dT%H%M%SZ).dump.gpg"
part="$dir/.$name.part"
mkdir -p "$dir"
# An own folder for gpg, so that nobody's key ring is touched
export GNUPGHOME
GNUPGHOME=$(mktemp -d)
trap 'rm -rf "$part" "$GNUPGHOME"' EXIT

echo "Copying the database ${PGDATABASE:-} ..."
pg_dump --format=custom --compress=9 --lock-wait-timeout=60s \
  | gpg --batch --yes --quiet --no-options --trust-model always --recipient-file "$key" --encrypt --output "$part"
mv "$part" "$dir/$name"
size=$(wc -c < "$dir/$name" | tr -d ' ')
echo "Written: $dir/$name ($size bytes)"

if [ -n "${BACKUP_REMOTE:-}" ]; then
  rclone copyto --config /dev/null --retries 5 "$dir/$name" "$BACKUP_REMOTE/$name"
  echo "Copied to $BACKUP_REMOTE"
fi

# Only after a new copy exists. Copies in the second place are deleted by a rule of that storage, not from here.
find "$dir" -maxdepth 1 -name 'carevoyage-*.dump.gpg' -mtime "+$keep" -print -delete

if [ -n "${BACKUP_METRICS_DIR:-}" ]; then
  umask 022
  {
    echo "# HELP carevoyage_backup_last_success_timestamp_seconds Time of the last complete backup"
    echo "# TYPE carevoyage_backup_last_success_timestamp_seconds gauge"
    echo "carevoyage_backup_last_success_timestamp_seconds $(date +%s)"
    echo "# HELP carevoyage_backup_size_bytes Size of the last backup"
    echo "# TYPE carevoyage_backup_size_bytes gauge"
    echo "carevoyage_backup_size_bytes $size"
  } > "$BACKUP_METRICS_DIR/backup.prom.part"
  mv "$BACKUP_METRICS_DIR/backup.prom.part" "$BACKUP_METRICS_DIR/backup.prom"
fi
