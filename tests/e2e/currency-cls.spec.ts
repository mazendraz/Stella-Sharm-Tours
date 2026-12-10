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
