#!/usr/bin/env bash
# External post-deploy smoke test over public HTTPS: DNS, TLS, the Caddy
# gateway, each app and a database-backed catalog read. Read-only; it sends no
# customer data. Usage: bash infra/smoke-test.sh example.com
set -euo pipefail
domain=${1:?Usage: smoke-test.sh DOMAIN}
[[ "$domain" =~ ^[a-z0-9]([a-z0-9.-]*[a-z0-9])?$ ]] || { echo 'Invalid domain' >&2; exit 2; }
attempts=${SMOKE_ATTEMPTS:-10}
check() {
  local url=$1 expected=$2 body
  for ((attempt = 1; attempt <= attempts; attempt++)); do
    if body=$(curl -fsSL --proto '=https' --max-time 20 "$url") && grep -Fq -- "$expected" <<<"$body"; then
      echo "ok   $url"
      return 0
    fi
    ((attempt == attempts)) || sleep 6
  done
  echo "FAIL $url (expected: $expected)" >&2
  return 1
}
status=0
check "https://$domain/healthz" '"service":"web"' || status=1
check "https://api.$domain/healthz" '"service":"api"' || status=1
check "https://admin.$domain/healthz" '"service":"admin"' || status=1
check "https://api.$domain/v1/public/collections" '"slug":' || status=1
check "https://$domain/en" '<html' || status=1
exit "$status"
