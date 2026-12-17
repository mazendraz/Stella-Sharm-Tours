import { test, expect, type Page } from '@playwright/test';
import { mkdir, readFile } from 'node:fs/promises';
import { randomBytes, randomUUID } from 'node:crypto';
import { passwordHash } from '../../apps/api/src/auth';
import { locales, type Locale } from '../../packages/shared/src/index';
import { bundledCoreText } from '../../packages/shared/src/i18n/core-content';
import { localDatabase } from '../real-api/setup';
import { screenPath } from '../screens';

const apiOrigin = 'http://localhost:4984',
  adminOrigin = 'http://localhost:4986';
type Messages = Record<string, string>;
const read = async (locale: string): Promise<Messages> =>
  JSON.parse(await readFile(`apps/web/messages/${locale}.json`, 'utf8'));
/** Waits until the website's request sheet shows `button` (mode switched). */
async function sheetShows(page: Page, messages: Messages, button: string) {
  await expect
    .poll(
      async () => {
        await page.goto('/en/t/tiran-island-boat');
        await page
          .getByRole('button', { name: messages.request, exact: true })
          .click();
        const sheet = page.getByRole('dialog').last();
        // count() does not wait: let the sheet finish opening first.
        await expect(sheet.locator('.range-day:enabled').first()).toBeVisible();
        return sheet.getByRole('button', { name: button, exact: true }).count();
      },
      { timeout: 60000 },
    )
    .toBe(1);
}
const shot = (page: Page, path: string) =>
  page.screenshot({
    path,
    type: 'jpeg',
    quality: 80,
    scale: 'css',
    animations: 'disabled',
  });

/** Opens the Private Tiran Island request sheet and fills a guest. */
async function privateSheet(
  page: Page,
  locale: Locale,
  messages: Messages,
  name: string,
  phone: string,
) {
  await page.goto('/' + locale);
  await expect(page.locator('[data-enhanced=true]')).toBeVisible();
  await page
    .locator(`[data-collection-link][href="/${locale}/c/sea"]`)
    .first()
    .click();
  await expect(page.locator('[data-collection-ready=true]')).toBeVisible();
  await page
    .getByRole('button', { name: messages.private, exact: true })
    .click();
  await page
    .getByRole('heading', {
      name: bundledCoreText('Tiran Island by Boat', locale)!,
      exact: true,
    })
    .getByRole('link')
    .click();
  await page
    .getByRole('button', { name: messages.request, exact: true })
    .click();
  const sheet = page.getByRole('dialog').last();
  await expect(
    sheet.getByRole('button', { name: messages.private, exact: true }),
  ).toHaveAttribute('aria-pressed', 'true');
  await sheet.locator('.range-day:enabled').first().click();
  await sheet.getByRole('button', { name: 'Nabq Bay', exact: true }).click();
  await sheet.getByLabel(messages.name!, { exact: true }).fill(name);
  await sheet.locator('#booking-country').click();
  await sheet.locator('[data-country-option=EG]').click();
  await sheet.getByLabel(messages.phone!, { exact: true }).fill(phone);
  return sheet;
}
const sentRequest = (page: Page) =>
  page.waitForResponse(
    (response) =>
      response.url() === apiOrigin + '/v1/requests' &&
      response.request().method() === 'POST',
  );
async function staffMailFor(
  request: import('@playwright/test').APIRequestContext,
  ref: string,
) {
  await expect
    .poll(
      async () => {
        const mail = await (
          await request.get('http://localhost:4987/api/v1/messages')
        ).json();
        return mail.messages.some((message: { Subject: string }) =>
          message.Subject.includes(ref),
        );
      },
      { timeout: 20000 },
    )
    .toBe(true);
}

test('seven-language Private discovery persists an on-request quote and local staff email', async ({
  page,
  request,
}, info) => {
  test.setTimeout(300000);
  const { pool } = await localDatabase('verification');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  // The chat apps answer locally; the test never leaves the isolated stack.
  await page
    .context()
    .route(/^https:\/\/(wa\.me|t\.me)\//, (route) =>
      route.fulfill({ contentType: 'text/html', body: '<title>chat</title>' }),
    );
  const directory = screenPath('current', info.project.name);
  await mkdir(directory, { recursive: true });
  const project =
    ['mobile', 'tablet', 'desktop'].indexOf(info.project.name) + 1;
  const id = randomUUID(),
    password = randomBytes(24).toString('base64url'),
    email = id + '@example.test',
    cookies = new Map<string, string>();
  const call = async (path: string, method = 'GET', body?: unknown) => {
    const response = await fetch(apiOrigin + '/v1/admin' + path, {
      method,
      headers: {
        Origin: adminOrigin,
        Cookie: [...cookies]
          .map(([key, value]) => key + '=' + value)
          .join('; '),
        'X-CSRF-Token': cookies.get('__Host-stella_csrf') ?? '',
        'Content-Type': 'application/json',
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    for (const cookie of response.headers.getSetCookie()) {
      const [pair] = cookie.split(';'),
        [key, ...value] = pair!.split('=');
      cookies.set(key!, value.join('='));
    }
    return response;
  };
  try {
    // Direct messaging, the default: no setting is stored for it.
    expect(
      (await (await fetch(apiOrigin + '/v1/public/site')).json()).booking_mode,
    ).toBe('direct');
    for (const [index, locale] of locales.entries()) {
      const messages = await read(locale);
      // Separate synthetic cases share one QA gateway IP. Restore only that
      // namespace in the explicitly guarded disposable DB; quotas stay enabled.
      await pool.query(
        "delete from rate_buckets where key like 'request-ip:%'",
      );
      const name = `Synthetic integration QA Private ${info.project.name} ${locale}`;
      const sheet = await privateSheet(
        page,
        locale,
        messages,
        name,
        '105558' + String(project * 10 + index).padStart(4, '0'),
      );
      const sent = sentRequest(page),
        popup = page.waitForEvent('popup');
      await sheet
        .getByRole('button', { name: messages.sendRequest, exact: true })
        .click();
      // The WhatsApp chat opens with the complete booking message.
      const chat = await popup;
      await chat.waitForURL(/^https:\/\/wa\.me\//);
      const text = new URL(chat.url()).searchParams.get('text') ?? '';
      expect(text).toContain(name);
      expect(text).toContain('Nabq Bay');
      expect(text).toContain(messages.bestMessage!);
      await chat.close();
      const response = await sent;
      expect(response.status()).toBe(201);
      expect(response.request().postDataJSON()).toMatchObject({
        locale,
        format: 'private',
        mode: 'single',
      });
      const value = await response.json();
      expect(value.estimate_eur).toBeNull();
      await expect(sheet.locator('.confirmation h2')).toHaveText(
        messages.messageReady!,
      );
      await expect(sheet.locator('.request-summary')).toContainText(value.ref);
      // Recorded once, as a pending inquiry for staff.
      const { rows } = await pool.query(
        'select locale,format,estimate_eur,status from booking_requests where ref=$1',
        [value.ref],
      );
      expect(rows).toEqual([
        { locale, format: 'private', estimate_eur: null, status: 'new' },
      ]);
      await staffMailFor(request, value.ref);
      // Public confirmation only, with synthetic data; never capture a real inbox.
      await shot(page, `${directory}/private-confirmation-${locale}.jpg`);
      await sheet
        .locator('.confirmation')
        .getByRole('button', { name: messages.close, exact: true })
        .click();
      // Only the request sheet closes; the trip panel behind it stays open.
      await expect(page.locator('.confirmation')).toHaveCount(0);
    }

    // The owner switches to dashboard booking in the admin: no deploy.
    await pool.query(
      'insert into admin_users(id,email,name,role,password_hash) values($1,$2,$3,$4,$5)',
      [id, email, 'Booking mode QA', 'owner', await passwordHash(password)],
    );
    expect(
      (await call('/auth/login', 'POST', { email, password })).status,
    ).toBe(200);
    // Owner settings need a fresh password check.
    expect((await call('/auth/reauth', 'POST', { password })).status).toBe(200);
    expect(
      (await call('/settings', 'PUT', { booking_mode: 'dashboard' })).status,
    ).toBe(200);
    const en = await read('en');
    await pool.query("delete from rate_buckets where key like 'request-ip:%'");
    await sheetShows(page, en, en.submitRequest!);
    const name = `Synthetic integration QA Dashboard ${info.project.name}`;
    const sheet = await privateSheet(
      page,
      'en',
      en,
      name,
      '105557' + String(project * 10).padStart(4, '0'),
    );
    const sent = sentRequest(page);
    await sheet
      .getByRole('button', { name: en.submitRequest, exact: true })
      .click();
    const response = await sent;
    expect(response.status()).toBe(201);
    const value = await response.json();
    await expect(sheet.locator('.confirmation h2')).toHaveText(en.sent!);
    await expect(sheet.locator('a[href^="https://wa.me/"]')).toBeVisible();
    const { rows } = await pool.query(
      'select format,status from booking_requests where ref=$1',
      [value.ref],
    );
    expect(rows).toEqual([{ format: 'private', status: 'new' }]);
    await staffMailFor(request, value.ref);
    await sheet
      .locator('.confirmation')
      .getByRole('button', { name: en.close, exact: true })
      .click();
    await expect(page).toHaveURL(new RegExp(`/en/request/done/${value.ref}$`));
    await expect(page.locator('main h1')).toBeVisible();
    await shot(page, `${directory}/confirmation-page-en.jpg`);
  } finally {
    // Back to direct messaging through the admin, so the website's caches are
    // refreshed before later suites run; then drop the stored value (the
    // default) and the test account.
    if (cookies.size) {
      await call('/auth/reauth', 'POST', { password });
      await call('/settings', 'PUT', { booking_mode: 'direct' });
      const en = await read('en');
      await sheetShows(page, en, en.sendRequest!);
    }
    await pool.query("delete from settings where key='booking_mode'");
    await pool.query('delete from admin_users where id=$1', [id]);
    await pool.end();
  }
});
