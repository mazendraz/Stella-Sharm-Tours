# Stella Sharm Tours search visibility

## Google Search Console and Business Profile · 29 November 2026

- Production release `v1.0.1` completed successfully. The live crawl checked all 336 sitemap URLs and 364 internal links with zero errors. One warning remains for the 74-character French water activities title.
- Three mobile Lighthouse runs against the released English homepage scored 93, 94 and 93 for performance, with 100 for accessibility and SEO in all three. LCP measured 3.2, 3.1 and 3.2 seconds. Search Console field data is a separate acceptance check.
- In an English and Italian non-branded web search sample for private Ras Mohammed tours by car, Stella's official URL was absent from the returned results. This is a web search observation, not a Gemini or ChatGPT citation test.

- The Stella Google account owns the verified `stellasharmtours.com` domain property. Search Console read the sitemap successfully and discovered 336 pages.
- Google accepted indexing requests for the English homepage, private collection and private Ras Mohammed trip. The homepage was discovered but not indexed at inspection time. The two private URLs were unknown to Google before their requests.
- The existing managed Business Profile displayed 5.0 from 515 Google reviews. Its Website field pointed to WhatsApp. The new Website URL, `https://stellasharmtours.com/en`, was saved and shown as pending Google's review. The separate WhatsApp contact was present and was not edited.

## Release checkpoint · 29 November 2026

The upstream release already contains the broader SEO work from PR #21 and the deployment verification fix from PR #23. Commit `0b1b65d` passed staging and is the commit tagged `v1.0.1`. Check the production run before taking any further release action. The current local checkout also contains unrelated uncommitted work and is not the source of this release. [Staging run](https://github.com/mazendraz/Stella-Sharm-Tours/actions/runs/46276854174) · [Production run](https://github.com/mazendraz/Stella-Sharm-Tours/actions/runs/46281609419)

The upstream implementation still catches settings errors by returning an empty indexable locale list in `apps/web/src/lib/seo.tsx`. Carry the tested core-locale fallback forward on a branch based on the deployed upstream commit. The upstream release also has an editable, seven-language FAQ draft workflow in `scripts/seed-faq-drafts.ts` and `data/content/faq-verified.json`. Check published and draft questions before importing anything so staff edits and publication decisions are preserved.

## Phase 1 · Crawling and indexing

On 29 November 2026 the public sitemap returned 336 URLs. All seven homepages returned HTTP 200 and permitted indexing. The English private collection and all 38 English trip pages were reachable. Each English trip and the six other core translations of the private Ras Mohammed trip returned a self-referencing canonical, a description, an index directive and TouristTrip markup. The seven homepages all used the same brand-only title and lacked a description.

- [x] Preserve the seven known indexable core languages when site settings are temporarily unavailable. Auto locales still require a successful settings read.
- [ ] After deployment check live HTML with URL Inspection for home, private tours and Ras Mohammed. Verify Google's selected canonical and check sitemap processing in the verified domain property. Public HTTP checks cannot establish index inclusion.

## Phase 2 · Search results and answers

- [x] Supply a localized home title and description, plus descriptions for FAQ and contact. Use the catalog title, duration and highlights when a trip has no editorial SEO description. Preserve all editorial overrides.
- [x] Identify the agency consistently across home and trip structured data. Include the existing office address when available, label priced offers where possible and express itinerary stops in order.
- [ ] The live English FAQ contained one booking-confirmation question. Expand the editable FAQ using real customer questions. Start with private versus group options and hotel pickup. Link to the applicable trip or collection, verify inclusions against the active product and publish equivalent answers in all seven core languages. Keep trip-specific prices in the catalog.
- [x] Add a localized Ras Mohammed comparison to the FAQ using the catalog's bus, private car and White Island boat records. Display live names, durations and highlights with links to the full inclusions. Hide withdrawn options and suppress the comparison if fewer than two are available.

## Phase 3 · Measure discovery

- [ ] Submit the canonical sitemap to the verified Google Search Console property. Record a dated baseline of indexed trip pages and non-brand impressions, clicks and landing pages by country. Compare consecutive 28-day windows and account for seasonality and publication dates.
- [ ] Check that the owner's Google Business Profile and Tripadvisor listing point to the canonical site and show current contact details. Edit owner accounts only with access and verified business facts.
- [ ] Record sample questions such as “Which private tour visits Ras Mohammed from Sharm?” and “How do the bus and boat trips differ?” in the relevant languages. Log the date, service, language, cited URL and whether the reference is the official site or a third party. Track ChatGPT referral visits separately from citations. A prompt sample is qualitative evidence and cannot establish a ranking across users.

Google requires an indexed, snippet-eligible page for its AI search features. OpenAI distinguishes its search crawler from its training crawler. The public robots policy allows search crawling. Actual crawler visits require production log evidence. [Google Search Central](https://developers.google.com/search/docs/appearance/ai-features) · [OpenAI crawler documentation](https://developers.openai.com/api/docs/bots)

## Phase 4 · Mobile performance

A single mobile Lighthouse run on the published English homepage on 29 November scored 79 for performance, 100 for accessibility and 92 for SEO. LCP was 3.1 seconds, total blocking time was 570 ms and layout shift was zero. The SEO audit flagged the missing description. The largest visible element was the hero cover and the browser already requested it eagerly with high priority.

- [ ] Record three comparable mobile runs against a production build before and after changes. Profile the long main-thread tasks and homepage hydration, defer work for offscreen interactive sections where the trace shows it helps, and compare responsive hero image sizes. Keep server-rendered links and text available to crawlers.
- [ ] Target the project's mobile performance score of at least 90 and accessibility score of 100. Inspect Search Console's mobile Core Web Vitals separately when sufficient real-user data exists.

## Local verification

The updated metadata rendered in the fixture environment for home, contact, FAQ and a trip in all seven core languages. The FAQ comparison expanded from the keyboard and showed three catalog links in every core language. The page fit 390, 768 and 1440 px widths. The repository unit suite, lint and package typechecks passed. Live scores above describe the published version before these changes.
