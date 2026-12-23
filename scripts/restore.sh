#!/usr/bin/env bash
# Reads a backup made by backup.sh.
#
#   scripts/restore.sh --check <file>       restores into a temporary database, reports what is inside and removes it
#   scripts/restore.sh <file> <database>    restores into an empty database
#
#   PGHOST PGPORT PGUSER PGPASSWORD   a user that may create databases, for example postgres
#   BACKUP_PRIVATE_KEY                file with the private key. Without it, the key ring of the current user is used.
#   BACKUP_KEY_PASSPHRASE             passphrase of the private key, if it has one and nobody can type it
#   RESTORE_WITHOUT_ROLES=1           on a computer that does not have the database users of the server
set -euo pipefail
umask 077

check=false
if [ "${1:-}" = "--check" ]; then check=true; shift; fi
file="${1:?Usage: restore.sh [--check] <file> [database]}"
[ -r "$file" ] || { echo "$file cannot be read." >&2; exit 1; }
export PGDATABASE=postgres
sql() { psql --no-psqlrc --set ON_ERROR_STOP=1 --quiet --tuples-only --no-align "$@"; }

options=(--exit-on-error --single-transaction)
if $check; then
  database="restore_check_$(date -u +%s)_$$"
  options+=(--no-owner --no-privileges)
else
  database="${2:?Name the empty database that receives the data}"
  if [ "${RESTORE_WITHOUT_ROLES:-}" = 1 ]; then options+=(--no-owner --no-privileges); fi
  tables=$(sql --dbname "$database" --command "SELECT count(*) FROM pg_tables WHERE schemaname = 'public'")
  # An existing database is never overwritten
  [ "$tables" = 0 ] || { echo "The database $database already contains $tables tables. Nothing was changed." >&2; exit 1; }
fi

keyring=""
cleanup() {
  if [ -n "$keyring" ]; then gpgconf --homedir "$keyring" --kill all 2> /dev/null || true; rm -rf "$keyring"; fi
  if $check; then sql --command "DROP DATABASE IF EXISTS \"$database\"" || true; fi
}
trap cleanup EXIT

gpg_options=(--batch --quiet --no-options)
if [ -n "${BACKUP_KEY_PASSPHRASE:-}" ]; then gpg_options+=(--pinentry-mode loopback --passphrase-fd 3); fi
if [ -n "${BACKUP_PRIVATE_KEY:-}" ]; then
  keyring=$(mktemp -d)
  export GNUPGHOME="$keyring"
  gpg "${gpg_options[@]}" --import "$BACKUP_PRIVATE_KEY" 3<<< "${BACKUP_KEY_PASSPHRASE:-}"
fi

if $check; then sql --command "CREATE DATABASE \"$database\" TEMPLATE template0"; fi
echo "Restoring $file ..."
gpg "${gpg_options[@]}" --decrypt "$file" 3<<< "${BACKUP_KEY_PASSPHRASE:-}" | pg_restore "${options[@]}" --dbname "$database"

sql --dbname "$database" --field-separator ': ' <<'SQL'
SELECT 'Database version', version FROM flyway_schema_history WHERE success AND version IS NOT NULL ORDER BY installed_rank DESC LIMIT 1;
SELECT 'Tables', count(*) FROM pg_tables WHERE schemaname = 'public';
SELECT 'Accounts', count(*) FROM users;
SELECT 'Patients', count(*) FROM patient_profiles;
SELECT 'Documents', count(*) FROM medical_documents;
SELECT 'Invoices', count(*) FROM invoices;
SELECT 'Audit entries', count(*) FROM audit_logs;
SELECT 'Last audit entry', coalesce(to_char(max(created_at) AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24:MI "UTC"'), 'none') FROM audit_logs;
SQL
if $check; then echo "The backup can be restored."; else echo "Restored into $database."; fi
