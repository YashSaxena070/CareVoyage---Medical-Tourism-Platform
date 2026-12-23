#!/usr/bin/env bash
# Creates .env.production with random secrets from .env.production.example.
#   scripts/new-production-env.sh carevoyage.example.com
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.."

domain="${1:-}"
target="${2:-.env.production}"
[ -n "$domain" ] || { echo "Usage: scripts/new-production-env.sh <domain>"; exit 1; }
# An existing file holds the key of the encrypted data and is never replaced
[ ! -e "$target" ] || { echo "$target already exists and was not changed."; exit 1; }

umask 077
while IFS= read -r line; do
  case "$line" in
    DOMAIN=) echo "DOMAIN=$domain" ;;
    *=GENERATE) echo "${line%GENERATE}$(openssl rand -hex 32)" ;;
    *) printf '%s\n' "$line" ;;
  esac
done < .env.production.example > "$target"

echo "$target was created. Still empty:"
grep -E '^[A-Z0-9_]+=$' "$target" | sed 's/=$//; s/^/  /'
