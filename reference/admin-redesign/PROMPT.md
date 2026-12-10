# Task: implement the approved admin dashboard redesign (Stella Sharm Tours)

You are working in the `stella-project-kit` monorepo. Read `AGENTS.md` first and follow all of its hard rules (7 core languages, prices only from the DB, WCAG 2.2 AA, 390/768/1440, small PRs, CHANGELOG).

## Why
The admin (`apps/admin`) is used day to day by the **company owner, who is not technical**. He handles booking requests, trips, prices, photos and the homepage. Today the sidebar has 19 items, many of them developer tools (SEO, AI visibility, verification, translations…). Goal: **the owner sees 5 simple pages**. Developer tools stay in the codebase, visible only to a new `developer` role.

## Design reference (attached / in this folder)
`reference/admin-redesign/`:
- `Main.dc.html` — Overview, desktop
- `Trips.dc.html` — Trips & prices, desktop (one row shows inline price editing)
- `Website.dc.html` — Website page, "Top slides" tab
- `MobileHome.dc.html` — Overview on a 390×844 phone
- `MobileTrips.dc.html` — Trips on phone, price edit bottom sheet open

These are **visual mockups** in the same `.dc.html` format as `reference/mockup/`. `<x-dc>`, `<sc-for>`, `{{…}}`, `data-props` and `support.js` are mockup syntax only: **do not copy them** into the app. Rebuild the look with the existing admin React components and the CSS variables in `apps/admin/src/app/globals.css` (`--ink`, `--paper`, `--surface`, `--line`, `--accent`, `--green`…). All names, counts and prices in the mockups are sample data; real data must come from the API. Coloured squares stand for real thumbnails. The exact wording in the mockups is the intended English copy.

## Non-negotiables
1. **Do not delete any screen, route, API endpoint or DB table.** Hide and regroup only.
2. **No DB schema changes**, except extending the role constraint/enum for `developer` if one exists.
3. Every permission check keeps using `can()` from `packages/shared/src/admin.ts`. Hiding something in the nav is not enough: direct URLs must still be guarded (existing `guard()` / `<NoAccess />` in `apps/admin/src/components/admin-app.tsx`).
4. Every new or changed UI string goes into **all 7** files in `apps/admin/messages/` (en, it, es, fr, de, ru, tr) with real translations, following the existing pattern (check `scripts/admin-messages.mjs`).
5. Reuse existing logic (price validation, large-price confirmation, bulk price modal, publish/unpublish, WhatsApp link builder, drag reorder). Do not write a second implementation of anything that already exists.
6. If the mockup conflicts with an existing behaviour you would have to remove, keep the behaviour and list the conflict in your PR description.

## Step 1 — `developer` role + new navigation
- `packages/shared/src/admin.ts`: add `developer` to `roles`. It gets every permission `owner` has, plus a new permission `advanced: ['developer']`.
- Developer can only be assigned from a CLI/seed script, never from the Team invite dialog (owner must not see it as an option).
- Replace `navGroups` in `apps/admin/src/components/ui/app-shell.tsx` with:
  - Main (no group label, everyone with permission): **Overview** `/`, **Requests** `/requests` (badge stays), **Trips & prices** `/trips`, **Photos & videos** `/media`, **Website** `/website`.
  - Group "Developer" (permission `advanced`): SEO `/seo`, Travel guides `/content`, Verification `/verification`, AI visibility `/visibility`, Translations `/translations`, Language settings `/settings/languages`, Activity `/activity`.
  - Change the route guards of those 7 pages to `advanced`.
- **Settings** and **Team** leave the sidebar. They open from the account button at the bottom of the sidebar (desktop) and the avatar in the top bar (phone), still guarded by `settings` / `users`.
- Phone bottom nav: exactly the 5 main items (labels Home, Requests, Trips, Photos, Website). No "More" tab for owner; developer reaches developer pages from the account menu.
- Add to the `redirects` map: `/prices` → `/trips`, `/hero` → `/website?tab=slides`, `/homepage` → `/website?tab=sections`, `/pages` → `/website?tab=pages`. Detail routes (`/hero/:id`, `/pages/:id`, `/trips/:id`…) keep working, and their back links point to the new parent page/tab.

## Step 2 — Trips & prices (`/trips`), see `Trips.dc.html`, `MobileTrips.dc.html`
- Title "Trips & prices". Header buttons: "Raise or lower prices together" (move the existing bulk modal from `screens/prices.tsx`) and "New trip".
- Tabs: **Trips** · **Packages** · **Collections** with counts. `/packages` and `/collections` URLs open the same page with that tab active.
- Filters: one search box + one row of collection chips with counts ("All" first). Remove the status / format dropdowns and the "group by collection" toggle; when "All" is selected keep grouping by collection.
- Trip row: thumbnail, title, subtitle "<collection> · Group or private | Private only". **Remove** the slug line, Format, Languages and Updated columns.
- **Inline price edit**: the main price shows as a dashed button ("€55 / person" + pencil). Click → number input + Save, "was €55" hint, Enter saves, Esc cancels. Use the same endpoint, validation and large-change confirmation the Prices screen and trip editor use today. On phone it opens a bottom sheet (−/+ buttons step 5, big input, "Save — website updates now"). Users without `prices` permission see a read-only price.
- Status badge → switch "Shown on website" that calls the existing publish/unpublish action. Confirm only when hiding. Without `publish` permission show a read-only label.
- Private price, "per", valid dates stay in the trip editor (it already has a prices section). Remove Prices from the nav.
- Packages tab: same row style; subtitle "4 days · 4 trips"; price "from €340" read-only (edited inside the package).
- Collections tab: same row style; subtitle "9 trips". Show the virtual "Private with Stella" collection as "Filled automatically with private trips" instead of "Virtual: managed from Homepage".
- Keep drag-to-reorder where it exists today.

## Step 3 — Website (`/website`), see `Website.dc.html`
- Tabs: **Top slides** (current Hero list), **Homepage sections** (current Homepage editor), **Pages & FAQ** (current pages index, tab shows "N empty" when policy pages are empty), **Contact details** (only the Contact and Social links sections of Settings; Business details, Booking rules and Customer data requests stay in Settings).
- Top slides as a card grid (3 columns desktop, 1 on phone): image, order number, title, "Button opens: …", phone/desktop chips, "Shown" switch, "Add slide" button.
- **Pairing (UI only, no schema change):** a `mobile` slide and a `desktop` slide with the same `cta_type` + `cta_target` show as **one** card with "Phone ✓" and "Desktop ✓". Switching or reordering the card applies to both rows (keep their `sort` adjacent). An `all` slide is one card with both chips. A slide missing its pair shows the missing chip as "Phone —" and a link to add it.
- Remove Display time and Schedule from the list (they stay in the slide editor). The "more than ten live slides" warning must count live slides **per device**, not total rows.
- In Homepage and Settings editors replace the row of 7 language pills with one compact language select defaulting to EN (all 7 locales stay editable).

## Step 4 — Overview (`/`), see `Main.dc.html`, `MobileHome.dc.html`
- Header: date + "Good afternoon/morning/evening" (localized), "Open the website ↗".
- 3 cards: **New requests waiting for a reply** (dark card, links to new requests, "Oldest: 5 days ago"), **Requests this week** ("N confirmed"), **Trips on the website** (published count; "All have a price ✓" or "N missing a price" linking to those trips).
- Remove the "Texts to translate or review" card for non-developers.
- "Reply to these": newest requests with status New (max 5): name, age, short summary, green **WhatsApp** button (reuse the requests screen's WhatsApp link, `#128c4a` background, white text) and "Open". Older than 3 days → age in red with "waiting long".
- "To finish on the website": max 5 items from the existing needs-attention data, in plain owner language (e.g. "Write your cancellation policy", "4 packages are still hidden"). Developer-only items (SEO, translations, verification) only for developer.

## Step 5 — visual cleanup (whole admin)
- Focus ring only on `:focus-visible` (today `--btn-ring` makes many buttons look permanently outlined).
- Phone: Requests status tabs become one horizontally scrollable chip row (no wrapping onto 2 lines). Fix the stray "…" button alone on its own line under the Collections title.
- No empty state or help text visible to non-developers may mention CLI commands, file paths, CSV templates or `pnpm`/`node`.
- All touch targets ≥ 44px.

## Tests and delivery
- One PR (or commit) per step, in order 1 → 5. After each: `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm test:e2e:admin`; check 390, 768 and 1440 px; update `CHANGELOG.md`.
- Add/adjust tests: owner does not see developer nav and gets NoAccess on `/seo`; developer sees it; Team dialog never offers `developer`; inline price save (success, validation error, cancel); redirects `/prices`, `/hero`, `/homepage`, `/pages`; slide pairing logic (unit test).
- Update `tests/screens.ts` / admin e2e selectors that relied on the old nav.
- Do not touch `apps/web` or prices data. Do not add dependencies unless unavoidable (say why).

**Before writing code:** read the files you will change, then post a short plan listing each file per step and any conflict with the mockups. Then implement step 1.
