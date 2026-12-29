# Operations runbook

Runtime preparation: [VPS setup](../infra/server-setup.md). Releases go from
`main` straight to `production` ([ADR 0002](adr/0002-direct-production-release.md)).
There is no staging on the VPS (retired 2026-12); test on a local copy. The staff
dashboard is implemented; local verification and remaining acceptance gates
are in [admin verification](admin-verification.md).

## Release

1. Branch from `main`, open a pull request into `main`.
2. The required **Checks / verify** passes (lint, security, typecheck + build,
   unit, integration, browser ×3 viewports, full-stack E2E — in parallel).
3. Merge. **Release to production** runs on that exact commit: builds and pushes
   the SHA images once, reruns the suite against those images, deploys them,
   then runs `infra/smoke-test.sh` against the public site.

Expected time from merge to live: about 25 minutes. A documentation-only merge
(Markdown in `docs/`, `audit/`, `reports/`, `research_notes/` or the root) runs
lint and security only and deploys nothing. A `vX.Y.Z` tag is optional: it must
name a released `main` commit and only lists its image digests — it never
rebuilds or deploys.

The deploy script snapshots each release's proxy configuration, backs up first,
runs migrations once before the new API, waits for all readiness/heartbeat
probes and the website/API consistency check, and restores the previous
images/proxy snapshot on failure. It never automatically reverses database
migrations; migrations must remain compatible with the previous release. A
first-deploy failure stops applications and keeps the DB. Previous/current
release records update only after successful health.

Production refuses a SHA that is not on `origin/main` (the entry point fetches
first) and images whose `org.opencontainers.image.revision` label is not that
SHA. Rollback is exempt from both.

## Diagnose and roll back

- **Automatic.** A failed health gate restores the previous images inside
  `deploy.sh`; a failed external smoke test rolls back from the workflow.
- **One click.** GitHub → Actions → **Release to production** → Run workflow →
  `rollback` returns to the previous release (running again rolls forward).
  `redeploy` + a SHA returns to any earlier commit that was released
  successfully from `main` (not to images built before 2026-12-02 — use
  `rollback` for those).
- **On the server**, as `deploy` from `/srv/stella/repo`:

```bash
bash infra/monitoring/check.sh production
bash infra/deploy-release.sh production --rollback
bash infra/deploy-release.sh production 0123456789abcdef0123456789abcdef01234567
bash infra/smoke-test.sh stellasharmtours.com
```

Use an actual released SHA, never the sample. If a rollback itself fails health,
`deploy.sh` prints "manual incident response required": keep the database,
check `docker compose ps` / logs for the failing service, and restore from the
pre-deploy dump in `production/backups/` only if data is damaged (see backups
below — restore and verify in a local copy first).

**Website cache.** The web container keeps its Next data cache in memory
(`tmpfs`), so a restart or deploy starts it empty and withdrawn trips/pages can
never be served from an old copy. Releases before 2026-11-24 used a `webcache`
volume; after the first deploy of the new compose file remove the leftover:
`docker volume rm stella-production_webcache stella-staging_webcache`.

The release entry point archives the exact commit’s `infra/` directory under
`/srv/stella/release-checkouts/<SHA>`. It leaves the shared Git checkout in place.
Each environment holds its own deploy lock for migrations, backup, health checks
and rollback. The migration service uses the API image and bootstraps the worker
queues as well as database migrations. Migration `0009` records bundled core
translation provenance and prevents the worker from writing machine translations
in the seven core languages. The recipient push queue is created by the same
migration service.

For a fresh environment, deploy the scoped database roles with the API and
worker images from the same release. For an existing environment running
images from before migration 0006, first stage a compatibility release with
the updated API and worker and the additive SQL objects, then rehearse rollback
to that compatible release before applying the narrower grants. Earlier
workers use direct queries that require the old broad permissions. Keep a
compatible image available for rollback once the new grants are in force.

**Migrations `0017`/`0018` (SEO phase 3).** Additive: new tables
`content_pages`, `visibility_measurements` and `verification_facts`; no existing
table changes. Since phase 3, `pnpm db:migrate` first compares the database's
applied migrations with the journal and stops with an error naming any
unapplied file older than the newest applied one (Drizzle would skip it
silently). This protects the Google Reviews branch: its `0014`/`0016` carry
older timestamps than `0017`/`0018`. Deploy Google Reviews first, or re-stamp
its migrations after `0018` (new numbers and journal `when`) before merging.
The error message prints the alternative: apply each file by hand and record
its hash and timestamp in `drizzle.__drizzle_migrations`. Rollback after
reverting the code: `DROP TABLE verification_facts, visibility_measurements,
content_pages;` and delete their two rows from `drizzle.__drizzle_migrations`.

**Migration `0015` (search keywords).** Additive and backward compatible: two
nullable `jsonb` columns, then a backfill that only fills empty columns of
existing trips/collections by slug. Its journal timestamp sits between `0013`
and `0014_request_display_currency` on purpose, so environments at `0013`
(production) apply both in later releases. Drizzle skips a migration whose
timestamp is older than the newest one already applied, so a development
database that already ran `0014` or later must apply it once by hand (safe to
repeat): `psql "$DATABASE_URL" -f packages/db/drizzle/0015_search_keywords.sql`.
Branches adding new migrations after it must be generated on top of it.

**Migrations `0019` (request display currency) and `0020` (Google reviews).**
Google Reviews was developed as `0014`/`0016`, but those numbers collided with
`main`'s `0015` (two snapshots on the same parent; `drizzle-kit check`
rejects it) and sat before SEO's `0017`/`0018`. It had never been applied to
staging or production, so in the 2026-11-28 integration it was re-stamped
after `0018`: `0019` is the old `0014` SQL verbatim (currency column, check,
and the recreated `worker_request_notification` function), `0020` is the old
`0016` verbatim; their snapshots were regenerated by drizzle-kit on top of
`0018` and `drizzle-kit generate` reports no drift. Production/staging (at
`0013` or `0015`) apply `0015`→`0020` in order. A **local development
database** that already ran the old `0014`/`0016` cannot run `0019`/`0020`
(the columns exist; the batch rolls back): recreate it, or record the two new
files by hand after checking the columns exist —
`INSERT INTO drizzle.__drizzle_migrations (hash, created_at) VALUES (…)` with
the hash/`when` printed by the migrate guard.

To inspect an environment safely without printing secrets:

```bash
source infra/lib.sh
load_environment production
compose ps
compose logs --tail 100 api worker
```

Do not publish raw logs or run `compose config` without `--quiet` in CI/chat:
resolved config contains secrets. There are no HTTP access logs with request
bodies or query strings. App logs must contain codes/counts, not names/phones,
auth links or tokens. Public `/healthz` is liveness; internal `/readyz` checks
API/DB reachability. Worker heartbeat advances only after a successful DB outbox
poll. Admin probes do not replace an authenticated dashboard workflow check.

## Re-encode existing videos

New uploads use the current encoder settings at once. Videos already on the site
keep their files until they are re-encoded from the untouched originals. Each new
encoder version writes to a new folder, and the site switches to it only when
that video is finished. A video whose re-encode fails keeps its old files online.

Run this after the release with the new encoder is live, as `deploy` on the
server, at a quiet hour. The worker encodes one video at a time. Do not run the
script twice in a row: a repeat rewrites the files that are now live.

```bash
cd /srv/stella/repo && bash      # a subshell: lib.sh turns on strict mode
source infra/lib.sh && load_environment production
sql() { compose exec -T postgres psql -U stella_migrate -d "$POSTGRES_DB" -v ON_ERROR_STOP=1 "$@"; }
bash infra/backup/backup.sh production
df -h "$DATA_DIR"                # three files per video: allow about 20 MB each

# 1. Save which files each video uses now (needed to roll back).
snapshot="$HOME/video-variants-$(date +%F-%H%M).tsv"
sql -c "copy (select id, variants from media where kind='video' and archived_at is null and variants ? 'mp4_v') to stdout" > "$snapshot"
wc -l "$snapshot"

# 2. Restart the 30-day clock of the old folders. The Sunday clean-up removes
#    unused folders by age, so without this the old files could go within days.
sql -At -c "select split_part(variants->>'mp4_v','/',1) || '/' || split_part(variants->>'mp4_v','/',2) from media where kind='video' and archived_at is null and variants ? 'mp4_v'" \
  | compose exec -T worker sh -c 'cd /srv/stella/media && xargs -r touch -c'

# 3. Try one video first, then look at it on the site. Each video gets three
#    files: mp4_v, mp4_h and mp4_f; all must be level 40 and 30/1 fps (ffprobe).
sql -c "insert into outbox (name, data) values ('media.process', jsonb_build_object('mediaId', 'MEDIA_ID'))"

# 4. Queue the other published videos. The filter skips those already done:
#    mp4_f exists only since encoder version 6. For a later version, use
#    `compose run --rm --no-deps migrate node --import tsx scripts/reprocess-videos.ts`
#    after a trial on a video you archive or accept being encoded twice.
sql -c "insert into outbox (name, data) select 'media.process', jsonb_build_object('mediaId', id) from media where kind='video' and archived_at is null and rights_status <> 'unknown' and sha256 is not null and not coalesce(variants ? 'mp4_f', false)"

# 5. Follow progress; done when nothing is created, active or in retry.
sql -c "select state, count(*) from pgboss.job where name='media.process' group by 1"
compose logs --since 30m worker
```

**Roll back the videos** (within 30 days of step 2). Wait until step 5 shows no
waiting jobs, then point every video at its old files again. In a new session,
repeat the first three commands above and set `snapshot` to the saved file:

```bash
{ echo 'begin; create temp table old (id uuid, variants jsonb); copy old from stdin;'
  cat "$snapshot"; echo '\.'
  echo "update media m set variants = old.variants from old where m.id = old.id and m.archived_at is null;"
  echo "insert into outbox (name, data) values ('revalidate.web', '{\"tags\":[\"site\",\"collections\"]}');"
  echo 'commit;'; } | sql
```

This also undoes trims or focal points changed after the snapshot; save those
videos again in the dashboard. After 30 days, release the old encoder settings
and run the script again: originals are never changed.

Rolling back the release alone does not change videos that were re-encoded.

## Backup and monthly restore drill

```bash
bash infra/backup/backup.sh production
# Load owner-only backup.env in a private shell, then:
restic snapshots --tag stella-production
bash infra/backup/restore-snapshot.sh SNAPSHOT_ID /srv/stella/recovery-YYYYMMDD
```

`restore-snapshot.sh` requires an explicit snapshot ID and a **new** directory,
runs `restic check` and verifies restored files.

**Read access to originals (one-time, on a new server).** Uploaded originals
belong to the app (uid/gid 1000). The backup runs as `deploy` and reads them
through a read-only group; it never runs as root:

```bash
sudo groupadd -g 1000 stella-media   # the app's gid
sudo usermod -aG stella-media deploy
sudo chmod 750 /srv/stella/production/originals   # app writes, group reads, others nothing
```

Validated uploads are stored `0640` (owner writes, group reads). Without this
the backup stops with "cannot read …/originals" instead of skipping files.

**Local copy for testing and restore drills** (never on the production server):
restore the dump into a throwaway PostgreSQL container on another machine, apply
`infra/backup/scrub-local-copy.sql` (deletes requests, sessions, staff
identities, auth tokens, outbox, audit/revisions/drafts, reviews and the job
schema), create a local test owner and copy processed public media. Mail goes to
a local Mailpit. Never copy env files, keys or originals' private material. Test
an actual image and video after restore, plus all seven core locales, totals,
auth and a synthetic booking. Record snapshot ID, age, restore duration and
result. The local dump drill is not evidence of an off-site/provider restore.

Local dumps are kept for 7 days; encrypted snapshots retain 7 daily, 4 weekly and
12 monthly. A backup without off-site credentials logs a warning; production
monitoring fails until an off-site success exists within 26 hours. Track backup
encryption keys separately in the owner's vault. Monitor failed systemd units.

> **TODO (before relying on production — audit INF-01/INF-02).** The production
> server has neither the off-site backup nor the operator alert webhook yet, so
> `infra/monitoring/check.sh` (which `deploy.sh` runs and rolls back on) has two
> temporary opt-outs:
>
> - `OFFSITE_BACKUP=pending` in `/srv/stella/production/compose.env` turns the
>   off-site check into a warning. Without it the check fails.
> - A missing `/etc/stella/alerts/webhook-url` only logs a warning.
>
> Once restic and the webhook are configured and one off-site backup has
> succeeded, remove `OFFSITE_BACKUP=pending` from compose.env and make the
> webhook check fatal again in `check.sh`.

**Erasure after a restore.** Backups keep customer requests for up to 12 months,
including requests later erased on request. Every erasure records a keyed hash
of the phone number and its time in `privacy_erasures` (never the number). The
API re-applies the ledger at start-up, removing restored requests created at or
before each erasure and logging `Re-applied privacy erasures after a restore`.
After a production recovery, confirm that log line (or that none was needed)
before reopening the site. The privacy notice must state the backup retention
period; the owner approves that wording with the legal text.

## Monitoring and maintenance

Optional self-hosted tools are in `infra/monitoring/docker-compose.tools.yml`.
Pin images, provide separate analytics DB credentials, initialize tools through
SSH tunnels and change defaults before exposing any dashboard. There is no
Docker socket mount. Uptime Kuma probes the public home, one trip, API health,
TLS expiry and the systemd checks; configure and test real notifications.
Umami has no visitor cookies. Enable its script only after configuring the
real website ID and approved stats origin/CSP; no invented analytics ID ships.
Private `SENTRY_DSN` values can be set in api/web env files and optional
`admin.env`. The minimal Sentry/GlitchTip envelope transport sends only a known
event code, service and generated event ID/time, capped at 30 events/minute per
process; it does not accept raw error or customer data. Browser reports use an
Origin-checked, bounded same-origin endpoint; failures never break the app.
Actual ingestion/alert delivery remains an operator acceptance gate. This is
not a full SDK, stack trace, replay or performance tracing deployment.

Set `UMAMI_SCRIPT_URL=https://stats.REAL_DOMAIN/script.js` and the real
`UMAMI_WEBSITE_ID` in web.env only after configuring self-hosted Umami. The
runtime script loads from that origin; CSP permits only that matching stats origin
(public pages use script hashes, not nonces: they are static).
The pre-send guard excludes previews, confirmations and My trip, strips queries,
hashes and referrer paths and allowlists event data. Defaults load no tracker.
Use `infra/caddy/tools.caddy.example` for public collection endpoints and an
authenticated dashboard after changing defaults. Owner operational mail supports
EN/IT/ES/FR/DE/RU/TR through `OWNER_REPORT_LOCALE`; scheduled Monday 09:05 Cairo.

Every `check.sh` run (the 5-minute monitor and the post-deploy gate) also
compares six trips per run, rotating through the catalog, between the API and
the rendered website: availability and the priced offers. A difference that
lasts past the 60-second cache window fails the check and alerts. Each
accepted cache refresh is logged by the web container as a
`{"event":"cache_revalidated",...}` line (tag names only). If the alert fires:
compare `docker compose logs web | grep cache_revalidated` with the staff edit
time; restarting the web container clears its cache safely.

Quarterly: review dependency/image pins and runtime Node/Postgres minor versions,
staff roles/keys, disk, dead content, secret rotation and restore evidence.

## Incidents

File-04 security upgrade: run the additive DB migration before starting new
API/workers. Session IDs now use HMAC-SHA-256 keyed by `SESSION_SECRET`; existing
staff cookies need a fresh login. Rotating that secret invalidates all active
cookies immediately. Never rotate `TOTP_ENC_KEY` without a planned encrypted-secret
migration/recovery procedure. Device recognition is notification-only (90 days),
not a trusted login factor. New-device email uses `OWNER_REPORT_LOCALE` and the
actual account email; test delivery before launch. Dashboard routes arrive in 05.

Privacy requests: verify the requester before export/erase. The authenticated
API exposes `POST /v1/admin/privacy/requests/export` with `{phone}` and
`POST /v1/admin/privacy/requests/erase` with `{phone,confirm:true}`. Both require
owner/manager, recent reauthentication, admin Origin and CSRF. Keep exports
private, transfer only to the verified requester and delete local copies under
the approved retention procedure. No Undo exists for privacy erasure. Review
already-delivered staff mail/WhatsApp separately. Record erasure references in
the owner's restricted process and reapply them after restoring any older backup
before bringing production online; define backup expiry/retention before launch.
Do not put customer identifiers in tickets, Git, URLs or general audit notes.

`pnpm privacy:prepare` adds unpublished seven-locale drafts only if the privacy
page has no blocks. It never overwrites staff drafts or published copy. Complete
the legal review checklist in `data/privacy-draft.json` before publication.
Local scan procedure and external gates: `docs/security-verification.md`.

## Dashboard access and notifications

Generated deployment config now includes required `env/admin.env` with
`SITE_URL` and `PUBLIC_API_URL`. For an existing environment add this file with
owner-only permissions; preserve the existing database/auth credentials. API
`ADMIN_ORIGIN` must exactly match the dashboard origin. `/readyz` checks browser
URLs as well as the internal API. Configure HTTPS before real staff access.

The original owner link is written privately during seed. Never reseed to reset a
password. On generated localhost development only, `pnpm admin:setup-link`
refreshes an unfinished owner's one-use setup token; an established password is
preserved. Use dashboard reset/invite flows and the configured mail transport for
other accounts. Role changes revoke existing sessions.

### Staff sign-in: e-mail and password only

Owner decision 2026-12-10: staff sign in with e-mail and password, with no
browser password in front of the admin site and no two-step verification for
any account. What protects the sign-in:

- **HTTPS only**, HSTS, and session/CSRF cookies that are `Secure`,
  `HttpOnly` and `SameSite=Strict`.
- **Strong passwords.** At least 12 characters (setup and reset links), hashed
  with Argon2id.
- **Guessing.** Wrong passwords are limited per address and per account and
  address; after 5 failures from unknown devices an account slows down
  progressively (30 s doubling to 15 min) regardless of address, while that
  user's recognized devices are never slowed.
- **Same-origin staff API.** `/v1/admin/*` is served only through the admin
  host; the public API host answers 404 for it. Deploys and rollbacks set
  `PUBLIC_API_URL` in `env/admin.env` to match the release.
- **New-device e-mail.** A sign-in from an unrecognized device e-mails the
  account owner.

A lost password is reset from the sign-in page (e-mail link) or by the owner
from the team page. To turn the browser password or two-step verification back
on, revert this change (git history: `feat/admin-password-only`).

Optional push: generate a VAPID pair with the installed `web-push` library in a
trusted terminal, store the private output outside Git, and set
`VAPID_PUBLIC_KEY` on API and worker. Set matching `VAPID_PRIVATE_KEY` and
`VAPID_SUBJECT` (`mailto:` address or HTTPS URL) **only on the worker**. All three
worker values are required together. Restart API/worker, then each staff member
enables notifications under My account on their own installed HTTPS dashboard.
No keys are provisioned/enabled by local acceptance. Push payloads contain a
locale only; customer names/phones/references never reach push providers. Push
and mail use independent durable queues; a push failure cannot prevent mail.
Each installation receives its own retryable job. A failed installation does not
cause completed deliveries for other installations to be retried.
Only active owner/manager/sales accounts receive push. Revoking all sessions
removes subscriptions; browsers may re-enable them after signing in again.

Content/price/status writes return their exact revision IDs for a 10-second Undo
action, available inside an open sheet as well as the toast. Item history and
Activity → History provide later restore; large price changes and sensitive
settings still require their normal confirmation/reauthentication. Restore itself
creates a revision. New trip/collection/hero Undo archives the draft; FAQ Undo
returns it to draft. Password changes, recovery use, session revocation, user
offboarding and privacy erasure intentionally have no reversal that resurrects
credentials or erased personal data. Verify a requester before privacy export;
downloaded CSV/JSON files remain the operator's private responsibility.

Compromised account: disable it, revoke all sessions, review audit/revisions,
rotate affected secrets and SSH keys, recover approved content. Site down:
check dependency probes, disk, worker/queue, then previous images. Data loss:
restore and verify on a **local copy first**; production recovery is a separate
deliberate operator action with a fresh safety backup and a maintenance window.

### Alert e-mail (audit 2026-12)

Alerts go to the address in `/etc/stella/alerts/email`, sent through the production SMTP settings in `env/api.env`. Set or change it with:

```bash
sudo install -d -m 700 /etc/stella/alerts && echo 'owner@example.com' | sudo tee /etc/stella/alerts/email >/dev/null && sudo chmod 600 /etc/stella/alerts/email
sudo systemctl start stella-alert@test-from-runbook.service   # sends a test alert e-mail
```

If the SMTP login itself is broken, the alert can't be e-mailed. It is still logged as critical (`journalctl -p crit`), and the 5-minute monitor keeps failing until mail works again.
