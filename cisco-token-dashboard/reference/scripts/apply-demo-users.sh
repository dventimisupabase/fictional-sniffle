#!/usr/bin/env bash
# Usage: scripts/apply-demo-users.sh local|hosted
# local  : password "demo-password", applied to the local stack
# hosted : password from DEMO_PASSWORD in .env.hosted (created on first run), applied to the linked project
set -euo pipefail
cd "$(dirname "$0")/.."
target="${1:?usage: apply-demo-users.sh local|hosted}"
tmp="$(mktemp)"; trap 'rm -f "$tmp"' EXIT
case "$target" in
  local)
    sed 's/__DEMO_PASSWORD__/demo-password/' scripts/demo-users.sql.tmpl > "$tmp"
    docker exec -i "supabase_db_$(grep -m1 '^project_id' supabase/config.toml | cut -d'"' -f2)" psql -U postgres -v ON_ERROR_STOP=1 -q < "$tmp"
    echo "local demo users ready (password: demo-password)" ;;
  hosted)
    grep -q '^DEMO_PASSWORD=' .env.hosted || printf 'DEMO_PASSWORD=%s\n' "$(openssl rand -base64 18 | tr -d '/+=')" >> .env.hosted
    pw="$(grep '^DEMO_PASSWORD=' .env.hosted | cut -d= -f2)"
    sed "s/__DEMO_PASSWORD__/$pw/" scripts/demo-users.sql.tmpl > "$tmp"
    supabase db query --linked -f "$tmp" >/dev/null
    echo "hosted demo users ready (password is DEMO_PASSWORD in .env.hosted)" ;;
  *) echo "usage: apply-demo-users.sh local|hosted"; exit 2 ;;
esac
