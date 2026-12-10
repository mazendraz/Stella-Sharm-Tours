import { test, expect } from '@playwright/test';
import type { Page } from '@playwright/test';

// An open page used to refresh itself every minute (router.refresh): a full
// server render and ~50 KB of mobile data per tab per minute, for nothing
// (audit 2026-12 N3). Now it refreshes only when shown again after being
// hidden for at least 10 minutes.

/** Counts React Server Component requests for the current page. */
function countRefreshes(page: Page, path: string) {
  const seen = { count: 0 };
  page.on('request', (request) => {
    if (request.headers()['rsc'] && new URL(request.url()).pathname === path)
      seen.count++;
  });
  return seen;
}

async function setHidden(page: Page, hidden: boolean) {
  await page.evaluate((value) => {
    Object.defineProperty(document, 'hidden', {
      configurable: true,
      get: () => value,
    });
    Object.defineProperty(document, 'visibilityState', {
      configurable: true,
      get: () => (value ? 'hidden' : 'visible'),
    });
    document.dispatchEvent(new Event('visibilitychange'));
  }, hidden);
}

test('an open page does not refresh itself in the background', async ({
  page,
}) => {
  await page.clock.install();
  await page.goto('/en/t/quad-bike-safari');
  await expect(page.locator('h1')).toBeVisible();
  const refreshes = countRefreshes(page, '/en/t/quad-bike-safari');
  await page.clock.runFor(5 * 60_000);
  await page.waitForTimeout(500); // let any request leave the page
  expect(refreshes.count).toBe(0);

  // A short switch to another app does not refresh either.
  await setHidden(page, true);
  await page.clock.runFor(2 * 60_000);
  await setHidden(page, false);
  await page.waitForTimeout(500);
  expect(refreshes.count).toBe(0);
});

test('a page shown again after 10 minutes hidden refreshes once', async ({
  page,
}) => {
  await page.clock.install();
  await page.goto('/en/t/quad-bike-safari');
  await expect(page.locator('h1')).toBeVisible();
  const refreshes = countRefreshes(page, '/en/t/quad-bike-safari');
  await setHidden(page, true);
  await page.clock.runFor(11 * 60_000);
  expect(refreshes.count).toBe(0);
  await setHidden(page, false);
  await expect.poll(() => refreshes.count).toBe(1);
  await page.waitForTimeout(500);
  expect(refreshes.count).toBe(1);
  await expect(page.locator('h1')).toBeVisible();
});
