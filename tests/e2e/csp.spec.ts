import { test, expect } from '@playwright/test';
import { createHash } from 'node:crypto';

// The production build behind server-csp.mjs (audit 2026-12 PERF-02): every
// public page type in all seven core languages loads without a single CSP
// violation or blocked script, and the policy's hashes are exactly the inline
// scripts of the HTML that was served. Hashes are computed per response, so
// every build (CI builds afresh each run) must match without a stored list.
const locales = ['en', 'it', 'es', 'fr', 'de', 'ru', 'tr'] as const;
const paths = ['', '/c/sea', '/t/quad-bike-safari'] as const;
const scriptSrc = (csp: string) =>
  csp.split(';').find((v) => v.trim().startsWith('script-src')) ?? '';
const sha = (code: string) =>
  "'sha256-" + createHash('sha256').update(code).digest('base64') + "'";

test('every page type in seven languages runs under the hash CSP', async ({
  page,
  request,
}, info) => {
  test.skip(info.project.name !== 'mobile', 'once per run');
  test.setTimeout(300_000);
  const problems: string[] = [];
  page.on('console', (m) => {
    if (
      m.type() === 'error' &&
      /content security policy|refused to (execute|load)|csp/i.test(m.text())
    )
      problems.push(page.url() + ' console: ' + m.text());
  });
  page.on('pageerror', (e) =>
    problems.push(page.url() + ' error: ' + e.message),
  );
  await page.addInitScript(() => {
    document.addEventListener('securitypolicyviolation', (e) =>
      console.error(
        `CSP violation: ${e.violatedDirective} ${e.blockedURI} ${e.sample}`,
      ),
    );
  });
  for (const locale of locales)
    for (const path of paths) {
      const url = '/' + locale + path;
      const response = await request.get(url);
      expect(response.status(), url).toBe(200);
      const csp = response.headers()['content-security-policy'] ?? '';
      const policy = scriptSrc(csp);
      expect(policy, url).not.toMatch(/unsafe-inline|unsafe-eval|nonce-/);
      expect(csp, url).not.toContain('stella-script-hashes');
      const html = await response.text();
      const inline = [
        ...html.matchAll(/<script(\s[^>]*)?>([\s\S]*?)<\/script>/g),
      ].filter(
        (m) =>
          !/\ssrc=/.test(m[1] ?? '') &&
          !/type="application\/ld\+json"/.test(m[1] ?? '') &&
          m[2]!.trim(),
      );
      expect(inline.length, url).toBeGreaterThan(0);
      const fromHtml = [...new Set(inline.map((m) => sha(m[2]!)))].sort();
      const fromHeader = (policy.match(/'sha256-[^']+'/g) ?? []).sort();
      expect(fromHeader, url).toEqual(fromHtml);
      await page.goto(url);
      await expect(page.locator('h1').first(), url).toBeVisible();
      await page.waitForLoadState('networkidle');
    }
  expect(problems).toEqual([]);
});
