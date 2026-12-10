import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { randomUUID, randomBytes } from 'node:crypto';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { mkdir } from 'node:fs/promises';
import { passwordHash, seal } from '../../apps/api/src/auth';
import { localDatabase } from '../real-api/setup';
import { locales } from '../../packages/shared/src/index';
import en from '../../apps/admin/messages/en.json' with { type: 'json' };
import it from '../../apps/admin/messages/it.json' with { type: 'json' };
import es from '../../apps/admin/messages/es.json' with { type: 'json' };
import fr from '../../apps/admin/messages/fr.json' with { type: 'json' };
import de from '../../apps/admin/messages/de.json' with { type: 'json' };
import ru from '../../apps/admin/messages/ru.json' with { type: 'json' };
import tr from '../../apps/admin/messages/tr.json' with { type: 'json' };
import ar from '../../apps/admin/messages/ar.json' with { type: 'json' };
import { screenPath } from '../screens';
const messages = { en, it, es, fr, de, ru, tr };
const greeting = new RegExp(
  [en.goodMorning, en.goodAfternoon, en.goodEvening].join('|'),
);
const otp = createRequire(resolve('apps/api/package.json'))(
  'otplib',
) as typeof import('../../apps/api/node_modules/otplib');
test('seven-language login and authenticated navigation, accessibility and private offline shell', async ({
  page,
  context,
}, info) => {
  test.setTimeout(300000);
  const { pool, env } = await localDatabase(
    process.env.STELLA_INTEGRATION_VERIFY === '1'
      ? 'verification'
      : 'development',
  );
  const id = randomUUID(),
    tripId = randomUUID(),
    tripTitle = 'Price edit browser fixture ' + tripId.slice(0, 8),
    email = id + '@example.test',
    password = 'QA-' + randomBytes(24).toString('base64url'),
    secret = otp.generateSecret();
  const errors: string[] = [];
  let checkingOffline = false;
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (
      message.type() === 'error' &&
      !message.text().includes('401') &&
      !(checkingOffline && message.text().includes('ERR_INTERNET_DISCONNECTED'))
    )
      errors.push(message.text());
  });
  try {
    await pool.query(
      'insert into admin_users(id,email,name,role,password_hash,totp_enabled,totp_secret_enc) values($1,$2,$3,$4,$5,true,$6)',
      [
        id,
        email,
        'Admin browser QA',
        'owner',
        await passwordHash(password),
        seal(secret, env.TOTP_ENC_KEY!, id),
      ],
    );
    await page.goto('/');
    const handoffDirectory = screenPath('current', 'admin', info.project.name);
    if (process.env.STELLA_INTEGRATION_VERIFY === '1')
      await mkdir(handoffDirectory, { recursive: true });
    for (const locale of locales) {
      await page
        .getByLabel(messages.en.language, { exact: true })
        .or(page.locator('.language-select select'))
        .first()
        .selectOption(locale);
      await expect(page.locator('html')).toHaveAttribute('lang', locale);
      await expect(
        page.getByRole('heading', {
          name: messages[locale].login,
          exact: true,
        }),
      ).toBeVisible();
      expect(
        (
          await new AxeBuilder({ page })
            .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
            .analyze()
        ).violations,
      ).toEqual([]);
      if (process.env.STELLA_INTEGRATION_VERIFY === '1')
        await page.screenshot({
          path: `${handoffDirectory}/login-${locale}.jpg`,
          type: 'jpeg',
          quality: 80,
          scale: 'css',
          animations: 'disabled',
        });
    }
    await page.locator('.language-select select').selectOption('en');
    await page.getByLabel(en.email, { exact: true }).fill(email);
    await page.getByLabel(en.password, { exact: true }).fill(password);
    await page.getByRole('button', { name: en.login, exact: true }).click();
    await page.getByLabel(en.code).fill(otp.generateSync({ secret }));
    await page.getByRole('button', { name: en.verify, exact: true }).click();
    await expect(page.locator('main h1')).toHaveText(greeting);
    for (const [old, target] of [
      ['/prices', '/trips'],
      ['/hero', '/website?tab=slides'],
      ['/homepage', '/website?tab=sections'],
      ['/pages', '/website?tab=pages'],
    ] as const) {
      await page.goto(old);
      await expect(page).toHaveURL(new URL(target, page.url()).href);
    }
    const fixture = await pool.query(
      "insert into trips(id, slug, collection_id, title, format) select $1, $2, collection_id, jsonb_build_object('en', $3::text), 'group' from trips where kind='trip' and archived_at is null limit 1",
      [tripId, 'qa-inline-price-' + tripId, tripTitle],
    );
    expect(fixture.rowCount).toBe(1);
    await pool.query(
      "insert into trip_prices(trip_id, amount_eur, unit, is_primary) values($1, 55, 'person', true)",
      [tripId],
    );
    const savedAmount = async () =>
      Number(
        (
          await pool.query(
            'select amount_eur from trip_prices where trip_id=$1 and is_primary',
            [tripId],
          )
        ).rows[0].amount_eur,
      );
    await page.goto('/trips?q=' + encodeURIComponent(tripTitle));
    const priceButton = page.getByRole('button', {
      name: en.editPriceFor.replace('{name}', tripTitle),
    });
    await expect(priceButton).toHaveCount(1);
    await priceButton.click();
    const dialog = page.getByRole('dialog', {
      name: en.editPriceFor.replace('{name}', tripTitle),
    });
    const input = dialog.getByRole('spinbutton', {
      name: 'New price for Person (EUR)',
    });
    const childInput = dialog.getByRole('spinbutton', {
      name: 'New price for Child (EUR)',
    });
    const saveReviewedPrice = async () => {
      await dialog
        .getByRole('button', { name: 'Review price changes' })
        .click();
      expect(await savedAmount()).toBe(55);
      await expect(
        dialog.getByText('Difference', { exact: true }),
      ).toBeVisible();
      await dialog.getByRole('button', { name: en.savePrices }).click();
    };
    await expect(input).toHaveValue('55');
    await input.fill('-1');
    await input.press('Enter');
    await expect(page.getByText(en.pricesInvalidAmount)).toBeVisible();
    await input.press('Escape');
    // Closing with an unsaved edit asks first; discarding keeps the old price.
    await page
      .getByRole('alertdialog', { name: en.discardTitle })
      .getByRole('button', { name: en.discard, exact: true })
      .click();
    await expect(input).toHaveCount(0);
    expect(await savedAmount()).toBe(55);
    await priceButton.click();
    await input.fill('56');
    await saveReviewedPrice();
    await expect(page.getByText(en.priceUpdated).first()).toBeVisible();
    await expect.poll(savedAmount).toBe(56);

    const childPrice = page
      .locator('.catalog-row-price:visible')
      .filter({ hasText: en.childPrice });
    const saveChild = async (value: string) => {
      await priceButton.click();
      await childInput.fill(value);
      await dialog
        .getByRole('button', { name: 'Review price changes' })
        .click();
      await dialog.getByRole('button', { name: en.savePrices }).click();
    };
    await expect(childPrice).toContainText(en.sameAsAdult);
    await saveChild('0');
    await expect(childPrice).toContainText('€0');
    await saveChild('');
    await expect(childPrice).toContainText(en.sameAsAdult);
    expect(await savedAmount()).toBe(56);

    await page.getByRole('button', { name: en.bulkTogether }).click();
    const bulk = page.getByRole('dialog', { name: en.bulk, exact: true });
    await bulk.getByRole('searchbox').fill(tripTitle);
    await bulk.getByRole('checkbox', { name: tripTitle, exact: true }).check();
    await bulk
      .getByRole('checkbox', { name: en.unitName_person, exact: true })
      .check();
    await bulk.getByRole('spinbutton').fill('5');
    await bulk.getByRole('button', { name: en.previewChanges }).click();
    await expect(bulk.getByText('€59', { exact: true })).toBeVisible();
    expect(await savedAmount()).toBe(56);
    await bulk
      .getByRole('button', {
        name: en['updateNPrices.one'].replace('{n}', '1'),
      })
      .click();
    await page
      .getByRole('alertdialog')
      .getByRole('button', {
        name: en['updateNPrices.one'].replace('{n}', '1'),
      })
      .click();
    await expect.poll(savedAmount).toBe(59);

    await page.goto('/requests');
    const chips = page.getByRole('group', {
      name: en.requestStatus,
      exact: true,
    });
    await expect(chips.getByRole('button')).toHaveCount(7);
    expect(
      await chips.getByRole('button').evaluateAll((buttons) => {
        const group = buttons[0]?.parentElement?.getBoundingClientRect();
        return (
          !!group &&
          buttons.every((button) => {
            const { height, left, right } = button.getBoundingClientRect();
            return height >= 44 && left >= group.left && right <= group.right;
          })
        );
      }),
    ).toBe(true);
    await chips.getByRole('button', { name: en.req_completed }).click();
    await expect(page).toHaveURL(/status=completed/);

    await page.goto('/');
    await page.getByRole('button', { name: en.guideHelp }).click();
    const help = page.getByRole('dialog', { name: en.guideHelp });
    await help.getByRole('searchbox').fill(en.guideViewNewRequests);
    await help.getByRole('button', { name: en.guideViewNewRequests }).click();
    await expect(page).toHaveURL(/\/requests\?status=all/);
    await expect(page.locator('[data-guide="request-filter-new"]')).toHaveClass(
      /guide-target/,
    );
    await page.locator('[data-guide="request-filter-new"]').click();
    await expect(page).toHaveURL(/status=new/);
    const walkthrough = page.getByRole('region', {
      name: en.guideViewNewRequests,
    });
    await walkthrough
      .getByRole('button', { name: en.next, exact: true })
      .click();
    await expect(walkthrough.getByText(en.guideDone)).toBeVisible();
    await walkthrough.getByRole('button', { name: en.guideFinish }).click();
    await expect(page.locator('.guide-spotlight')).toHaveCount(0);
    await expect(walkthrough).toHaveCount(0);

    const native = {
      en: 'English',
      ar: 'العربية',
      it: 'Italiano',
      es: 'Español',
      fr: 'Français',
      de: 'Deutsch',
      ru: 'Русский',
      tr: 'Türkçe',
    } as const;
    const switchTo = async (locale: keyof typeof native) => {
      await page
        .locator('.avatar-btn:visible, .account-trigger:visible')
        .first()
        .click();
      await page
        .getByRole('menuitemradio', { name: native[locale], exact: true })
        .click();
      await expect(page.locator('html')).toHaveAttribute('lang', locale);
      await expect(page.locator('html')).toHaveAttribute(
        'dir',
        locale === 'ar' ? 'rtl' : 'ltr',
      );
    };
    for (const locale of locales) {
      await switchTo(locale);
      const copy = messages[locale];
      for (const [path, heading] of [
        [
          '/',
          new RegExp(
            [copy.goodMorning, copy.goodAfternoon, copy.goodEvening].join('|'),
          ),
        ],
        ['/trips', copy.navTripsPrices],
        ['/website', copy.websiteSlides],
        ['/website?tab=contact', copy.websiteContact],
        ['/requests', copy.requests],
      ] as const) {
        await page.goto(path, { waitUntil: 'domcontentloaded' });
        await expect(page.locator('main h1').first()).toHaveText(heading);
        expect(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
        ).toBe(true);
      }
      await page.goto('/more');
      await expect(page.locator('main h1')).toHaveText(messages[locale].more);
      expect(
        (
          await new AxeBuilder({ page })
            .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
            .analyze()
        ).violations,
      ).toEqual([]);
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
    }
    await switchTo('ar');
    await page.goto('/requests');
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    await expect(page.locator('main h1').first()).toHaveText(ar.requests);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await page.goto('/trips/' + tripId + '#section-basics');
    await expect(page.locator('[lang="en"][dir="ltr"]').first()).toBeVisible();
    // Phone editors hide the app bar (and its account menu); switch from Home.
    await page.goto('/');
    await switchTo('en');
    for (const [path, heading] of [
      ['', 'overview'],
      ['requests', 'requests'],
      ['trips', 'navTripsPrices'],
      ['packages', 'packages'],
      ['collections', 'navTripCategories'],
      ['trips?tab=prices', 'prices'],
      ['homepage', 'homepage'],
      ['hero', 'websiteSlides'],
      ['media', 'media'],
      ['pages', 'websitePages'],
      ['pages/faq', 'faq'],
      ['translations', 'translations'],
      ['settings/languages', 'noAccessTitle'],
      ['settings', 'settings'],
      ['team', 'team'],
      ['activity', 'noAccessTitle'],
      ['account', 'account'],
    ] as const) {
      await page.goto('/' + path);
      if (heading === 'noAccessTitle') {
        await expect(
          page.locator('main').getByText(en.noAccessTitle, { exact: true }),
        ).toBeVisible();
      } else {
        await expect(page.locator('main h1').first()).toHaveText(
          heading === 'overview' ? greeting : en[heading],
        );
      }
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
      await expect(page.locator('.skeleton')).toHaveCount(0, {
        timeout: 20000,
      });
      expect(
        (
          await new AxeBuilder({ page })
            .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
            .analyze()
        ).violations,
      ).toEqual([]);
      if (process.env.STELLA_INTEGRATION_VERIFY === '1')
        await page.screenshot({
          path: `${handoffDirectory}/${path.replace(/\//g, '-') || 'overview'}.jpg`,
          type: 'jpeg',
          quality: 80,
          scale: 'css',
          animations: 'disabled',
        });
    }
    await page.goto('/more');
    await page.screenshot({
      path: `.local/admin/screens/more-${info.project.name}.png`,
      fullPage: false,
    });
    if (process.env.STELLA_INTEGRATION_VERIFY === '1')
      await page.screenshot({
        path: `${handoffDirectory}/more.jpg`,
        type: 'jpeg',
        quality: 80,
        scale: 'css',
        animations: 'disabled',
      });
    await expect
      .poll(() =>
        page.evaluate(async () =>
          Boolean((await navigator.serviceWorker.getRegistration())?.active),
        ),
      )
      .toBe(true);
    checkingOffline = true;
    await context.setOffline(true);
    await page.goto('/requests');
    await expect(page.locator('#notice')).toHaveText(en.offline);
    if (process.env.STELLA_INTEGRATION_VERIFY === '1')
      await page.screenshot({
        path: `${handoffDirectory}/offline.jpg`,
        type: 'jpeg',
        quality: 80,
        scale: 'css',
        animations: 'disabled',
      });
    const cached = await page.evaluate(async () => {
      const cache = await caches.open('stella-admin-shell-v2');
      return (await cache.keys()).map(
        (request) => new URL(request.url).pathname,
      );
    });
    expect(
      cached.some((path) => path.includes('/v1/') || path === '/requests'),
    ).toBe(false);
    await context.setOffline(false);
    await page.goto('/more');
    await expect(page.locator('main h1')).toHaveText(en.more);
    checkingOffline = false;
    expect(errors).toEqual([]);
  } finally {
    await context.setOffline(false).catch(() => {});
    await pool.query('delete from audit_log where user_id=$1', [id]);
    await pool.query('delete from revisions where created_by=$1', [id]);
    await pool.query("delete from outbox where data->>'userId'=$1", [id]);
    await pool.query('delete from trips where id=$1', [tripId]);
    await pool.query('delete from admin_users where id=$1', [id]);
    await pool.end();
  }
});

test('production admin HTML uses fresh trusted nonces and closed private boundaries', async ({
  request,
}) => {
  const nonces = new Set<string>();
  for (const path of ['/', '/setup', '/unexpected.page']) {
    const response = await request.get(path, {
      headers: {
        'x-nonce': 'forged',
        'content-security-policy': "script-src 'unsafe-inline'",
      },
    });
    const csp = response.headers()['content-security-policy'] ?? '',
      nonce = csp.match(/'nonce-([^']+)'/)?.[1];
    expect(Buffer.from(nonce ?? '', 'base64')).toHaveLength(16);
    expect(csp).not.toContain('forged');
    expect(
      csp.split(';').find((rule) => rule.trim().startsWith('script-src')),
    ).not.toMatch(/unsafe-inline|unsafe-eval/);
    expect(response.headers()['cache-control']).toContain('no-store');
    expect(response.headers()['x-robots-tag']).toContain('noindex');
    for (const script of (await response.text()).matchAll(/<script\b([^>]*)>/g))
      expect(script[1]).toContain('nonce="' + nonce + '"');
    nonces.add(nonce!);
  }
  expect(nonces.size).toBe(3);
});
