#!/usr/bin/env bash
# Starts the production set-up of this folder on a test machine, makes a backup and restores it. Used by CI.
# Not started: the proxy, because it needs a real domain, and the malware scanner, because it loads 300 MB first.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.."
[ ! -e .env.production ] || { echo "This is a real server (.env.production exists). Nothing was started."; exit 1; }
work=$(mktemp -d)
compose() { docker compose --env-file "$work/production.env" --project-name carevoyage-check "$@"; }
finish() {
  code=$?
  if [ "$code" != 0 ]; then compose logs --no-color > production.log || true; fi
  compose down --volumes --timeout 10 || true
  rm -rf "$work"
  exit "$code"
}
trap finish EXIT

export GNUPGHOME="$work/keys"
mkdir -m 700 "$GNUPGHOME"
gpg --batch --quiet --passphrase '' --quick-generate-key "Backup test" default default never
gpg --batch --armor --export "Backup test" > "$work/public.asc"
gpg --batch --armor --export-secret-keys "Backup test" > "$work/private.asc"
gpgconf --kill all
unset GNUPGHOME

bash scripts/new-production-env.sh carevoyage.example.com "$work/production.env" > /dev/null
sed -i -E "s/^([A-Z0-9_]+)=$/\1=example/; s#^BACKUP_PUBLIC_KEY_FILE=.*#BACKUP_PUBLIC_KEY_FILE=$work/public.asc#; s#^VIDEO_BASE_URL=.*#VIDEO_BASE_URL=https://meet.example.com#; s#^(BOOTSTRAP_ADMIN_EMAIL|MAIL_FROM)=.*#\1=test@example.com#" "$work/production.env"
chmod 755 "$work"; chmod 644 "$work"/*.asc

compose up --build --detach --wait --wait-timeout 900 postgres redis ai backend frontend backup
compose exec -T backend curl -fsS http://127.0.0.1:8080/api/v1/public/context > /dev/null
compose exec -T frontend node -e "fetch('http://127.0.0.1:3000/').then(async r => { if (!r.ok) throw new Error('The website answers ' + r.status) })"
echo "The production set-up runs."

compose exec -T backup backup.sh
file=$(compose exec -T backup sh -c 'ls /backups/*.gpg | tail -1' | tr -d '\r')
password=$(sed -n 's/^DATABASE_ADMIN_PASSWORD=//p' "$work/production.env")
compose run --rm -T --no-deps --volume "$work/private.asc:/private.asc:ro" --env PGUSER=postgres --env "PGPASSWORD=$password" \
  --env BACKUP_PRIVATE_KEY=/private.asc backup restore.sh --check "$file"
