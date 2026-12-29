# Changelog

## Unreleased

- Fix videos uploaded from the dashboard not playing on iPhone (video version 6). They were encoded on the server without a frame rate, so H.264 level 6.2 was declared. Clips are now 30 fps at level 4.0. Re-encode videos uploaded since 2026-12-29.
- Trip page videos play by themselves, muted and looping, while their slide is on screen, with a pause button; a tap opens them full screen. Phones now get the uncropped clip instead of the desktop crop. Full screen shows the whole frame in its own shape from a new best-quality file (`mp4_f`, up to 1080p), downloaded only when a visitor opens it. Reduced motion, Save-Data and 2G keep a play button.

- **Better video quality** (video version 5). Phone clips may use about 3 MB (was 1.4 MB; a 20 s clip gets ~1130 kbit/s instead of ~528), desktop clips up to 2500 kbit/s (was 1500), CRF 24 (was 28). Small sources are no longer upscaled. New uploads use this at once; existing videos change only after the re-encode in `docs/RUNBOOK.md`. The encode limit is 5 minutes per clip and 15 per job, and a failed re-encode keeps the working video online.
- Trip editor: saving media puts videos right after the cover, before the other photos. Existing trips keep their order until their media is saved again. The editor now loads media in display order.

- WhatsApp line by language: English, Russian and Turkish now use `+201008605904`; French, German, Spanish, Italian and every other language use `+201069012881`. The separate Italian line is no longer seeded and stays an optional admin field.

- Removed the automatic 15% discount on three or more excursions: totals, booking messages, trip cards, trip pages and My trip now show the plain sum, in all seven languages. The price note now reads "Special Discounts for Families & Excursion Package".

- Migration 0031 updates the private speedboat in The Red Sea. Run the media seed after migrating to attach the two owner photos and detach the stock gallery.

- Migration 0030 corrects Saint Catherine & Dahab departures to Monday, Thursday and Saturday.

- Migration 0029 makes new dashboard images usable after processing without manual rights selection. Videos and earlier records retain existing rules.

- Link blocked uploads to their usage rights settings and refresh processing previews before selection.

- Keep new uploads visible in the admin picker and prevent confirming old selections during upload.
- List Dolphin Show child admission before swim options.

- Map and review links open Stella's own Google Maps place (by CID), already selected in the Maps app.

- Linked the compact footer map and office to the named Stella listing and updated the owner-supplied review count.

- Mobile Why Stella overview: the history and contact cards use icon artwork instead of fleet photos.

- English and Russian guests can also contact Stella and send booking drafts via Telegram.

- Compact mobile homepage company overview with swipe cards, a details sheet and expandable Google reviews before stories.

- Set 25 editable child rates, six adult-rate defaults and two on-request child policies. Quote each child by age, with a separate under-eight cutoff for the dolphin show and no swim discount.

- Booking mode setting (Settings → Booking rules). Direct messaging (default) opens the guest's localized WhatsApp or Telegram draft at once and records the request in the background as a pending inquiry. A failed save never blocks the chat, and the same details are saved once. Dashboard booking keeps the original save-first flow. Show indicative pricing.

- Guide staff through dashboard installation and per-device booking alerts from the account screen.
- Use the Stella info mailbox for public contact details and new production mail configuration.
- Keep homepage language redirects on the public host. Send separate localized booking request receipts to guests who provide email.
- **Handover document** (`docs/HANDOVER.md`, English and Arabic, no secrets): what runs where, releasing and rolling back, backups and restore, alerts, 2-step verification and the reset command, the accounts the client must own, and the rule to change every password and key after handover.
- **Operator alerts by e-mail** (owner decision 2026-12: same Gmail SMTP as bookings, no Telegram). When `/etc/stella/alerts/email` holds an address, a failed backup, monitor or other Stella unit sends one e-mail naming only the unit. It runs in a one-off container of the current API image with the production SMTP settings, so it still arrives when the worker or API is the thing that failed. The webhook stays optional. Without either, production failures are logged as critical and the alert unit fails. Operations suite: 16 scenarios.
- **Home page: no blocked script after a page refresh** (follow-up to static pages). When the home page was regenerated on the server, the "Explore the journeys" stories could arrive after the rest of the page and needed React's small inline reveal script, which has no CSP hash, so browsers blocked it: two CSP errors in the console on every home visit in all seven languages, and the stories appeared only after the whole page had loaded, pushing "Journeys" down. The stories now render in order with the page (no Suspense boundary; visitors get the cached page, so nothing waits). A unit test keeps `<Suspense>` out of server components.
- **Public pages are static** (audit 2026-12 PERF-02, owner decision 2026-12-10). Every public page type (home, collections, trips, FAQ, contact, guides, legal) is rendered once per language and served from Next's page cache until the worker revalidates it after an admin change, instead of being rendered for every visit. The Content-Security-Policy keeps scripts closed: a nonce is impossible in a shared page, so `apps/web/server-csp.mjs` allows exactly the inline scripts Next writes as pure data (`self.__next_f.push(<JSON>)`), by SHA-256 hash; any other inline script is refused as before. No `'unsafe-inline'` or `'unsafe-eval'`; the admin CSP is unchanged. English visitors' £/$ prices are now chosen in the browser, with every currency reserved in the same space so the switch moves nothing (CLS 0, tested; structured data shows euros); `?format=private` is read in the browser. Unknown addresses and booking confirmations are never written to the page cache.
- **Staff sign in with e-mail and password only** (owner decision 2026-12-10, reversing the morning's audit fix SEC-01). Removed the browser password in front of `admin.` (Caddy `basic_auth`, `ensure_admin_gate`, `infra/admin-gate.sh`) and two-step verification for every account: login no longer asks for a code, the `/v1/admin/auth/2fa/*` endpoints and the operator reset script are gone, and the account and team pages no longer show two-step settings. Migration 0026 deletes stored authenticator secrets and recovery codes and marks sessions waiting for a code as signed in; the columns stay, so older releases still run after a rollback. Kept: HTTPS, 12-character passwords with the breached-password blocklist, login rate limits and progressive lockout, new-device e-mails, and the staff API served only through the admin host. The release smoke test now checks that the admin login page opens without a browser password and that the staff API answers there (401 without a session, no login attempt); in a manual rollback/redeploy it only warns.
- **Admin health check outside the admin gate** (fix for the 2026-12-10 release). The browser password covered `admin./healthz`, so the release smoke test got 401 and rolled the release back automatically. `/healthz` (it returns only the service name) now answers without the password; everything else on the admin host still asks for it. The release smoke test now also requires `admin./` to answer 401, so a deploy whose admin gate is missing fails and rolls back instead of leaving the dashboard open.
- New booking requests now email every active owner, manager and sales admin together with the staff inbox, in one high-priority message.
- Admin editors show "All changes saved" directly under the page title. Sticky editor headers no longer cover content on desktop, and long section names wrap inside the side navigation.
- **Staff e-mail can no longer fail silently** (audit 2026-12 OPS-02). The worker verifies the SMTP login at start and hourly (`/tmp/worker-mail-status`); the 5-minute monitor fails, and so alerts, when it is not `ok` or when any `notify.*` job failed in the last 24 h (during a deploy it only warns). `configure.mjs` now writes `SMTP_USER`/`SMTP_PASSWORD` placeholders, which the worker reports as unconfigured.
- **Old release images are pruned after every healthy deploy** (audit 2026-12 OPS-06). The newest three releases plus current and previous keep their images, so rollback still works; dangling layers are removed. A failed prune never fails the deploy.
- **Staging retired** (audit 2026-12, owner decision). Builds on the direct production release: removed the staging compose overlay, Caddy staging block and `stella_gateway` network, the staging restore/refresh scripts and timer, and the staging gate verifier; `lib.sh`, `deploy.sh`, `deploy-release.sh` and `configure.mjs` accept production only. `scrub-staging.sql` is now `scrub-local-copy.sql` for local test copies. Operations suite: 12 scenarios (new: staging refused, wrong database refused).
- **Faster releases straight to production** (owner request, 2026-12-02, [ADR 0002](docs/adr/0002-direct-production-release.md)). A merged pull request now reaches the site in about 25 minutes instead of 3–4 hours. The checks run as parallel jobs (lint, security, typecheck + build, unit, integration, browser suite per viewport with cached Chromium, full-stack E2E) behind the single required `verify` check, once per pull request and once on the merged commit. That run builds the production images once and tests those exact images before deploying them. The `develop` branch, the staging release step, `infra/accept-staging.sh` and the duplicate runs on pushes and tags are gone. Tags no longer rebuild, retest or deploy. New safeguards: production refuses commits not on `origin/main` and images whose revision label does not match; an external smoke test after each deploy rolls back automatically on failure; and rollback or redeploy is a workflow button. The restore drill now migrates with the release production runs. Markdown-only documentation changes skip the test jobs (lint and security scans still run).
- **Photos describe themselves, not another trip** (audit 2026-12 content check). Reused photos carried the title of the first trip that imported them (Red Canyon & Blue Hole's cover read "Monastery of Saint Catherine & Dahab", desert trips showed "Quad Bike Safari" under mountain photos). `data/media-alt.json` now describes 60 catalog photos and videos in all seven languages, keyed by file hash; the seed uses it instead of the trip title. Ras Mohammed by boat gets its own cover instead of the bus trip's. Six story slides get captions that match their picture (Sharm departure, Sinai peaks, Hatshepsut statue, Eilat, Stanley Bridge, Nabq Bay). The two fleet photos showing another company's coach ("Sunny Egypt Travel") are removed from "Our fleet". Production data fix: `infra/content-fixes/2026-12-media-alt.sql` (idempotent; keeps dashboard edits).
- **Phone hero clips within ~1.4 MB** (audit 2026-12). The portrait clip phones play gets a bitrate ceiling from its length (≤1500 kbit/s, floor 400 kbit/s), so clips up to ~26 s stay within 1.4 MB (1 s rate buffer); 9 of the 34 live portrait clips are larger today (up to 7.2 MB). Desktop clips are unchanged. `scripts/reprocess-videos.ts --oversized` re-encodes only the clips whose phone version is over the budget (9 today), starting from the untouched originals; an integration test proves the original stays byte-for-byte identical and the phone clip lands within budget.
- **Lighter home hero on phones** (audit 2026-12 bandwidth). Hero videos are skipped on 2G connections (as already for Save-Data and reduced motion), and a page view loads at most three different clips; after that the slides keep rotating as images and clips already watched replay from the browser cache.
- **Published photos and videos served as plain files** (audit 2026-12 PERF-03). Caddy no longer asks the API before every image or video request (`forward_auth`: ~0.7 ms extra latency and 0.33 ms API CPU per request on the scrubbed copy, ~15–25 requests per page view). The API keeps `media/public/<aa>/<key>` links for renditions with current rights; withdrawing rights or archiving removes the link before the dashboard answers, the worker's change notice and a 60 s check catch everything else, and Caddy serves only from that folder. URLs are content-addressed, so browsers now keep them for a year (`immutable`) instead of re-checking after an hour; a copy a visitor already downloaded stays in their browser after a withdrawal.
- **API runs as compiled JavaScript** (audit 2026-12 PERF-04). The image now builds `apps/api/dist/{server,worker}.mjs` with esbuild (`pnpm build:server`) and starts the API with plain `node`, instead of compiling TypeScript through tsx at every start. Same machine, scrubbed copy: ready in ~1.1 s instead of ~1.7–2.3 s, and 154–160 MB instead of 214–218 MB memory at idle (190–212 MB vs 260 MB after 300 reads); read speed unchanged. The build fails if a bundled import would load a different copy of a package than the shared package uses, or if a module that locates files next to its own source ends up in the bundle. The worker runs `apps/api/dist/worker.mjs` too (`docker-compose.prod.yml`), so both processes save ~55 MB.
- **Public catalog cached in the API** (audit 2026-12 PERF-01). Every public read rebuilt the whole catalog (11 queries, ~34 ms CPU on the scrubbed copy). The API now keeps one built catalog per language and Cairo day for up to 30 s, so a cached read costs 0.15 ms and on average 0.1 queries. Any successful admin write, and any worker job that changes public content (translations, exchange rates, media, publishing), clears it in every API process at once through PostgreSQL `LISTEN/NOTIFY`, before the website refreshes; any other write to a catalog table (operator SQL, content fixes) notifies through table triggers at commit (migration `0025`). If the listener connection drops, the cache switches off until it reconnects, so prices and unpublished trips are never served stale.
- **Guests sharing one hotel or carrier address are no longer blocked** (audit 2026-12, shared-IP check). Per-address limits are sized for about 30 people browsing and 10 filling in the request sheet at once: web `/api/*` 60 → 240/min, quote 40 → 120/min, booking requests 5 → 15 per 10 min (per-phone daily cap unchanged), request status 60 → 120/min. Limits live in `@stella/shared/rate-limits`. If the saved-trip lookup is briefly limited, My Trip waits for `Retry-After` (at most 15 s) and asks once more instead of showing the list as unavailable.
- **Every 429 now carries `Retry-After`** and a rate-limit proof suite covers public reads, quote, booking, request status, login, password reset and token use: limit+1 is refused, another client is unaffected, forged `X-Forwarded-For`/`CF-Connecting-IP`/`X-Real-IP` from untrusted sources do not open a new bucket, an IPv6 /64 is one client, buckets reopen after their window, and PostgreSQL-backed limits survive restarts (audit 2026-12).
- **Prices in pounds and dollars are converted** (owner request, 2026-12-02) — instead of showing €35 as $35 or £35, pages in dollars (English for US visitors, Russian, Turkish) and pounds (English for UK visitors) now convert euro prices at the European Central Bank's daily reference rate and round up to a whole unit (€35 → $38). The worker fetches the rates every working day (`fx.refresh`); without a rate from the last 10 days pages show euros. Booking requests store the rate the customer saw, and the staff e-mail and dashboard show both amounts ("$38 (€35)"). Search results and structured data keep euros. Migration `0022` adds `booking_requests.display_rate` and lets the worker write the `exchange_rates` setting. The monitor alerts when the stored rate is older than 6 days (the fetch is failing), before pages fall back to euros at 10 days.
- **Admin gate** (audit 2026-12 SEC-01, owner decision). The admin host asks for a browser password before the staff sign-in and serves the staff API on its own origin; the public API host no longer answers `/v1/admin/*`. The password is created on the server at deploy time (`env/admin-gate.txt`, owner-only) and can be rotated with `infra/admin-gate.sh`. New `pnpm admin:reset-2fa <email>` (server: `scripts/admin-reset-2fa.ts` via the migrate service) resets two-step verification for someone who lost both phone and recovery codes, ends their sessions and records it in the audit log. See RUNBOOK → Admin gate.
- **Two-step verification is mandatory again for owner, manager and developer** (owner, 2026-12-10, audit SEC-01). Restores TOTP sign-in, recovery codes, enrolment and the per-user switch that 2026-11-25 removed. Migration `0023` re-adds the columns, keeps editor/sales sessions valid and ends owner/manager/developer sessions so their next sign-in enrols an authenticator. Admin strings in all seven core languages and Arabic.
- **No more staff lock-out by strangers** (audit 2026-12 SEC-01/SEC-03). Failed logins are limited per address (20/15 min) and per account _and_ address (5/15 min). After 5 failures from unrecognized devices, an account slows down progressively (30 s doubling to at most 15 min), independent of the address, but sign-ins from that user's recognized devices are never slowed, so a stranger can no longer keep staff out.

- Faster photos and videos. Public media is now cached by browsers for one hour (`Cache-Control: public, max-age=3600`) instead of being re-checked on every view; a rights withdrawal reaches visitors who already hold a copy within that hour. Videos are encoded with a capped bitrate (H.264 high, CRF 28, max 1.5 Mbps, preset slow), cutting a 20-second hero clip from 3–7 MB to about 1–2 MB. The homepage hero preloads the next slide's video while the current one plays. Run `pnpm media:reprocess-videos` once to re-encode existing videos.

- New Stella compass logo (v2) everywhere: website header (light and over-hero versions), footer, admin sidebar and sign-in, favicons, app icons, maskable icon and the social share image. Source SVGs are in `assets/brand/source-v2/`; the previous logo files are kept in `assets/_backup-v1/logo-v1/`.

- Redesigned the admin around daily requests, trip pricing, visibility and content tasks. Added a resumable trip wizard, Arabic dashboard UI, and interactive guides that wait for real save results.

- Interactive guides keep going across pages and reloads, stay inside open dialogs and wait for the real save. The Help button no longer covers page actions on phones and hides during a guide. The price guide now works on existing trips. The Trips tab reads “Trip categories”, request detail has a page heading on phones and tablets, and blank translated text is no longer served as empty English.

- A partly failed Undo now keeps only the changes still to be reverted and offers Undo again for them. Guides that end with a save confirm the save and offer a way back to the overview.

- Added the Assal VIP boat trip to Ras Mohammed and White Island at €45 per person, with optional scuba diving and two cabin choices, four owner photos and an owner video. Trip copy and photo descriptions are available in all seven core languages.

- Added four vehicle photos to the fleet gallery and verified all twelve photo descriptions in the seven core languages.

- Staff can set or clear each trip’s child price in Trips & prices or the trip editor. Per-person booking estimates use the adult rate when no child rate applies and treat a child price of zero as free.

- Admin buttons show focus rings during keyboard navigation. Request statuses scroll in one row, and the Collections header uses a labeled archive control.

- Overview shows new requests, this week’s totals and published trips, with quick WhatsApp replies and five website tasks.

- Website now groups top slides, homepage sections, pages and contact details. Matching phone and desktop slides share one card, with joint visibility and ordering.

- Trips & prices now groups trips, packages and collections under one destination, with quick trip price edits, bulk price changes and website visibility switches.

- Simplified the admin navigation to five main destinations. Settings and Team moved to the account menu, and seven advanced screens require the developer role. Old list URLs redirect to their new destinations.

- Preserve core-language indexability during temporary site settings failures.
- Link to available Ras Mohammed bus, private car, White Island boat and Elite VIP Cruise tours from a localized FAQ comparison.

- **My trip shows your requests and their status** (owner request, 2026-11-29) — after sending a request, My trip lists it under "Your requests": the reference, when it was sent, the trips with their dates, guests and a live status from the team (Received, In progress, Confirmed, Completed, Cancelled; spam always shows as Received), with a refresh button, "Continue on WhatsApp" and "Remove from this device". The "Request sent STL-…" shortcut now opens My trip's requests instead of the confirmation page, and an old confirmation link no longer dead-ends: it shows the saved request again, or, from another device, a short explanation with My trip and Contact buttons. Privacy: the request is kept only in the guest's browser for 90 days (or a week after the last trip day), without name or hotel. `POST /v1/requests` now also returns a `status_token` (an HMAC of the reference with `SESSION_SECRET`, nothing stored), and the new `POST /v1/requests/status` `{ref, token}` answers only with the matching key (same 404 for a wrong key or unknown reference; 60 lookups/min per IP; `no-store`; anonymised requests are not found). New strings in all seven languages.

- **New trip: Ras Mohammed & White Island — Elite VIP Cruise** (owner request, 2026-11-29) — a separate VIP boat trip next to the regular €35 boat, at **€75 per person**, in the Sea collection. Includes pickup & drop-off, lunch & soft drinks, 2 snorkelling stops, the White Island visit, tickets & fees and life jackets. The owner's video is the trip video (`assets/video/elite-vip-cruise-v.mp4`, end card with the logo cut, no audio; rights `permission`) and its first frame is the cover. Days are "On request" and departure / return times are empty until the owner confirms them (editorial note on the trip). Title, itinerary and summary are in all seven languages (4 new sources in `data/i18n`, hash updated; the rest reuse existing translations), plus search keywords incl. Arabic and "ellete". `pnpm db:seed` adds it to an existing database without touching other trips; then `pnpm db:sync-media` for the video.

- **Italian WhatsApp line** (owner request, 2026-11-29) — a third, optional WhatsApp number in the admin (Settings → WhatsApp, Italian line, seeded with `+393534862103`). Italian visitors' "Message us" buttons, booking confirmations and the Contact page use it; if it is empty they fall back to the second line, then the main line. Russian and Turkish stay on the second line. An admin client that does not send the field cannot wipe it. Hints in all seven admin languages.

- **Why choose Stella? — licence, reasons and fleet** (owner request, 2026-11-29) — the "Why Stella" section is rebuilt from the owner's own text. It now opens with an "Officially licensed" card: Heroes Travel's Ministry of Tourism licence No. 1367 (since 2005) with the English and Arabic pages shown as documents you can tap to view full screen, plus a "View the licence (PDF)" button (`public/trust/`). Then "Trusted by thousands of travellers on TripAdvisor and Google", the owner's eight numbered reasons (fully licensed, permanent office at 152 Malek El Bahrain Street, over 20 years since 2005, real people on direct numbers, clear prices with no hidden fees, fast WhatsApp support, own fleet with trained drivers, licensed guides), a swipeable "Our fleet" photo rail with the owner's eight vehicle photos (WebP 480/960 in `public/fleet/`, full-screen viewer with previous/next, arrow keys, Esc, RTL and reduced motion), the Google rating and reviews, and a closing card "More than just excursions… you are our guests, not just bookings or vouchers." The old Pickup / Private / No payment online / Local team cards are removed. The same section (without the review rail) now also appears on the Contact page. New strings and image alt text in all seven languages.

- **Google reviews redesign** (owner request, 2026-11-29) — the "Why Stella" reviews now show twelve real 5-star Google reviews per language instead of three (Italian, French, Russian and Arabic their own; Spanish, Turkish and German topped up with English ones, marked `lang="en"`). They are light warm cards with the reviewer's initial, gold stars and "Google review", in a swipeable rail with previous / next buttons from 768px. A Google summary card above shows "Google rating", 5.0 with five stars, the review count and a dark "Read all 499 reviews on Google" button, and the rail ends on a gold "Want to read more?" card with a "Continue on Google" button. Quotes stay verbatim and the test checks each one against `data/google-reviews.json`; reviews naming another company, mentioning a complaint or possibly from someone connected to the business were left out. New strings in all seven languages.

- **Dollars on Russian and Turkish pages** (owner request, 2026-11-29) — RU and TR pages now show prices with the $ sign instead of €. As with £/$ on English pages, only the sign changes, never the amount; booking requests store the currency the customer saw so staff quote it back. Other languages are unchanged.

- **Hero and footer buttons are clearer** (owner request, 2026-11-29) — the desktop hero trip list no longer runs under the header: it stays between the nav and the slide text, its rows are more compact, and it scrolls inside itself if the admin adds more slides. The hero previous / pause / next controls are now 48px frosted circles with a white outline, real chevron icons (mirrored in RTL) and a solid white play/pause button. The footer Contact links (WhatsApp in green, Call, Email, Questions & answers) are pill buttons, and the Journeys links are lighter chips with a chevron. All have hover, press and keyboard-focus states and respect reduced motion. No text changed.

- Show the verified Google rating and link on the homepage in every language, including when there are no selected review excerpts for that language.

- **Footer social links look like buttons** (owner request) — Instagram, Facebook, TripAdvisor and Google Maps are now white pill buttons with the icon and the name, a soft shadow, and clear hover, press and keyboard-focus states (was icon-only circles). Screen readers hear that they open in a new tab, using the existing string in all seven languages.

- **Ported onto develop** (2026-11-29) — the features above were developed on `feat/google-reviews`, which branched before the 2026-11-28 release; they are re-applied on top of `develop` with develop's migration numbering (no new migrations), SEO, structured data and page code kept as released.

- **Release check reads the SEO JSON-LD** (2026-11-29) — trip pages now put `TouristTrip` inside an `@graph`; the post-deploy website/API consistency check only read a top-level `TouristTrip`, reported "no trip structured data" for every trip and rolled the first production deploy back. It now finds the trip node in either shape.

- **Release deploy fixes** (2026-11-29) — deploys run as the `deploy` account (UID 1001) while Caddy runs as UID 1000, so `infra/deploy.sh` now makes each proxy snapshot world-readable (it holds no secrets) instead of relying on root `chown`; before this, a Caddy restart could not read its own Caddyfile. The production gateway now routes the four `staging*` hostnames to the authenticated staging gateway, so staging is reachable over HTTPS.

- **Hero order: All of Egypt first** (owner decision, 2026-11-28) — the seed now makes "All of Egypt. One trip." the first hero video, then Private with Stella, then the other collections. The seed never reorders existing slides, so on a live database the owner sets this order in the admin (Homepage → Hero videos). The collections order is unchanged. AGENTS.md and the docs now say Private is the second slide.

- **SEO phase 3 completion** (2026-11-28, `docs/seo/PHASE-3-FINAL-READINESS.md`) — trip pages now list the published guides, destination and activity pages that link to them ("Guides for this trip", new string in all seven languages; crawlable links in the page's language; hidden when none; drafts and archived pages never appear), and links between guides and destination pages work both ways. The public content list carries `related_trips` (published trips only). Fixes found by a new admin browser suite (`tests/admin/seo-content.spec.ts`, 390/768/1440 px, axe): on phones the AI visibility page zoomed out to 855 px for owners once checks existed (a hidden column label escaped its scroll area); the AI visibility tables, the structured-data preview and the guide editor preview scrolled without being reachable by keyboard (WCAG 2.1.1); adding a single AI visibility check was not audited. 17 FAQ answers re-verified against the catalogue and booking flow (`data/content/faq-verified.json`, seven languages, no prices) load as drafts with the new `pnpm db:seed-faq` (FAQ page) or inside the guide drafts (`pnpm db:seed-content`); the owner publishes them. `pnpm db:seed-content` no longer fails on a missing `drizzle-orm` import. Competitor research extended to 51 queries and 45 competitors; keyword map updated.

- **SEO phase 3** (2026-11-28, `docs/seo/PHASE-3-REPORT.md`) — three new admin screens under Website, all in seven languages (`data/i18n/admin-content.json`, 183 strings): **Travel guides** (guide, destination and activity pages with seven-language text, summary, own search title/description, author, https sources, cover image, FAQs, related trips and pages, draft preview); a page can be published only by an owner or manager and only when the English text is long enough (guides 300 words, destinations 250, activities 200), it has a summary, a named author, a source (guides/destinations), at least one published related trip, all seven languages and no `[CONFIRM: …]` marker anywhere; editors cannot change a live page and a live page's address cannot change. **Verification** (missing facts per tour from the SEO health data plus owner answers per topic — pickup, guide languages, fees, age, documents, cancellation… — and eight site-wide approvals; answers are internal notes recorded by owners/managers, never published; filter by missing field; formula-safe CSV export). **AI visibility** (manual checks for Google Search, AI Overviews, AI Mode, ChatGPT Search, Gemini, Perplexity, Bing and Copilot; import/export of the monthly benchmark CSV with spreadsheet-formula neutralisation; monthly rates from tested non-branded rows only; organic top-3 only for search platforms; history with owner/manager delete). Search (SEO) → tour pages can now edit and reset the own title/description per language. Public site: `/{locale}/guides` and `/{locale}/guides/{slug}` (server-rendered, breadcrumbs, Article/TouristDestination + BreadcrumbList + FAQPage JSON-LD, canonical/hreflang), listed in the sitemap with real `lastmod` and in `/llms.txt`; a footer link appears only once a guide is published, and the index returns 404 while there is none. API: `/v1/admin/content-pages*`, `/v1/admin/visibility*`, `/v1/admin/verification`, `/v1/public/content*` (published only), all audited. Migrations `0017` (content_pages, visibility_measurements) and `0018` (verification_facts), additive; `migrate` now refuses to run when Drizzle would silently skip an older unapplied migration (the Google Reviews ordering case, see `docs/RUNBOOK.md`). Ten guide drafts (EN/IT outlines with `[CONFIRM]` markers) load as drafts with `pnpm db:seed-content`; nothing is published automatically.

- **SEO phase 2** (2026-11-28, `docs/seo/`) — new admin section **Website → Search (SEO)** for owner/manager/editor: measured content health per trip and language (missing descriptions, translations, exclusions, what-to-bring, alt text, duplicate or long titles), an on-demand live check of the public site (robots.txt per crawler, sitemap coverage, canonical/hreflang/structured data per page, broken links, orphans, unpublished trips listed or reachable), and per-tour search snippet preview, completeness checklist, live JSON-LD preview and "save automatic texts as our own"; Search Console, Bing, GA4 and PageSpeed show "connection required" until connected (no sample numbers). New API routes `GET /v1/admin/seo`, `POST /v1/admin/seo/page`, `POST /v1/admin/seo/check` (content roles, one live check per minute). Every trip without hand-written SEO texts now gets a localized title and description built only from its published highlights, duration, departure time and database price (38 trips × 7 languages, no duplicates). `robots.txt` gets separate switches for AI search, AI training and Google-Extended (`AI_SEARCH_CRAWLERS`, `AI_TRAINING_CRAWLERS`, `GOOGLE_EXTENDED`; default allow). Caddy serves `www.stellasharmtours.com` with its own certificate and a 308 to the apex. Collection pages keep the heading outline (visually hidden h2). Tools: `scripts/seo-tour-checklist.mjs` (per-tour owner checklist from the public API) and `scripts/visibility-benchmark.mjs` (monthly search/AI visibility sheets). New admin strings in all seven languages (`data/i18n/admin-seo.json`). No database changes.

- **SEO foundation** (audit 2026-11-27, `docs/seo/`) — page metadata (title, canonical, hreflang, robots) is now in `<head>` for every user agent; before, Next streamed it into `<body>` for agents missing from its bot list, including OAI-SearchBot and PerplexityBot. Home, collection, FAQ and contact pages get descriptive titles and meta descriptions in all seven languages (5 new `seo*` strings each); Open Graph gets site name, type and `language_TERRITORY` locales. JSON-LD becomes one connected graph with stable `@id`s: TravelAgency (address, geo, logo, social profiles), WebSite, WebPage, TouristTrip with itemised itinerary and EUR unit offers (only for prices that are set), breadcrumbs, CollectionPage, FAQPage and ContactPage; no ratings or reviews. The sitemap lists trip and collection photos; `robots.txt` keeps its rules and gains an owner switch `AI_TRAINING_CRAWLERS=block` for training-only crawlers; optional `/llms.txt` from published data. New `pnpm seo:check --base <url>` crawl check, run in CI by `tests/e2e/seo.spec.ts` (production baseline 627 errors → 0 on the fixture build). No database or API changes.

- **Trip search** (owner request) — a search button in the header opens a search panel: before typing it shows the collections and the admin's featured trips; while typing, results update on every key with photo, collection, duration and the same "from" price as the trip card. It finds a trip whatever language the visitor types in (all seven core languages, enabled automatic languages, and Arabic through keywords), and forgives typos, missing accents and Arabic spelling variants (أ/ا, ة/ه, ى/ي, "ال"). Staff can add **search keywords** per trip, package and collection in the admin (Search appearance / new collection section), per language plus "Other languages & spellings"; they are never shown on the site. Migration `0015` adds the nullable `search_keywords` columns and fills them for existing trips and collections from `data/search-keywords.json` (only where empty; no rows added or removed). The search index is a new public endpoint (`/v1/public/search-index`, proxied as `/api/search-index`) and loads only when the button is first touched; the query never leaves the browser. Quality is pinned by a golden set of 250+ real queries. New UI strings in all seven languages (web and admin).

- **Home hero: tap the video to open it** (owner request) — tapping anywhere on the story video (or its title) opens the slide's link, like its button. Swipe, the chips and the arrows still change slides.

- **Admin publishing feedback** — when a trip can't be published because of a photo or video, the trip editor keeps a red panel on screen (instead of a toast that disappears) naming the file, where the trip uses it (cover, gallery, video or a Trip story stop), why it was refused (unknown rights, archived, still processing, missing, or a story stop with no media) and how to fix it, with an "Open file" link. The API adds `details: { mediaId, reason }` (or `{ reason: 'no_media', sceneId }`) to `MEDIA_NOT_PUBLISHABLE`. The pending-changes banner now names the sections waiting to go live and matches the viewer's role: owners and managers are told to publish, editors that an owner or manager will. All new strings are in EN/IT/ES/FR/DE/RU/TR.

- **Floating WhatsApp button** (owner request) — a round WhatsApp button sits at the bottom left of every page (above the tab bar on phones, above the price bar on trip pages) and inside the trip/collection panels. The message it prefills depends on the page: on a trip it names the trip and adds the page link; on a collection it names the collection and adds the link; on My trip it lists the saved trips; after a request it quotes the request reference; on the FAQ it says the question is not answered there; elsewhere it is a general question. It uses the visitor's WhatsApp line by language. Only public page facts go into the message, never guest data. New strings in all seven languages.

- **Home: Why Stella** (owner request) — a new section under Easy first days: who we are ("In Sharm El Sheikh since 2005", owner-confirmed; a local team planning day trips and private tours from the Old Market office), the Google rating and review count linking to the reviews on Google, three real 5-star Google reviews in the visitor’s language (EN, IT, ES, FR, RU, TR; German and other languages show English) with a link to all reviews on Google, then four fact cards: pickup and drop-off included, any trip can be private, no payment online, and a local team in Sharm. Quotes are copied verbatim from `data/google-reviews.json` and a test checks them byte for byte; they move to the admin-curated reviews once that feature lands. The rating and count come from the capture file until the reviews feature serves them from the database. Quotes scroll sideways on phones and sit three across from 768px. New strings in all seven languages.

- **Currency sign by device** — prices keep the same number and only the sign changes (owner decision): English pages show £ on British devices (`en-GB`), $ on American ones (`en-US`) and € otherwise; every other language shows €. Booking requests store the currency the customer saw (migration `0014`), so the admin request list, request detail and the staff e-mail quote the same sign. Structured data on trip pages uses the same currency, and English pages send `Vary: Accept-Language`.

- **All of Egypt lists every trip** — the collection now shows every published trip on the site: ready-made packages first, then one titled section per collection (History, Sea, Desert, Beyond, Fun & relax) in the admin's collection order, with a colour dot and trip count. Chips at the top narrow the page to one collection. Section names come from the collections, so they follow the visitor's language.

- **My trip after a request** — once a request is sent, the requested trips leave My trip and the "Open my trip · N picked" button becomes "Request sent STL-…", linking to the confirmation (on phones the link shows on the empty My trip page). Adding new trips brings the normal button back. Only the reference and time are kept on the device, for 7 days. New string in all seven languages.

- **Home: Easy first days** — the section now sits right under the hero, with Private moved below the collections (owner request). It can hold up to 12 trips (was 4); the seed features, in order: Ras Mohammed & White Island by boat, Ras Mohammed by bus, Quad Bike Safari, Red Canyon (Salama) & Three Pools, Red Canyon (Salama) & Blue Hole, Water Activities, Private Speed Boat, Sea Scope submarine, Dolphin Show, Cairo by bus (Grand Egyptian Museum), Mount Sinai & St Catherine. The admin hint and limit message are updated in all seven languages.

- **WhatsApp line by language** — Italian, Russian and Turkish visitors are sent to the second WhatsApp line (`+201008605904`); English, French, Spanish, German and every other language to the main line (`+201069012881`). Covers the header, home, hero, trip pages and booking confirmation; the Contact page lists the visitor’s line first. The language still follows the device unless the visitor picks one; an empty second line sends everyone to the main line. The admin Settings hints explain this in all seven languages.

- **Admin sign-in** — staff sign in with email and password only (owner decision). Two-step verification, recovery codes, the "require two-step" switch and their screens and strings in all seven languages are removed; migration `0013` drops the stored secrets and ends sessions that were waiting for a code. Confirming a protected action now asks for the password alone.

- **Admin translations** — approved departure, return and itinerary times stay out of the translation queue after a reload.

- **Trip Stories** — connects the map renderer to the bundled satellite tiles, with lower-zoom imagery available while detailed tiles load.

- **Staging deployment** — leaves the unused LibreTranslate URL unset so the worker starts with the fake provider, and starts private Mailpit as a worker dependency.

- **Audit records** — adds the 2026-11-24 full-system audit (`audit/2026-11-24/`: reports, remediation log for PRs #3–#13, raw evidence and reproduction scripts) and the 2026-11-23 production-readiness reports (`reports/production-readiness-2026-11-23/`), which had only been committed on an unpushed local branch. Both were scanned with gitleaks; they contain no secrets or customer data.

- **Stable screen-inventory test** — the responsive screen inventory takes many full-page screenshots (~24 s on an idle CI runner) and timed out at the 30 s default on busy runners; it now has 60 s, like the other screenshot-heavy tests.

- **Docs** — README covers the Node 22/pnpm/Playwright toolchain on machines with a newer default Node; the security plan records decisions on the audit's low-severity items (SEC-03 lockout, SEC-04 in-memory limits, SEC-06 FFmpeg), the Git-history media and narrow-phone calendar targets (audit 2026-11-24).

- **Dependencies (PR #2)** — vitest 4.1.12 + scoped esbuild/minimatch/glob overrides; `pnpm audit` clean including dev dependencies (audit SEC-01).

- **Release jobs drop the checkout token** — the image build and deploy jobs check out with `persist-credentials: false`, as CI already did (audit 2026-11-24 SEC-05).

- **Smaller Docker build context** — `.dockerignore` excludes local media, reports, research notes and audit copies, and re-includes only the three stock files the API image needs (re-including whole directories brought back 399 MB of stock video). Build context 1.35 GB → 104 MB (audit 2026-11-24 BUG-04).

- **Stable touch-target checks** — the 44 px assertions in the booking calendar tests allow for layout-unit rounding, which reported an exactly-44 px cell as 43.99994 px and failed at random (audit 2026-11-24 BUG-07).

- **Tests leave the working tree clean** — browser tests write screenshots to `test-results/screens/` unless `UPDATE_SCREENS=1`, instead of overwriting the reviewed copies in `docs/screens/`; CI fails if any test step modifies tracked files (audit 2026-11-24 BUG-02).

- **Owner e-mails in seven languages** — the weekly price report and the translation-budget notice follow `OWNER_REPORT_LOCALE` (EN/IT/ES/FR/DE/RU/TR); the price report lists readable changes ("Tiran Island by Boat — Price: €35 → €40") instead of raw audit JSON (audit BUG-03).

- **Production requires staging acceptance** — `infra/accept-staging.sh <SHA>` records that staging ran and passed checks on that commit; `deploy.sh production` refuses unaccepted commits (rollback exempt) (audit SEC-02).

- **Database: Drizzle snapshot** — adds the missing snapshot for the hand-written migrations 0009–0012, so `pnpm db:generate` no longer re-emits existing tables, columns and indexes. CI runs `scripts/check-schema-drift.sh` (audit BUG-01). No migration runs.

- **Monitoring: website/API consistency** — `check.sh` (5-minute monitor and post-deploy gate) compares availability and priced offers between the API and the rendered pages, rotating through all trips; a difference lasting past the cache window alerts and fails a deploy. The web container logs each accepted cache refresh (tag names only) (audit BUG-06).

- **Website: withdrawn content stays withdrawn after a deploy** — the web container's Next data cache now lives in memory (`tmpfs`) instead of the persistent `webcache` volume. Next records cache invalidations only in memory and stores only successful responses, so after every restart the old volume served unpublished trips, collections and legal pages (and listed them in the sitemap) indefinitely. A CI regression (`infra/tests/withdrawn-content-restart.sh`) unpublishes a trip, restarts the web container and expects 404. Remove the old volume after deploying (runbook) (audit 2026-11-24 BUG-05).

- **Toolchain** — pnpm overrides and the Next.js patch move from `package.json` to `pnpm-workspace.yaml`, where every pnpm version reads them, and `.npmrc` enforces the Node 22 engine (audit QUAL-02).

- **Privacy: erasure survives restores** — each erasure records a keyed hash of the phone number in a new `privacy_erasures` ledger (migration 0012). The API re-applies it at start-up, so restoring a backup cannot bring erased requests back; later bookings by the same customer are kept (audit SEC-10, DB-01). Runbook updated.

- **Security hardening** — sealed TOTP secrets and emailed setup/reset tokens use purpose-bound encryption context, and page-preview and bulk-price tokens use purpose-bound signatures; existing TOTP secrets keep working and are re-sealed on next use (audit SEC-06). The per-phone booking cap counts only recent requests not marked as spam, so marking junk as spam unblocks a customer at once (SEC-08). Admin search treats %, _ and \ literally (SEC-09). Media authorization decisions are cached for 10 s and cleared after every admin write, so dashboard withdrawals still apply immediately (INF-03). Caddy no longer matches `poster.webp`, which the API never serves (BUG-04).

- **Database indexes** — migration `0011_operational_indexes` adds indexes for session revocation, rate-bucket and outbox cleanup, pending outbox dispatch, request items by trip and audit paging by time (audit DB-04).

- **Database and media reliability** — the API and worker database roles get server-side `statement_timeout`, `lock_timeout` and `idle_in_transaction_session_timeout` limits (audit DB-02). Media encoding no longer runs inside an open transaction; it is serialized with a session advisory lock (BUG-02). A failed upload transaction removes the original it had already moved (BUG-03).

- **Operations: no silent production gaps** — production health checks (and therefore deploys) fail when the encrypted off-site backup is overdue, unless the operator has explicitly set `OFFSITE_BACKUP=pending` in `compose.env`; a missing operator alert webhook is reported as a warning. Both opt-outs are temporary until restic and the webhook are configured on the server (TODO in `docs/RUNBOOK.md`; audit INF-01, INF-02). A production unit failure without a webhook is logged as critical and fails. The server setup guide adds an off-host uptime monitor. `deploy-release.sh` no longer trips shellcheck SC2174.

- **CI/CD hardening** — GitHub Actions are pinned to commit SHAs (Renovate keeps them current), manual release runs can only deploy `develop`, and the standalone and release-called checks no longer share a concurrency group that could cancel a deploy (audit SEC-04, SEC-05, CI-01).

- **Operations: diagnosable failures** — unexpected API errors now log the route pattern and a redacted error summary (class, message, PostgreSQL code and constraint, top stack frames). Worker job, queue and outbox failures log the same summary; previously job failures were not logged at all (audit OPS-01). Request bodies, headers and cookies are still never logged.

- **Security: public read limits** — the web proxy routes (`/api/trips`, `/api/trip-story`) now have a per-visitor limit and their own API quota, so they can no longer exhaust the quota page rendering depends on (audit SEC-01). The public read limiter evicts its oldest entries instead of refusing everyone when full (SEC-02), and IPv6 callers are limited per /64 (SEC-03). Caddy overwrites `X-Forwarded-For` towards the web container and waits up to 10 s for it during a release.

- Keep My trip reachable after adding tours and preserve the guest’s custom tour order in the itinerary, quote and request.
- Open bookings from tomorrow in Cairo time, make the phone country picker searchable and validate pickup areas against the listed options.
- Show the priced tours subtotal separately when the booking total is on request.
- Give trip inclusions and extras clearer headings, icons and scannable lists.
- Restore the previous panel and its scroll position on Back without replaying its entrance.

- Sharpen the Taba–Aqaba ferry and Taba–Eilat road story maps with locally bundled Sentinel-2 imagery.

- Show published trip stories on the homepage after private tours, with direct viewer access.

- Replace the seven homepage intro videos with Pexels footage and frame each
  clip for desktop and mobile. Add a hero-only catalog sync for existing sites.

- **Trip stories** — add the multilingual route viewer, draft editing and trip
  publication for six journeys across seven catalog entries.

- **Requests and exports**: match both date bounds against the same excursion
  and use the same filters for the list, count and CSV. Full CSV export
  traverses results in bounded batches.
- **Seven-language publication**: enforce complete core copy when publishing,
  preserve editorial translation provenance and support editing and undoing
  trip and itinerary time labels. Machine translation accepts only enabled
  additional locales. Localize booking confirmations, staff booking and
  authentication mail, pickup labels in staff replies, schedule notices and
  the public recovery page.
- **Calendar and page delivery**: focus the calendar on a date error and use
  native keyboard-accessible date buttons. Load authenticated admin screens
  on demand, use the actual media rendition widths and deliver smaller brand
  assets. Load saved itineraries in one bounded catalog request.
- **Cache and search indexing**: scope catalog invalidation to affected trips,
  packages and collections, group bulk price invalidation, and bound session
  activity writes. Return a retryable sitemap error during a catalog outage
  and only index published legal pages.
- **Deployment and notifications**: prepare read-only operations files per
  commit, ship standalone web and dashboard images, and retry push delivery
  per subscription. Systemd can send a generic incident event to an operator
  webhook configured on the server.
- **Admin save and price controls**: preserve edits typed while a save is
  pending and keep failed sections open for retry. Give inline price drafts
  explicit Save and Cancel controls. Keep bulk preview submissions compact
  and detect changes to the price scope before applying them.
- **Safe booking retries**: return the original booking reference and
  confirmation when the same request is retried. Save one booking and one
  notification even if requests overlap or the first response is lost.
- **Booking stay dates and WhatsApp numbers**: count through the final day
  of the last tour when checking the stay. Normalize local numbers and pasted
  international numbers using country dialing rules. Show the exact number
  sent to staff, with phone guidance and errors in all seven core languages.
- **Date-aware booking quotes**: resolve seasonal rates on each tour’s
  service date, use the selected price ID and save the quoted dates and
  whole-euro amounts. Show the revised quote before saving if a rate changes
  during booking. Localize the quote and review messages in all seven core
  languages.
- **My Trip recovery and booking formats**: show available saved tours even
  when another tour has been withdrawn. Let guests remove withdrawn tours or
  retry after a temporary catalog failure. Require Private for the whole
  itinerary when any selected tour is private-only. Localize the explanation
  and the My Trip page title in all seven core languages.
- **Catalog seed and trip return times**: accept itinerary stops with unknown
  times and preserve their order on repeat seed. Import the 19 supplied trip
  return times, fill missing return times on existing records, and display
  localized times on the public trip page in all seven core languages.
- **Browser release checks**: use current booking calendar and country
  controls, serve authored translations in the isolated catalog fixture, and
  add seeded site, admin and language checks to CI.
- **Live hero validation**: apply publish checks to live edits and keep
  incomplete legacy slides from interrupting catalog reads or bookings.
- **Media withdrawal and upload recovery**: check current rights before
  serving public variants, including previously generated versions. Restore
  failed uploads by re-uploading the same file. Recover an archived upload as
  a private asset pending a fresh rights decision.
- **Runtime database permissions**: give the API and worker explicit database
  grants. The worker can send existing notifications, process media, translate
  content, and run retention jobs with no direct access to password hashes,
  MFA secrets, sessions, reset tokens, or the full audit history.
- **Production dependency advisory**: remove the unused next-intl extraction
  watcher from the public app. Install production dependencies separately in
  release images so development-only dependencies stay in the build stage.

- **Admin sign-in and mobile fixes** (2026-11-15):
  - Sign-in errors say what went wrong: wrong email/password, wrong or
    expired code, expired link, too many attempts, or server unreachable,
    instead of always "Email, password or code is incorrect". The error sits
    above the button; no duplicate toast. New strings in all seven languages.
  - Dev: opening the admin at `127.0.0.1:3001` (the address `next dev`
    prints) now redirects to `NEXT_PUBLIC_ADMIN_URL` (`localhost:3001`).
    Before, the API rejected the origin (`INVALID_ORIGIN`) and sign-in failed
    as if the password were wrong.
  - Phone sign-in screen: compact logo row so the form starts near the top.
    Admin font uses `display: optional` (preloaded) so text no longer swaps
    font mid-load.
  - Trip and package editors: **Archive / Restore** in the "More actions"
    menu (with confirmation), not only inside the status pill.
  - Request detail: the WhatsApp button matches the website (WhatsApp logo,
    WhatsApp green `#25D366`, dark text, contrast 7.8:1).
  - Activity: status changes use their labels ("Confirmed → Completed"), and
    duplicates name the original: “duplicated trip “X” as “X (copy)””.
  - Phone lists: one **Filters** button (with the active count) next to the
    search box on Trips, Packages, Prices, Media and Translations
    (`components/ui/filter-bar.tsx`); wide screens keep the one-row filters.
  - Floating actions (New trip, Change prices together, Upload, …) no longer
    cover the last row: the page gets room below the list.
  - Translations on phones: one card per text (where, state, English,
    translation, approve) instead of an 860px table with sideways scroll;
    "Select all on this page" is labelled.
  - Editors on phones: no app top bar or bottom nav, slimmer language/section
    bars and a one-row save bar. Fixed bars went from ~340px to ~160px of a
    667px screen.
  - Tablet rail: the nav scrolls on short screens instead of running under
    the account button.

- **Official contact channels** (owner, 2026-11-14): call number
  +20 109 598 9932, email stellasharmtour@gmail.com, Instagram, Facebook,
  TripAdvisor and Google Maps are seeded into Settings. The seed fills them
  into existing databases only where the field is still empty.
  Contact page shows call/email cards (icon, label, value), a clickable office map (static
  OpenStreetMap image with a pin, `public/map/office.webp`, credited; an
  admin `map_image` still replaces the picture) that opens the exact pin in
  Google Maps, and a "Follow us" list. The footer adds Call, Email and round
  social icons (the map icon also opens the pin). New UI strings in all
  seven languages. Admin → Settings → Social adds a "Google Maps" platform.
- **Hero chip row** (collection pills over the video): swiping the chips
  scrolls them instead of changing the slide, mouse users can drag the row,
  the active chip scrolls into view, and the edges fade while more chips are
  hidden.
- Production owner login (and password-reset address) is now
  stellasharmtour@gmail.com in `infra/configure.mjs`.

- **Admin rebuilt** to `docs/stella-admin-rebuild-spec.md` (details and every
  deviation in `REBUILD_NOTES.md`):
  - New shell: grouped sidebar (Sales, Catalog, Website, Languages, Admin),
    icon rail on tablets, bottom nav + grouped “More” on phones, account menu
    with the language switcher, new **Overview** page (stats + “needs
    attention” links).
  - Lists are tables (phone: compact rows) with search, filters, counts,
    filtered-empty states and drag/keyboard reordering that saves once with
    Undo. Editors are full pages with section nav, **one language bar** with
    per-language status, **one Save** (Ctrl/Cmd+S), and an unsaved-changes
    guard for links, back button and tab close. No `window.confirm` anywhere:
    every publish/unpublish/archive/cancel/spam/erase uses a real confirm text.
  - Requests inbox: tabs with counts (incl. Cancelled/Spam), search by trip
    name, date/assignee filters, split view on desktop, **each trip on its own
    date**, “Same day” warning, WhatsApp prefill with per-trip dates.
  - Trip editor: Format & audience without contradictory controls, weekday
    chips (labels generated in all 7 languages), price table with one main
    price (no ±€5 buttons), sortable day plan, “What’s included” sub-lists,
    media picker with thumbnails, Google preview, human-readable history with
    Restore. Package day-by-day builder. Prices page with inline edit and a
    fixed bulk dialog (scope, %/€, rounding, before/after preview).
  - Media library (drop to upload, rights/usage filters) and media page with a
    focal point that only saves on Save and a trim timeline. Hero editor with
    Cairo-time schedule and a phone/desktop preview. Homepage draft/publish,
    Pages & FAQ, Translations table (Ctrl+Enter approve, bulk approve),
    language toggles, Settings with privacy tools, Team, Activity sentences,
    My account (2FA setup can no longer fire 4 requests).
  - ~1,050 new admin strings in EN/IT/ES/FR/DE/RU/TR (`data/i18n/admin-rebuild.json`).
- API (additive): archive/unarchive (trips, packages, collections, hero, FAQ),
  collection unpublish, request counts + trip-title search + filters,
  idempotent 2FA setup, self-change/last-owner guards, stable sorting,
  no-op saves no longer write audit rows, migration `faqs.archived_at`.
  Fixed correlated subqueries that made request trip titles always empty.
- Admin password fields (sign in, reset, re-auth) have a show/hide button
  (44 px, translated label in all seven languages, `aria-pressed`).
- `DEV_SIMPLE_ADMIN_LOGIN` (API env, default `false`): on a developer machine the
  admin login is email + password only, with no 2FA enrolment, login
  rate limit or lockout. The API refuses
  to start with it outside `NODE_ENV=development`, so staging and production
  keep mandatory owner/manager 2FA. Covered by a config test.
- Footer redesigned (mobile first): brand and address (links to Contact) once,
  two labelled columns (Journeys, Contact with WhatsApp and FAQ), then the
  no-payment note, legal links and a © line. Removes the repeated brand name and
  the misleading ↗ on an internal link. Uses existing UI strings only, checked
  in all seven languages at 390 px (no overflow, 44 px targets, axe clean) and
  at 1440 px.
- Fixed a hydration mismatch on every page (JSON-LD `nonce`, which browsers hide
  after parsing) and a Next image warning for media without size variants.
- "Beyond Egypt" now uses the licensed stock photo `sinai-mountains.jpg` as its
  cover (catalog for fresh setups; linked in the local dev DB). Its alt text
  already exists in all seven languages. The Petra clip stays unpublished
  (`unknown` rights) and the collection's hero slide remains a draft.

- File 08 review: ticked I1–I8 (already implemented, evidence in earlier
  verification files) and recorded font gaps for scripts outside the launch set.
  The web middleware called `/v1/public/locales` on every page request and that
  endpoint built the full catalog (~19 ms inside Docker). It now reads only the
  two i18n settings rows (~8 ms) and the middleware caches live locales for
  60 s (10 s retry after a failure, keeping the last known list).
- Mobile rendering budget work (2026-11-14), measured with the local QA stack:
  client components now receive only the fields they render (cards drop
  gallery/itinerary/items/notes; the layout shell gets six site fields instead
  of the whole site; navigation collections drop images), home HTML 198 → 164 kB;
  Manrope/Marcellus split by script with `unicode-range` (Latin-only preload);
  the language menu uses the system font so a closed menu no longer downloads
  Cyrillic/Latin-Extended subsets; `content-visibility: auto` on below-the-fold
  home sections and the footer (first layout 95 → 35 ms); all images below the
  hero are deferred; off-screen gallery videos get their poster only when
  visible. Lighthouse 3-run medians: home mobile 92 → 95 (LCP 3.24 → 2.87 s),
  trip 94 → 95 (3.12 → 2.97 s), desktop 98 → 99 (1.17 → 0.90 s), CLS 0,
  accessibility 100. The strict <2.5 s mobile LCP is still not met; see
  `docs/build-order-verification.md`.

- File 07 reconciles the old scaffold checklist with seven current workspaces,
  frozen Node 22/pnpm installation, app readiness, PostgreSQL/Mailpit and local
  Husky setup. CI now enforces maintained-source formatting; generated Drizzle
  metadata and OpenAPI snapshots are not rewritten by the formatter.
- Replaced CI's whole-checkout Gitleaks mount with offline source/history
  exports and disabled checkout credential persistence. Full-history scanning
  mirrors all refs without checkout config/current env files; committed ignored
  paths remain scannable. Four real Git/Gitleaks regressions cover clean,
  deleted remote-only secrets, empty and shallow histories with redacted logs.
  Local frozen install, 105 unit tests, lint/typecheck/build, workflow validation
  and dependency audit pass. See `docs/scaffold-verification.md`; no remote CI
  or deployment ran. Stop before file 08; file-06 launch gaps remain open.

- File 06 reconciles M0–M7 and checks the already implemented public M2/M3 work;
  adds a five-command fresh setup with a private initial-owner link, current
  add-trip/deploy/backup handoff and 259 real-stack screenshots (187 public,
  72 synthetic admin). Existing configuration and data are preserved.
- Corrected responsive image candidates to match worker outputs and separated
  home reveals from dialog imports (Linux home First Load JS 146 → 132 kB).
  Fixed genuine no-JS trip rendering by resolving Private on the server and
  removing the public streaming loading boundary; content, prices and WhatsApp
  now render without JS in all seven languages. Private URL/booking preselection
  works in pages and intercepted overlays.
- Local file-06 checks: 105 unit and 52 PostgreSQL tests, all 46 distinct public
  browser cases verified (45 full-run passes plus the stabilized 21-locale/width
  rerun), 14 admin browser passes, builds/typecheck/lint and clean dependency
  audit. Added repeatable Lighthouse gates that fail on missed strict budgets:
  final three-run medians 92/100 home mobile, 93/100 trip, 98/100 desktop, CLS 0.
  Mobile LCP remains 3.1–3.2 s against <2.5 s; real staff/device, content/legal/
  security and remote deployment acceptance remain open. Evidence:
  `docs/build-order-verification.md`. Stop before file 07.

- Implemented file 05 dashboard in EN/IT/ES/FR/DE/RU/TR: real auth/MFA/setup/reset,
  mobile tabs/desktop navigation, install/offline shell, requests/privacy,
  translated trip sections, prices/bulk/history, collections/packages, media,
  hero ordering/scheduling/preview, homepage/pages/FAQ, review queue/languages,
  owner settings/users, audit/history and account controls.
- Added exact revision IDs for accessible Undo, editor review drafts, preserved
  page/duplicate translation provenance, MFA policy/session revocation, private
  generic Web Push with its own durable queue, and poster-frame controls.
  Fixed nullable/creation restores and price-confirmation edge cases. Runtime
  admin URLs/config/readiness now support actual built-image promotion.
- Local checks: 105 unit, 52 PostgreSQL and 14 dashboard browser tests, including
  real owner UI → public price/hero revalidation and Undo, actual image upload,
  keyboard ordering, seven-language saves and automated accessibility checks.
  Root/admin/image builds, lint/typecheck and production dependency audit pass.
  Public container regression: 37 pass. Added a pinned Next.js repeat tag
  invalidation maintenance patch, proved failing before/passing after against
  the real cache, and repeated actual publication/Undo twice in one process.
  Admin ZAP baseline has no High; the inline-style Medium remains a launch
  review gate. Real two-staff usability, HTTPS push/SMTP, authenticated staging
  security, legal/native review and VPS acceptance remain open. Evidence:
  `docs/admin-verification.md`; no remote deployment or next-file work is claimed.

- Completed file 04's local implementation/audit phases: HMAC-backed session
  revocation, race-safe password/MFA transitions, revoke-all and bounded device
  recognition with seven-language new-device emails. Staff must log in again
  after this upgrade; rotating SESSION_SECRET revokes existing cookies.
- Added reauthenticated phone-specific privacy export/erase, historical copy and
  pending-notification scrubbing, calendar-month retention and explicit immutable
  anonymization state; tightened CSV formula escaping and codec child environments.
- Hardened 128-bit HTML nonces/fallback CSP, streaming body bounds/deadlines,
  exact JSON type and trusted proxy/origin validation. Prepared unpublished,
  idempotent privacy drafts in all seven languages without provider calls.
- Local security acceptance: 101 unit, 43 DB and 37 browser tests (three widths,
  seven locales), eight operational cases, actual encrypted restore, builds,
  dependency/source/config checks. ZAP completed with warnings: no High, one
  Medium type for the plan's permitted inline styles. Real staging/VPS/admin UI,
  legal publication, off-site restore and that launch finding remain open.
  Evidence: `docs/security-verification.md`; subsequent dashboard work is recorded above.

- Completed file 03's local integration phases: operational admin scaffold and
  dependency readiness; runtime browser/API/canonical/sitemap URLs; private signed
  draft previews with seven-language status copy and disabled draft bookings.
- Added non-root/read-only Docker images, private production PostgreSQL roles,
  Caddy TLS/security/AVIF negotiation, authenticated isolated staging, SHA-based
  deploy/rollback with proxy snapshots, private backups, fail-closed staging scrub,
  optional Cairo refresh timers, restic and operator monitoring/runbooks.
- Prepared CI/release/Renovate, privacy-limited Sentry/GlitchTip-compatible code
  events, opt-in self-hosted analytics guards and seven-language owner summaries.
  No external translation, error, analytics, production mail or storage service
  was used. Local acceptance: 96 unit, 33 DB integration, 34 container browser,
  8 simulated operational cases, actual staging auth/encrypted restore, root/image
  builds and source/config checks. Lighthouse home 93/100, trip 94/100; strict
  LCP/real VPS/remote CI/admin UI and operator go-live gates remain open.

- Recorded the standing owner rule: every future content/UI edit includes all
  seven core locales together; shared behavior/layout/prices are verified in
  all seven. Core translations are authored directly without a translation
  subscription, and newly missing/stale translations block completion.

### Complete seven-language content — 2026-11-12

- Authored all existing site content in IT/ES/FR/DE/RU/TR alongside EN: 374
  translated source phrases plus 35 language-independent sources, covering every
  tour, draft package, collection, home block, itinerary/item, note and image alt.
  Stored the translations in the repository and an idempotent DB seed; human
  content wins. No translation service, subscription or provider key is required.
- Fixed hero text inheritance to resolve translations from its collection and
  localized departure/itinerary labels and confirmation plurals/pickup labels.
- Changed language links to document navigation so HTML language/direction and
  locale fonts update together; added comprehensive real-language browser checks.

### Backend and revised plans — 2026-11-12

- Applied the seven-core-language change (EN/IT/ES/FR/DE/RU/TR), added FR/DE/TR
  UI drafts, phone defaults, core routing/switcher handling and parity/browser checks.
  Corrected stale German-auto acceptance examples; native review remains pending.
- Implemented file 02 in phases B1–B6: self-hosted PostgreSQL schema/migrations,
  real idempotent catalog/media seed, Hono public/admin API, server booking prices,
  atomic snapshots/outbox, authentication/MFA/CSRF/RBAC, draft publication/Undo,
  price bulk previews, hero/homepage controls, audit/revisions and signed API previews.
- Added private quarantine/magic-byte upload validation, HEIC fallback decoding,
  image/video variants, rights gates, AVIF/Range delivery and versioned hashes.
  Added pg-boss SMTP/revalidation/translation/retention/cleanup/weekly price jobs.
- Verified 86 unit and 29 PostgreSQL integration tests, OpenAPI snapshot, local
  real-stack browser booking/SMTP and authenticated price/hero invalidation/Undo.
  Local Lighthouse: optimized home 93/100 and trip 93/100. Strict LCP <2.5 s,
  native content approval and production acceptance stay open. See backend evidence.
- Added least-privilege development compose roles, unique local config generator,
  pinned test/password data setup and API/worker documentation. File 03 and admin
  UI remain outside this handoff.

### Earlier frontend implementation

- Reviewed project plans, catalog and asset boundaries; added a phased M0
  execution file honoring the user's file-by-file handoff requirement.
- Recorded environment prerequisites and source inconsistencies for follow-up.

- Completed the overview scope/source review and added phases directly in
  `docs/00-overview.md`; recorded the user's numerical file order and mandatory
  handoff after each file.
- Incorporated current EN/IT/ES/RU, automatic-translation and admin hero-order
  requirements; corrected the overview link to `08-i18n-plan.md`.
- Initial workspace files preceded the order clarification. The public frontend
  has now been implemented and verified locally; DB/admin/deployment gates remain
  pending under the user's file-by-file handoff.
- Added the mobile-first Concept E public site: Private-first home, API-driven
  story hero, collections and trip overlays, desktop accordion/drawers, galleries,
  My trip builder, shared price/day logic, request sheet and confirmation contract.
- Added EN/IT/ES/RU dictionaries, live-locale discovery, honest language fallback,
  RTL layout, vendored fonts/licenses, SEO, CSP and protected revalidation endpoint.
- Kept production reads behind validated public API contracts. Added an isolated
  read-only catalog/media fixture; actual bookings cannot succeed without the API.
- Verified 29 unit/contract tests and 21 browser tests at 390/768/1440, production
  build, typecheck and lint. Local Lighthouse mobile: home 90/100, trip 95/100
  (performance/accessibility). Strict mobile LCP budget remains unmet; see
  docs/frontend-verification.md for evidence, limits and integration follow-ups.
