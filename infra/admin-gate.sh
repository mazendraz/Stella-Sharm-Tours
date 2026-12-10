#!/usr/bin/env bash
# Show where the admin gate password is, or replace it (audit 2026-12 SEC-01).
#   infra/admin-gate.sh production            # check the gate is installed
#   infra/admin-gate.sh production --rotate   # new password, reload Caddy
set -euo pipefail
# shellcheck source=infra/lib.sh
source "$(dirname -- "$0")/lib.sh"
load_environment "${1:?Usage: infra/admin-gate.sh production [--rotate]}"
lock_environment
if [[ "${2:-}" == --rotate ]]; then
  compose exec -T caddy rm -f /config/stella-admin-auth.caddy
fi
ensure_admin_gate
compose exec -T caddy caddy reload --config /etc/caddy/Caddyfile
echo "Admin gate active. Credentials: $ENV_DIR/admin-gate.txt"
