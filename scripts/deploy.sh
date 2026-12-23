#!/usr/bin/env bash
# Installs a version on the production server: scripts/deploy.sh 1.2.0
# Makes a backup first, waits until everything is healthy, and goes back to the version before if it is not.
# Migrations only go forward. That is why each release must still work with the tables of the next one.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.."

version="${1:?Usage: scripts/deploy.sh <version>}"
settings=.env.production
[ -f "$settings" ] || { echo "$settings is missing. Create it with scripts/new-production-env.sh."; exit 1; }
compose() { docker compose --env-file "$settings" "$@"; }
setting() { sed -n "s/^$1=//p" "$settings" | tail -1; }
use() {
  if grep -q '^IMAGE_TAG=' "$settings"; then sed -i "s/^IMAGE_TAG=.*/IMAGE_TAG=$1/" "$settings"; else echo "IMAGE_TAG=$1" >> "$settings"; fi
}
# From the registry, or built here when no registry is set
fetch() { if [ -n "$(setting IMAGE_PREFIX)" ]; then compose pull --quiet; else compose build --pull; fi; }
healthy() {
  compose up --detach --wait --wait-timeout 420 --remove-orphans \
    && curl --fail --silent --show-error --retry 10 --retry-delay 3 --retry-all-errors --output /dev/null "https://$(setting DOMAIN)/api/v1/public/treatments"
}

before=$(setting IMAGE_TAG)
if [ -n "$(compose ps --quiet backup 2> /dev/null)" ]; then
  compose exec -T backup backup.sh
fi

echo "Installing $version (before: ${before:-nothing})"
use "$version"
if fetch && healthy; then
  docker image prune --force > /dev/null
  echo "$version is running."
  exit 0
fi

compose logs --no-color --tail 80 backend frontend proxy || true
if [ -n "$before" ] && [ "$before" != "$version" ]; then
  echo "$version could not be installed, going back to $before."
  use "$before"
  healthy && echo "$before is running again."
fi
exit 1
