import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';

// Static public pages (audit 2026-12 PERF-02), on the production build:
// every public page type is cached after its first visit, in all seven core
// languages, keeps a CSP made of hashes that match the cached HTML, and
// made-up addresses are answered 404 without entering the cache.
const locales = ['en', 'it', 'es', 'fr', 'de', 'ru', 'tr'] as const;
const pages = [
  '',
  '/c/sea',
  '/t/quad-bike-safari',
  '/faq',
  '/contact',
  '/guides',
] as const;
const sha = (code: string) =>
  "'sha256-" + createHash('sha256').update(code).digest('base64') + "'";
const inlineHashes = (html: string) =>
  [
    ...new Set(
      [...html.matchAll(/<script(\s[^>]*)?>([\s\S]*?)<\/script>/g)]
        .filter(
          (m) =>
            !/\ssrc=/.test(m[1] ?? '') &&
            !/type="application\/ld\+json"/.test(m[1] ?? '') &&
            m[2]!.trim(),
        )
        .map((m) => sha(m[2]!)),
    ),
  ].sort();
const policyHashes = (csp: string) =>
  (
    (csp.split(';').find((v) => v.trim().startsWith('script-src')) ?? '').match(
      /'sha256-[^']+'/g,
    ) ?? []
  ).sort();

test('every public route type is registered for the page cache', async ({}, info) => {
  test.skip(info.project.name !== 'mobile', 'once per run');
  const manifest = JSON.parse(
    await readFile('apps/web/.next/prerender-manifest.json', 'utf8'),
  ) as {
    routes: Record<string, unknown>;
    dynamicRoutes: Record<string, unknown>;
  };
  const cached = Object.keys(manifest.dynamicRoutes);
  for (const route of [
    '/[locale]',
    '/[locale]/t/[slug]',
    '/[locale]/c/[slug]',
    '/[locale]/faq',
    '/[locale]/contact',
    '/[locale]/guides',
    '/[locale]/guides/[slug]',
    '/[locale]/legal/[key]',
  ])
    expect(cached, route).toContain(route);
});

test('second visit is a cache hit with matching CSP hashes, in seven languages', async ({
  request,
}, info) => {
  test.skip(info.project.name !== 'mobile', 'once per run');
  test.setTimeout(300_000);
  for (const locale of locales)
    for (const path of pages) {
      const url = '/' + locale + path;
      const first = await request.get(url);
      expect(first.status(), url).toBe(200);
      const second = await request.get(url);
      expect(second.status(), url).toBe(200);
      expect(second.headers()['x-nextjs-cache'], url).toMatch(/HIT|STALE/);
      const csp = second.headers()['content-security-policy'] ?? '';
      expect(csp, url).not.toContain('nonce-');
      expect(policyHashes(csp), url).toEqual(inlineHashes(await second.text()));
    }
});

test('made-up trip addresses answer 404 and never come from the cache', async ({
  request,
}, info) => {
  test.skip(info.project.name !== 'mobile', 'once per run');
  for (const locale of ['en', 'ru'] as const)
    for (let i = 0; i < 3; i++) {
      const url = `/${locale}/t/no-such-trip-${Date.now()}-${i}`;
      for (let visit = 0; visit < 2; visit++) {
        const r = await request.get(url);
        expect(r.status(), url).toBe(404);
        expect(r.headers()['x-nextjs-cache'] ?? 'none', url).not.toMatch(
          /HIT|STALE/,
        );
      }
    }
});

test('a revisit never turns a page into a body-less 304 with the closed policy', async ({
  page,
  request,
}, info) => {
  test.skip(info.project.name !== 'mobile', 'once per run');
  const first = await request.get('/en/t/quad-bike-safari');
  const etag = first.headers()['etag'];
  const again = await request.get('/en/t/quad-bike-safari', {
    headers: {
      Accept: 'text/html',
      ...(etag ? { 'If-None-Match': etag } : {}),
    },
  });
  expect(again.status()).toBe(200);
  expect(
    policyHashes(again.headers()['content-security-policy'] ?? ''),
  ).toEqual(inlineHashes(await again.text()));
  // The browser path that broke in CI: load, then load again from its cache.
  const errors: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  for (let i = 0; i < 2; i++) {
    await page.goto('/en');
    await expect(page.locator('[data-enhanced=true]').first()).toBeAttached();
  }
  expect(errors.filter((e) => /Content Security Policy/i.test(e))).toEqual([]);
});
