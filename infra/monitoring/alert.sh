#!/usr/bin/env bash
set -euo pipefail
unit=${1:?Specify the failed unit}
[[ "$unit" =~ ^[a-zA-Z0-9_@.:-]{1,128}$ ]] || exit 2
logger -p daemon.crit -- "Stella unit $unit failed; inspect journalctl"

# E-mail alert (owner decision 2026-12: same Gmail SMTP as bookings, no
# Telegram). It runs in a one-off container of the current API image with the
# production SMTP settings, so it still works when the worker or API is the
# thing that failed. The message names only the unit.
email_file=${STELLA_ALERT_EMAIL_FILE:-/etc/stella/alerts/email}
sent=0
if [[ -s "$email_file" ]]; then
  IFS= read -r to < "$email_file" || [[ -n "${to:-}" ]]
  [[ "$to" =~ ^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$ ]] || exit 2
  env_dir=${STELLA_ENV_DIR:-/srv/stella/production/env}
  image=$(docker inspect -f '{{.Config.Image}}' stella-production-api-1 2>/dev/null ||
    docker image ls --format '{{.Repository}}:{{.Tag}}' | grep -m1 -E '/stella-api:[a-f0-9]{40}$' || true)
  script="import { createTransport } from 'nodemailer';
const e = process.env;
await createTransport({ host: e.SMTP_HOST, port: +e.SMTP_PORT, secure: e.SMTP_SECURE === 'true',
  auth: e.SMTP_USER ? { user: e.SMTP_USER, pass: e.SMTP_PASSWORD } : undefined })
  .sendMail({ from: e.SMTP_FROM, to: e.ALERT_TO, subject: 'Stella alert: ' + e.ALERT_UNIT + ' failed',
    text: 'The server reported a failure of ' + e.ALERT_UNIT + '.\nCheck it with: journalctl -u ' + e.ALERT_UNIT + ' -n 50\nSee docs/RUNBOOK.md.' });"
  if [[ -n "$image" ]] && printf '%s\n' "$script" | ALERT_TO=$to ALERT_UNIT=$unit timeout 60 docker run --rm -i \
    --env-file "$env_dir/api.env" -e ALERT_TO -e ALERT_UNIT -w /app/apps/api --entrypoint node \
    "$image" --input-type=module >/dev/null 2>&1; then
    sent=1
  else
    logger -p daemon.err -- 'Stella e-mail alert delivery failed'
  fi
fi

credential=${STELLA_ALERT_WEBHOOK_FILE:-/etc/stella/alerts/webhook-url}
if [[ ! -s "$credential" ]]; then
  (( sent )) && exit 0
  # Production failures must reach an operator, not only the journal (audit INF-01).
  [[ "$unit" != *@production.* ]] || { logger -p daemon.crit -- 'Stella production alert webhook missing'; exit 1; }
  exit 0
fi
IFS= read -r url < "$credential" || [[ -n "${url:-}" ]]
[[ "$url" =~ ^https://[a-zA-Z0-9._-]+(/[a-zA-Z0-9._~:/%?\&=+@-]*)?$ ]] || exit 2
payload=$(printf '{"event":"stella_unit_failed","unit":"%s"}' "$unit")
# Send only the unit name. Suppress remote bodies and keep the URL out of argv.
if ! printf 'url = "%s"\n' "$url" | curl --config - --proto '=https' \
  --silent --fail --output /dev/null --max-time 8 --retry 2 --retry-max-time 20 \
  --header 'Content-Type: application/json' --data-binary "$payload"; then
  logger -p daemon.err -- 'Stella external operational alert delivery failed'
  exit 1
fi
