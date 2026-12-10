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
# Expects an exact HTTP status (no redirects followed).
check_status() {
  local url=$1 expected=$2 code
  for ((attempt = 1; attempt <= attempts; attempt++)); do
    code=$(curl -sS -o /dev/null -w '%{http_code}' --proto '=https' --max-time 20 "$url" || true)
    if [[ "$code" == "$expected" ]]; then
      echo "ok   $url ($code)"
      return 0
    fi
    ((attempt == attempts)) || sleep 6
  done
  echo "FAIL $url (expected HTTP $expected, got $code)" >&2
  return 1
}
status=0
check "https://$domain/healthz" '"service":"web"' || status=1
check "https://api.$domain/healthz" '"service":"api"' || status=1
check "https://admin.$domain/healthz" '"service":"admin"' || status=1
# The dashboard must still ask for the browser password: a missing gate file
# would otherwise leave it open with no error (audit 2026-12 N5).
# A manual rollback/redeploy (GitHub's workflow_dispatch) goes back to an
# earlier release, which may predate the gate: report it without failing the
# run. SMOKE_ADMIN_GATE=warn does the same by hand.
if [[ ${SMOKE_ADMIN_GATE:-} == warn || ${GITHUB_EVENT_NAME:-} == workflow_dispatch ]]; then
  check_status "https://admin.$domain/" 401 ||
    echo "WARN the admin dashboard has no browser password in this release" >&2
else
  check_status "https://admin.$domain/" 401 || status=1
fi
check "https://api.$domain/v1/public/collections" '"slug":' || status=1
check "https://$domain/en" '<html' || status=1
exit "$status"
