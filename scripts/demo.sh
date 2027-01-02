#!/usr/bin/env bash
# The demo server with fictional data, see docs/09-demo-server.md.
#
#   scripts/demo.sh new <domain>   create .env.demo with random secrets. "localhost" is for a trial on your own computer
#   scripts/demo.sh up             build and start, also after an update of the code
#   scripts/demo.sh access         show the address and the passwords
#   scripts/demo.sh reset          delete what visitors have changed and start with fresh demo data
#   scripts/demo.sh status | logs | stop
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.."

settings=.env.demo
compose() { docker compose --env-file "$settings" --file compose.demo.yaml "$@"; }
setting() { sed -n "s/^$1=//p" "$settings" | tail -1; }
secret() { openssl rand -hex "${1:-32}"; }
need_settings() { [ -f "$settings" ] || { echo "$settings is missing. Create it with: scripts/demo.sh new <domain>"; exit 1; }; }

new() {
  local domain="${1:-}" gate
  [[ "$domain" =~ ^[a-z0-9.-]+$ ]] || { echo "Usage: scripts/demo.sh new <domain>, without https://"; exit 1; }
  # The database was created with the secrets in this file
  [ ! -e "$settings" ] || { echo "$settings already exists and was not changed."; exit 1; }
  umask 077
  gate=$(secret 10)
  {
    echo "# Secrets of the demo server, made by scripts/demo.sh. Never commit this file."
    if [ "$domain" = localhost ]; then
      echo "PUBLIC_URL=http://localhost:3000"
      echo "SITE_ADDRESS=:80"
      echo "HTTP_BIND=127.0.0.1:3000"
      echo "HTTPS_BIND=127.0.0.1:3443"
      # Without https
      echo "COOKIE_SECURE=false"
      echo "GATE_COOKIE_FLAGS="
    else
      echo "PUBLIC_URL=https://$domain"
      echo "SITE_ADDRESS=$domain"
    fi
    echo "# The door: user name demo"
    echo "GATE_PASSWORD=$gate"
    echo "GATE_LOGIN=$(printf 'demo:%s' "$gate" | openssl base64 -A)"
    echo "GATE_COOKIE=$(secret)"
    echo "# All demo accounts"
    echo "DEMO_PASSWORD=$(secret 8)"
    echo "JWT_SECRET=$(secret)"
    echo "ENCRYPTION_KEY=$(secret)"
    echo "DATABASE_PASSWORD=$(secret)"
    echo "AI_INTERNAL_TOKEN=$(secret)"
    echo "PAYMENT_WEBHOOK_SECRET=$(secret)"
    echo "# Optional: answers of a language model in the assistant"
    echo "AI_LLM_ENABLED=false"
    echo "GROQ_API_KEY="
    echo "# Optional: PAYMENT_PROVIDER=razorpay with a test key (rzp_test_...)"
    echo "PAYMENT_PROVIDER=sandbox"
    echo "RAZORPAY_KEY_ID="
    echo "RAZORPAY_KEY_SECRET="
  } > "$settings"
  echo "$settings was created. Next: scripts/demo.sh up"
}

access() {
  echo "Address          $(setting PUBLIC_URL)"
  echo "Door             demo / $(setting GATE_PASSWORD)"
  echo "Demo accounts    for example admin@carevoyage.example / $(setting DEMO_PASSWORD)   (list: README.md)"
}

up() {
  # One after the other, because building all at once needs too much memory on a small server
  for service in backend ai frontend; do compose build "$service"; done
  compose up --detach --wait --wait-timeout 900
  # A changed Caddyfile is only read by a new container
  compose up --detach --wait --force-recreate --no-deps proxy
  access
}

case "${1:-}" in
  new) new "${2:-}" ;;
  up) need_settings; up ;;
  access) need_settings; access ;;
  reset)
    need_settings
    compose down
    # Only the data. The certificates stay, because new ones are limited to a few each week
    docker volume rm --force carevoyage-demo_database carevoyage-demo_storage
    compose up --detach --wait --wait-timeout 900
    ;;
  status) need_settings; compose ps ;;
  logs) need_settings; compose logs --tail 200 "${@:2}" ;;
  stop) need_settings; compose down ;;
  *) sed -n '2,9s/^# \{0,1\}//p' "${BASH_SOURCE[0]}"; exit 1 ;;
esac
