import { test, expect, type Page } from '@playwright/test';

// English pages are static and render euros; the browser switches en-GB/en-US
// visitors to £/$ after load. Every currency is laid out in the same grid cell,
// so the switch must not move anything: CLS exactly 0 (audit 2026-12 PERF-02).
test.use({ locale: 'en-GB' });

async function cumulativeLayoutShift(page: Page) {
  return page.evaluate(
    () =>
      new Promise<{ cls: number; sources: string[] }>((resolve) => {
        let cls = 0;
        const sources: string[] = [];
        new PerformanceObserver((list) => {
          for (const entry of list.getEntries() as (PerformanceEntry & {
            value: number;
            hadRecentInput: boolean;
            sources?: { node?: Node | null }[];
          })[]) {
            if (entry.hadRecentInput) continue;
            cls += entry.value;
            for (const s of entry.sources ?? [])
              sources.push(
                s.node instanceof Element
                  ? s.node.tagName + '.' + s.node.className
                  : String(s.node?.nodeName),
              );
          }
        }).observe({ type: 'layout-shift', buffered: true });
        setTimeout(() => resolve({ cls, sources }), 1500);
      }),
  );
}

for (const path of ['/en', '/en/t/quad-bike-safari'])
  test(`no layout shift when prices switch to pounds: ${path}`, async ({
    page,
  }, info) => {
    test.skip(info.project.name !== 'mobile', 'measured at 390 x 844');
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto(path);
    const shown = page.locator('.price-swap > [data-shown]').first();
    await expect(shown).toContainText('£');
    await page.waitForLoadState('networkidle');
    const { cls, sources } = await cumulativeLayoutShift(page);
    expect(sources).toEqual([]);
    expect(cls).toBe(0);
  });

// One source for the currency: the browser's own languages. A visitor whose
// Accept-Language header disagrees with navigator.languages (privacy tools,
// Chrome's reduced header, a proxy) still gets one answer everywhere, and the
// static HTML does not depend on the header at all. Three fresh browsers in a
// row: the result must not vary.
test('header and browser language disagree: the browser decides, every time', async ({
  browser,
  request,
}, info) => {
  test.skip(info.project.name !== 'mobile', 'once per run');
  const path = '/en/t/quad-bike-safari';
  const html = async (acceptLanguage: string) =>
    (
      await request.get(path, {
        headers: { 'Accept-Language': acceptLanguage },
      })
    ).text();
  // Static page: the same bytes whatever the header says.
  expect(await html('en-US,en;q=0.9')).toBe(await html('en-GB,en;q=0.9'));
  for (let run = 0; run < 3; run++) {
    const context = await browser.newContext({
      baseURL: info.project.use.baseURL,
      locale: 'en-GB',
    });
    const page = await context.newPage();
    const seen: string[] = [];
    // A header override via extraHTTPHeaders is ignored by Chrome for
    // navigations; rewriting the request does reach the server.
    await page.route('**/*', (route) => {
      const headers = {
        ...route.request().headers(),
        'accept-language': 'en-US,en;q=0.9',
      };
      if (route.request().resourceType() === 'document')
        seen.push(headers['accept-language']);
      return route.continue({ headers });
    });
    await page.goto(path);
    expect(await page.evaluate(() => navigator.languages[0])).toBe('en-GB');
    await expect(
      page.locator('.price-swap > [data-shown]').first(),
    ).toContainText('£');
    const shown = await page
      .locator('.price-swap > [data-shown]')
      .allInnerTexts();
    expect(shown.length).toBeGreaterThan(0);
    expect(shown.filter((t) => !t.includes('£'))).toEqual([]);
    expect(seen).toEqual(['en-US,en;q=0.9']);
    await context.close();
  }
});
