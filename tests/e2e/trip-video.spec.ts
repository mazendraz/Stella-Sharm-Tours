import { test, expect, type Page } from '@playwright/test';

// Trip gallery video (owner request, 2026-12-29): what is downloaded, and
// when. The fixture trips have a photo first and the video as second slide.
const portrait = '/en/t/fixture-video-portrait',
  landscape = '/en/t/fixture-video-landscape';

// Video files the server was asked for since the test began, in order. Asked
// of the fixture, because WebKit does not report media requests to Playwright.
const log = 'http://127.0.0.1:4100/fixture/clips';
const seen = async (page: Page) => (await page.request.get(log)).json();
test.beforeEach(async ({ request }) => {
  await request.delete(log);
});
const showVideo = (page: Page) =>
  page
    .locator('.gallery')
    .evaluate((el) => el.scrollTo({ left: el.clientWidth }));
const playing = (page: Page, selector: string) =>
  expect
    .poll(() =>
      page
        .locator(selector)
        .evaluate(
          (v: HTMLVideoElement) => !v.paused && v.muted && v.currentTime > 0,
        ),
    )
    .toBe(true);
const inline = '.gallery .trip-video > video';

test('downloads the light clip on its slide and the full file on tap', async ({
  page,
}) => {
  await page.goto(portrait, { waitUntil: 'load' });
  await expect(page.locator('.trip-video')).toBeAttached();
  await page.waitForTimeout(1500);
  expect(await seen(page)).toEqual([]);

  await showVideo(page);
  await playing(page, inline);
  // Visible, not only running underneath the slide's photo.
  await expect(page.locator(inline)).toHaveCSS('opacity', '1');
  // Wide screens crop to the landscape clip; phones get the uncropped one.
  const wide = page.viewportSize()!.width >= 768;
  const light = 'fixture-portrait/mp4_' + (wide ? 'h' : 'v');
  expect(await seen(page)).toEqual([light]);

  await page.getByRole('button', { name: 'Enlarge video' }).click();
  const viewer = page.locator('dialog.trip-video-dialog');
  await expect(viewer).toBeVisible();
  await playing(page, 'dialog.trip-video-dialog video');
  expect(await seen(page)).toEqual([light, 'fixture-portrait/mp4_f']);
  expect(await viewer.boundingBox()).toMatchObject(page.viewportSize()!);

  await viewer.getByRole('button', { name: 'Close' }).click();
  await expect(viewer).toBeHidden();
  await playing(page, inline);
});

test('landscape footage plays its landscape clip', async ({ page }) => {
  await page.goto(landscape);
  await expect(page.locator('.trip-video')).toBeAttached();
  await page.waitForLoadState('networkidle');
  await showVideo(page);
  await playing(page, inline);
  expect(await seen(page)).toEqual(['fixture-landscape/mp4_h']);
});

test('Escape closes the viewer and leaves the trip panel open', async ({
  page,
}) => {
  await page.goto('/en/c/sea', { waitUntil: 'networkidle' });
  // The fixture trip is in no list: open its panel as a link would.
  await page.evaluate(
    (href) =>
      (
        window as unknown as {
          next: { router: { push(href: string): void } };
        }
      ).next.router.push(href),
    portrait,
  );
  const panel = page.locator('.panel-trip');
  await expect(panel).toBeVisible();
  await showVideo(page);
  await panel.getByRole('button', { name: 'Enlarge video' }).click();
  const viewer = page.locator('dialog.trip-video-dialog');
  await expect(viewer).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(viewer).toBeHidden();
  await expect(panel).toBeVisible();
  await expect(page).toHaveURL(new RegExp(portrait + '$'));

  // A second Escape right behind the first belongs to the panel.
  await panel.getByRole('button', { name: 'Enlarge video' }).click();
  await expect(viewer).toBeVisible();
  await page.evaluate(() => {
    for (let press = 0; press < 2; press++)
      document.activeElement!.dispatchEvent(
        new KeyboardEvent('keydown', {
          key: 'Escape',
          bubbles: true,
          cancelable: true,
        }),
      );
  });
  await expect(viewer).toBeHidden();
  await expect(panel).toBeHidden();
});

test('reduced motion waits for the play button', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(portrait);
  const play = page.getByRole('button', { name: 'Play video' });
  await expect(play).toBeAttached();
  await showVideo(page);
  await expect(play).toBeInViewport();
  await page.waitForTimeout(1000);
  expect(await seen(page)).toEqual([]);
  await play.click();
  await playing(page, inline);
  await page.getByRole('button', { name: 'Pause video' }).click();
  await expect(play).toBeVisible();
  expect(
    await page.locator(inline).evaluate((v: HTMLVideoElement) => v.paused),
  ).toBe(true);
});
