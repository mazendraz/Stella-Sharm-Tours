# Stella admin handoff implementation plan

**Goal**  
Give Stella staff a practical daily workspace for requests, trips, prices and website updates.

**Architecture**  
Extend the current Next.js admin and Hono API. Use existing route guards, revisions, publishing and translation contracts. The owner’s December 2 admin redesign brief defines the scope.

## Starting point

The admin already has a responsive shell, trip visibility switches, inline pricing, package itinerary controls, translated content fields, upload processing, draft/publish actions and a guarded navigation layer. The request API stores the estimate, travel dates, itinerary, contact fields and status separately. Confirmed request counts must use the time of confirmation where that history is available. A request estimate remains labeled as an estimate after confirmation.

Keep admin UI locale separate from public content locale. Preserve current route aliases, customer data, price units, API permission checks and the on-request handling for whole-vehicle and unknown fares. Provide copy in the seven core languages and Arabic for the dashboard.

## Phase 1 · Daily operations

- [x] Use real request and catalog data for the overview and place website setup under Website.
- [x] Make request filters, contact actions, allowed transitions and the estimated price easy to identify.
- [x] Add direct navigation to packages and categories and expose trip actions on each row.
- [x] Put price edits and the bulk-change review in focused workflows with accurate save feedback.
- [x] Verify visibility, pricing, request filters and RBAC before Phase 2.

## Phase 2 · Editing and Arabic

- [x] Group trip editor sections around staff tasks and use the existing draft and publish APIs in a resumable creation wizard.
- [x] Refine the package itinerary builder and category management while preserving existing pricing and public collection behavior.
- [x] Improve media and translation entry points using the current validation and review paths.
- [x] Add Arabic admin UI with persistent locale and RTL while keeping all public content locales.
- [x] Verify shared fields, draft recovery, packages, media and translated layouts before Phase 3.

Use the existing trip record as the draft once the name and category are accepted. Preserve existing bookmarks to price, media, schedule and history sections. Keep translation editing scoped to the public locale selected in the editor. Changing dashboard language only changes administrative labels and text direction.

## Phase 3 · In-app guidance

- [x] Add a permission-aware searchable guide catalog and persistent help entry.
- [x] Use stable target IDs and explicit success signals. Support route transitions, late targets, scrolling, accessible prompts, and recovery.
- [x] Cover real workflows across requests, catalog, media, translations and site settings (55 guides; no logo guide because the admin has no logo setting).
- [x] Verify completion, cancellation and missing targets before Phase 4.

Guide steps observe visible dashboard controls and successful administrative writes. They may navigate through the shared unsaved-change guard and scroll to a target. They do not invoke write operations or open customer contact links themselves.

## Phase 4 · Acceptance and handoff

- [x] Run lint, type checks, unit, integration, build and browser tests.
- [x] Check English LTR and Arabic RTL at 390, 768 and 1440 pixels and test the public regressions.
- [x] Record evidence, screenshots when possible, any limitations and deployment and rollback requirements.

## Review focus

- Granting access in the interface must agree with server RBAC.
- Merely opening a contact link must never change request status.
- Live prices, drafts, and publication must retain their existing validation and audit paths.
- Arabic display must never substitute Arabic into the seven-language content editor.
- A walkthrough must never execute a mutation or claim an asynchronous save succeeded without evidence.

## Verification log

- Phase 1 PostgreSQL integration startup stopped before tests because no working container runtime was available. Docker Desktop reported that its launcher registry entry was missing. The development browser and PostgreSQL checks require a running local or disposable stack.
- 2026-12-02 (continued): typecheck and lint pass; 51 files / 586 unit tests pass after adding the missing `revision-undo` module and regenerating admin dictionaries. Admin and web compile and prerender; the standalone copy step fails on Windows with EPERM symlink (needs Developer Mode or an elevated shell; CI/Linux is unaffected). Docker Desktop is not installed on this machine, so PostgreSQL integration, admin Playwright and visual checks at 390/768/1440 remain open.
- 2026-12-02 (Phase 4, no Docker): ran against an isolated PostgreSQL 16 cluster on 55433 (same roles as infra/postgres-init.sh), the workspace QA cluster on 55432 and a local SMTP sink on 11025/18025 in place of Mailpit. Results: 82/82 backend PostgreSQL integration tests; admin Playwright suite at 390/768/1440 green except the production-only CSP check (dev server adds unsafe-eval) — publication.spec needs the verification stack and writes.spec is a pre-existing fixme; public real-API suite 11/11; new tests/admin/guidance.spec.ts (save-gated completion, Escape exit, missing target recovery, Arabic RTL) at all three widths. operations.integration.test.ts (testcontainers backup/scrub) still needs Docker.
- Bugs found and fixed in Phase 4: guides vanished after any cross-page step (catch-all page remounts; progress now in sessionStorage); the price guide could not find the main fare of existing trips; a stale animation frame could strand the completion prompt in a closed dialog; the Help button covered “New trip” and “Save page” on phones; the tablet rail “Open the website” link had no accessible name; request detail had no h1 below 1220px; the Trips tab still said “Collections”; blank localized text (Assal VIP duration) was served as an empty English fallback.
- Screenshots: .local/admin/screens/handoff-2026-12-02/{mobile,tablet,desktop}/{en,ar}-*.png (overview, requests, request detail, trips, quick price, wizard, trip editor, packages, package editor, categories, media, translations, website, website setup, help library, guide step).

## Deployment and rollback

- One migration: `0022_child_price_rows.sql` inserts an unset (NULL) child price row for each trip that lacks one. It is backward-compatible; public estimates fall back to the adult rate. Rollback if needed: `delete from trip_prices where unit='child' and amount_eur is null;` then redeploy the previous image. Take the usual pre-deploy backup (RUNBOOK) first.
- Deploy the API, worker, web and admin images together. The OpenAPI contract changed: `/requests/overview`, bulk price `units` and package `daysCount`. No new environment variables or services.
- Verify on staging before production with `pnpm test:e2e:integration` (the verification stack, which includes the CSP and publication specs that cannot run on a dev server).
