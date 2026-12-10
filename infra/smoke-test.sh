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
# Expects an exact HTTP status (no redirects followed) and, if given, a text
# in the body.
check_status() {
  local url=$1 expected=$2 text=${3:-} code body
  for ((attempt = 1; attempt <= attempts; attempt++)); do
    body=$(curl -sS --proto '=https' --max-time 20 -w '\n%{http_code}' "$url" || true)
    code=${body##*$'\n'}
    if [[ "$code" == "$expected" ]] && { [[ -z "$text" ]] || grep -Fq -- "$text" <<<"$body"; }; then
      echo "ok   $url ($code)"
      return 0
    fi
    ((attempt == attempts)) || sleep 6
  done
  echo "FAIL $url (expected HTTP $expected${text:+ with $text}, got $code)" >&2
  return 1
}
status=0
check "https://$domain/healthz" '"service":"web"' || status=1
check "https://api.$domain/healthz" '"service":"api"' || status=1
check "https://admin.$domain/healthz" '"service":"admin"' || status=1
# Staff sign in with e-mail and password only (owner decision 2026-12-10):
# the login page opens with no browser password, and the staff API answers
# through the admin host (401 without a session; no login attempt is made).
# A manual rollback/redeploy (workflow_dispatch) may return to a release that
# still had the browser password: report it there without failing the run.
admin_login=0
check "https://admin.$domain/" 'Stella Admin' || admin_login=1
check_status "https://admin.$domain/v1/admin/me" 401 '"UNAUTHENTICATED"' || admin_login=1
if ((admin_login)); then
  if [[ ${GITHUB_EVENT_NAME:-} == workflow_dispatch ]]; then
    echo "WARN the admin login page is not open without a browser password in this release" >&2
  else
    status=1
  fi
fi
check "https://api.$domain/v1/public/collections" '"slug":' || status=1
check "https://$domain/en" '<html' || status=1
exit "$status"
