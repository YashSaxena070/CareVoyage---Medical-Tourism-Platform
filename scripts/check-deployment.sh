#!/usr/bin/env bash
# Checks the files for production with the programs that will read them. Needs Docker, starts nothing that stays.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.."
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT

# Settings with random secrets, and an example value for everything a person fills in
bash scripts/new-production-env.sh carevoyage.example.com "$work/production.env" > /dev/null
sed -i -E 's/^([A-Z0-9_]+)=$/\1=example/' "$work/production.env"
docker compose config --quiet
docker compose --env-file "$work/production.env" config --format json > "$work/compose.json"
for name in SITE_ADDRESS PUBLIC_URL GATE_LOGIN GATE_COOKIE JWT_SECRET ENCRYPTION_KEY DEMO_PASSWORD DATABASE_PASSWORD AI_INTERNAL_TOKEN PAYMENT_WEBHOOK_SECRET; do
  echo "$name=example"
done > "$work/demo.env"
docker compose --env-file "$work/demo.env" --file compose.demo.yaml config --quiet

python3 - "$work" <<'EOF'
import json, pathlib, sys
work = pathlib.Path(sys.argv[1])
config = json.loads((work / "compose.json").read_text())
for name, entry in config["configs"].items():
    (work / f"{name}.yml").write_text(entry["content"])
(work / "images").write_text("".join(f"{name} {service['image']}\n" for name, service in config["services"].items()))
EOF
chmod 755 "$work"; chmod 644 "$work"/*
image() { sed -n "s/^$1 //p" "$work/images"; }
in_image() { docker run --rm --volume "$work:/work:ro" --volume "$PWD/deploy:/deploy:ro" "$@"; }

in_image --env SITE_ADDRESS=carevoyage.example.com "$(image proxy)" caddy validate --adapter caddyfile --config /deploy/Caddyfile
in_image "$(image proxy)" caddy fmt --diff /deploy/Caddyfile
in_image --env SITE_ADDRESS=demo.example.com --env GATE_LOGIN=example --env GATE_COOKIE=example "$(image proxy)" caddy validate --adapter caddyfile --config /deploy/demo/Caddyfile
in_image "$(image proxy)" caddy fmt --diff /deploy/demo/Caddyfile
in_image --volume "$PWD/deploy/monitoring/alerts.yml:/etc/prometheus/alerts.yml:ro" --entrypoint promtool "$(image prometheus)" check config /work/prometheus.yml
in_image --entrypoint amtool "$(image alertmanager)" check-config /work/alertmanager.yml
in_image "$(image blackbox)" --config.check --config.file=/deploy/monitoring/blackbox.yml
echo "All deployment files are valid."
