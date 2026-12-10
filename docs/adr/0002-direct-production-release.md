# ADR 0002 — Release from main straight to production

Status: accepted, 2026-12-02 (owner request). Supersedes the staging-promotion
part of ADR 0001 and the staging acceptance gate (audit 2026-11-24 SEC-02).

## Context

A one-line change took 3–4 hours to reach the site. The ~45-minute suite ran in
one serial job, five to six times per change: on the pull request, twice on the
`develop` push (`ci.yml` and again inside `release.yml`), again on the
`develop` → `main` pull request, and twice more for the `main` push and the
`v*` tag — although the tag only promoted images that already existed. On top
came a manual `accept-staging.sh` on the VPS and a GitHub approval click. The
server deploy itself takes about one minute.

## Decision

Feature branch → pull request into `main` → `verify` passes → merge → the same
workflow run builds the images once, tests those exact images, deploys them to
production, then smoke-tests the public site.

- **One suite per commit, in parallel jobs.** `ci.yml` splits lint, security,
  typecheck + build, unit (+ deploy/rollback scenarios), integration, the
  browser suite (one runner per viewport) and the full-stack E2E. `verify` is
  the only required check. Only Markdown in `docs/`, `audit/`, `reports/`,
  `research_notes/` or the repository root may skip the test jobs; lint and the
  security scans always run.
- **Build once.** On `main`, the `images` job pushes
  `ghcr.io/<owner>/stella-{web,admin,api}:<sha>` (labelled
  `org.opencontainers.image.revision=<sha>`); integration and E2E pull and test
  those images, and production runs them. Pull requests build locally from the
  shared layer cache and push nothing. A re-run reuses existing SHA images.
- **Tags never rebuild, retest or deploy.** A `v*.*.*` tag is checked: on
  `main`, has a successful release run, and its image digests are listed.
- **`develop` and the staging release path are removed.** The staging slot on
  the VPS stays only as the scrubbed restore-drill target (`restore-to-staging.sh`),
  which now migrates with the release production runs.

## Safeguards that replace staging acceptance

| Before                                                            | Now                                                                                                                                  |
| ----------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| Production refuses SHAs without `staging/releases/accepted/<SHA>` | `deploy.sh` refuses any SHA not on `origin/main` (the entry point fetches first); rollback exempt                                    |
| Images promoted from staging                                      | `deploy.sh` refuses images whose revision label is not the requested SHA                                                             |
| Manual staging browsing                                           | Full E2E (booking, languages, admin, SEO) against the exact release images before deploy                                             |
| —                                                                 | External smoke test (web, API, admin, DB-backed catalog, home page); failure rolls back automatically                                |
| `deploy.sh` health gate + automatic restore                       | Unchanged: backup before migrate, forward-only migrations, health + website/API consistency gate, restore previous images on failure |
| `deploy.sh --rollback` on the server                              | Same, plus the **Release to production → Run workflow → rollback** button, which runs the previous release's own archived scripts    |

Unchanged: protected `main` with the required `verify` check, SSH host pinning,
environment-scoped deploy secrets, deploy locks, backups.

## Consequences

- Nothing is tried on a production-like host before production; the E2E job
  (production compose file, seeded data, real images) and the automatic
  rollback carry that risk. Migrations must stay compatible with the previous
  release (expand/contract), as before.
- A `main` commit whose checks fail is never deployed; fix forward with a new
  pull request.
- Images released before this change have no revision label, so returning to
  one uses `rollback`, not `redeploy`.
