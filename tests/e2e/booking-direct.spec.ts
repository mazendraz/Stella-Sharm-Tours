import { test, expect, type Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import type { Quote } from '../../packages/shared/src/booking';
import { requireBookingMode } from './booking-mode';

// Direct messaging (the default booking mode): the guest's WhatsApp or
// Telegram message is the booking. The chat opens at once, inside the tap,
// and the request is recorded in the background as a pending inquiry.
const quad = 'quad-bike-safari';
type Messages = Record<string, string>;
const read = async (locale: string): Promise<Messages> =>
  JSON.parse(await readFile(`apps/web/messages/${locale}.json`, 'utf8'));
const saved = (ref: string) => ({
  ref,
  estimate_eur: 15,
  whatsapp_url: 'https://wa.me/201069012881?text=Test',
  message: 'Test fixture confirmation',
});

test.beforeEach(async ({ page }) => {
  await requireBookingMode('direct');
  // Never leave the isolated fixture: answer the chat apps locally.
  await page
    .context()
    .route(/^https:\/\/(wa\.me|t\.me)\//, (route) =>
      route.fulfill({ contentType: 'text/html', body: '<title>chat</title>' }),
    );
});

async function fill(page: Page, locale: string, messages: Messages) {
  await page.goto(`/${locale}/t/${quad}`);
  await page
    .getByRole('button', { name: messages.request, exact: true })
    .click();
  const sheet = page.getByRole('dialog').last();
  await sheet.locator('.range-day:enabled').first().click();
  await expect(sheet.locator('.estimate strong')).toBeVisible();
  await sheet.getByRole('button', { name: 'Nabq Bay', exact: true }).click();
  await sheet.getByLabel(messages.name!, { exact: true }).fill('Test visitor');
  await sheet.locator('#booking-country').click();
  await sheet.locator('[data-country-option=IT]').click();
  await sheet.getByLabel(messages.phone!, { exact: true }).fill('02 1234 5678');
  return sheet;
}

/** Clicks `button` and returns the chat URL the new tab opened. */
async function chatFrom(page: Page, click: () => Promise<void>) {
  const popup = page.waitForEvent('popup');
  await click();
  const chat = await popup;
  await chat.waitForURL(/^https:\/\/(wa\.me|t\.me)\//);
  const url = new URL(chat.url());
  await chat.close();
  return url;
}

test('opens WhatsApp at once and records one pending inquiry', async ({
  page,
}) => {
  const en = await read('en');
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const posts: Record<string, unknown>[] = [];
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route('**/v1/requests', async (route) => {
    posts.push(route.request().postDataJSON());
    // The save is still pending while the chat opens.
    await held;
    await route.fulfill({ status: 201, json: saved('STL-E2EDIRECT') });
  });
  const sheet = await fill(page, 'en', en);
  const url = await chatFrom(page, () =>
    sheet.getByRole('button', { name: en.sendRequest, exact: true }).click(),
  );
  expect(url.hostname).toBe('wa.me');
  const text = url.searchParams.get('text') ?? '';
  for (const part of [
    'Quad Bike Safari',
    'Test visitor',
    '+390212345678',
    'Nabq Bay',
    en.bestMessage!,
  ])
    expect(text).toContain(part);
  await expect(sheet.locator('.confirmation h2')).toHaveText(en.messageReady!);
  await expect(sheet.locator('.confirmation h2')).toBeFocused();
  await expect(sheet.locator('.message-preview')).toContainText('Test visitor');
  expect(posts).toHaveLength(1);
  expect(posts[0]).toMatchObject({
    mode: 'single',
    format: 'group',
    locale: 'en',
    name: 'Test visitor',
    phone: '+390212345678',
    pickup_area: 'Nabq Bay',
  });
  expect(posts[0]!.submission_id).toMatch(/^[a-f0-9]{64}$/);
  release();
  // The saved reference replaces the message preview once it is known.
  await expect(sheet.locator('.request-summary')).toContainText(
    'STL-E2EDIRECT',
  );
  // Opening the chat again never saves a second request.
  const again = await chatFrom(page, () =>
    sheet.getByRole('link', { name: en.openWhatsapp, exact: true }).click(),
  );
  expect(again.searchParams.get('text')).toBe(text);
  expect(posts).toHaveLength(1);
  await expect(sheet.getByRole('alert')).toHaveCount(0);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  expect(errors).toEqual([]);
});

test('copying the details and then opening WhatsApp records the request once', async ({
  page,
}) => {
  const en = await read('en');
  let posts = 0;
  await page.route('**/v1/requests', async (route) => {
    posts++;
    await route.fulfill({ status: 201, json: saved('STL-E2ECOPY') });
  });
  const sheet = await fill(page, 'en', en);
  await sheet
    .getByRole('button', { name: en.copyDetails, exact: true })
    .click();
  await expect(
    sheet.getByRole('textbox', { name: en.copyDetails }),
  ).toHaveValue(/Test visitor/);
  await expect.poll(() => posts).toBe(1);
  await chatFrom(page, () =>
    sheet.getByRole('button', { name: en.sendRequest, exact: true }).click(),
  );
  await expect(sheet.locator('.request-summary')).toContainText('STL-E2ECOPY');
  expect(posts).toBe(1);
});

test('a failed or refused save never stops the chat', async ({ page }) => {
  const en = await read('en');
  for (const failure of ['network', 'server', 'rate-limit'] as const) {
    let posts = 0;
    await page.route('**/v1/requests', async (route) => {
      posts++;
      if (failure === 'network') await route.abort();
      else
        await route.fulfill({
          status: failure === 'server' ? 500 : 429,
          json: { error: { code: 'TEST_FAILURE' } },
        });
    });
    const sheet = await fill(page, 'en', en);
    const url = await chatFrom(page, () =>
      sheet.getByRole('button', { name: en.sendRequest, exact: true }).click(),
    );
    expect(url.searchParams.get('text')).toContain('Test visitor');
    await expect(sheet.locator('.confirmation h2')).toHaveText(
      en.messageReady!,
    );
    await expect.poll(() => posts).toBe(1);
    // The guest is never told to retry: the message already reaches the team.
    await expect(sheet.getByRole('alert')).toHaveCount(0);
    await expect(sheet.locator('.message-preview')).toBeVisible();
    await expect(
      sheet.getByRole('link', { name: en.openWhatsapp, exact: true }),
    ).toHaveAttribute('href', /^https:\/\/wa\.me\//);
    await page.unroute('**/v1/requests');
  }
});

test('records with the current quote when prices changed since the estimate', async ({
  page,
}) => {
  const en = await read('en');
  let quote: Quote | undefined;
  await page.route('**/v1/requests/quote', async (route) => {
    const response = await route.fetch();
    quote = (await response.json()) as Quote;
    await route.fulfill({ response, json: quote });
  });
  const revised = 'b'.repeat(64);
  const posts: { quote_id?: string; submission_id?: string }[] = [];
  await page.route('**/v1/requests', async (route) => {
    const body = route.request().postDataJSON();
    posts.push(body);
    if (posts.length === 1)
      await route.fulfill({
        status: 409,
        json: {
          error: { code: 'QUOTE_CHANGED' },
          quote: { ...quote, quote_id: revised },
        },
      });
    else await route.fulfill({ status: 201, json: saved('STL-E2EREVISED') });
  });
  const sheet = await fill(page, 'en', en);
  await chatFrom(page, () =>
    sheet.getByRole('button', { name: en.sendRequest, exact: true }).click(),
  );
  await expect(sheet.locator('.request-summary')).toContainText(
    'STL-E2EREVISED',
  );
  expect(posts).toHaveLength(2);
  expect(posts[0]!.quote_id).toBe(quote!.quote_id);
  expect(posts[1]!.quote_id).toBe(revised);
  expect(posts[1]!.submission_id).not.toBe(posts[0]!.submission_id);
});

test('Telegram is offered in English and Russian only and records the request', async ({
  page,
}) => {
  for (const locale of ['en', 'it', 'es', 'fr', 'de', 'ru', 'tr']) {
    const messages = await read(locale);
    await page.goto(`/${locale}/t/${quad}`);
    await page
      .getByRole('button', { name: messages.request, exact: true })
      .click();
    const sheet = page.getByRole('dialog').last();
    await expect(
      sheet.getByRole('button', { name: messages.sendRequest, exact: true }),
    ).toBeVisible();
    await expect(
      sheet.getByRole('button', { name: messages.sendTelegram, exact: true }),
    ).toHaveCount(locale === 'en' || locale === 'ru' ? 1 : 0);
  }
  const ru = await read('ru');
  const posts: { locale?: string }[] = [];
  await page.route('**/v1/requests', async (route) => {
    posts.push(route.request().postDataJSON());
    await route.fulfill({ status: 201, json: saved('STL-E2ETELEGRAM') });
  });
  const sheet = await fill(page, 'ru', ru);
  const url = await chatFrom(page, () =>
    sheet.getByRole('button', { name: ru.sendTelegram, exact: true }).click(),
  );
  expect(url.hostname).toBe('t.me');
  expect(url.searchParams.get('text')).toContain('Test visitor');
  await expect(
    sheet.getByRole('link', { name: ru.openTelegram, exact: true }),
  ).toHaveAttribute('href', /^https:\/\/t\.me\//);
  await expect(sheet.locator('.request-summary')).toContainText(
    'STL-E2ETELEGRAM',
  );
  expect(posts).toHaveLength(1);
  expect(posts[0]).toMatchObject({ locale: 'ru' });
});
