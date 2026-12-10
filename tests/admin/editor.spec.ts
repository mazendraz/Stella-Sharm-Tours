import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { randomUUID, randomBytes } from 'node:crypto';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { passwordHash, seal } from '../../apps/api/src/auth';
import { localDatabase } from '../real-api/setup';
import en from '../../apps/admin/messages/en.json' with { type: 'json' };
import it from '../../apps/admin/messages/it.json' with { type: 'json' };
import es from '../../apps/admin/messages/es.json' with { type: 'json' };
import fr from '../../apps/admin/messages/fr.json' with { type: 'json' };
import de from '../../apps/admin/messages/de.json' with { type: 'json' };
import ru from '../../apps/admin/messages/ru.json' with { type: 'json' };
import tr from '../../apps/admin/messages/tr.json' with { type: 'json' };
import { coreLocaleOptions } from '../../packages/shared/src/index';
const otp = createRequire(resolve('apps/api/package.json'))(
  'otplib',
) as typeof import('../../apps/api/node_modules/otplib');

// Check the task editor, guarded navigation, translations and quick prices with
// a copy so the test can exercise real writes without changing a published trip.
// Works on a throwaway duplicate of a real trip and deletes it afterwards.
test('trip editor: duplicate, guard, seven-language save, Undo and no-op save', async ({
  page,
}, info) => {
  test.skip(info.project.name !== 'desktop', 'one viewport is enough');
  test.setTimeout(60_000);
  const { pool, env } = await localDatabase(
    process.env.STELLA_INTEGRATION_VERIFY === '1'
      ? 'verification'
      : 'development',
  );
  const id = randomUUID(),
    email = id + '@example.test',
    password = 'QA-' + randomBytes(24).toString('base64url'),
    secret = otp.generateSecret();
  let copyId = '';
  try {
    await pool.query(
      'insert into admin_users(id,email,name,role,password_hash,totp_enabled,totp_secret_enc) values($1,$2,$3,$4,$5,true,$6)',
      [
        id,
        email,
        'Editor QA',
        'owner',
        await passwordHash(password),
        seal(secret, env.TOTP_ENC_KEY!, id),
      ],
    );
    const source = (
      await pool.query(
        "select id, slug from trips where slug='quad-bike-safari' and archived_at is null",
      )
    ).rows[0];
    await page.goto('/');
    await page.getByLabel(en.email, { exact: true }).fill(email);
    await page.getByLabel(en.password, { exact: true }).fill(password);
    await page.getByRole('button', { name: en.login, exact: true }).click();
    await page.getByLabel(en.code).fill(otp.generateSync({ secret }));
    await page.getByRole('button', { name: en.verify, exact: true }).click();
    await expect(page.locator('.overview-page h1')).toBeVisible();
    await page.goto('/trips/' + source.id);
    await page
      .locator('.editor-actions')
      .getByRole('button', { name: en.moreActions })
      .click();
    const duplication = page.waitForResponse(
      (response) =>
        response.request().method() === 'POST' &&
        response.url().endsWith('/' + source.id + '/duplicate'),
    );
    await page.getByRole('menuitem', { name: en.duplicate }).click();
    const duplicateResponse = await duplication;
    expect(duplicateResponse.ok(), await duplicateResponse.text()).toBe(true);
    await page.waitForURL(
      (u) =>
        u.pathname.startsWith('/trips/') && !u.pathname.endsWith(source.id),
    );
    copyId = page.url().split('/trips/')[1]!.split(/[?#]/)[0]!;
    await expect(page.getByText(en.duplicatedEditing)).toBeVisible();
    const copy = (
      await pool.query('select slug, status from trips where id=$1', [copyId])
    ).rows[0];
    expect(copy).toEqual({ slug: source.slug + '-copy', status: 'draft' });
    // Measure contrast after the toast's fade-in, not on a half-transparent frame.
    await page.evaluate(() =>
      Promise.all(
        document
          .getAnimations()
          .filter(
            (animation) =>
              animation.effect instanceof KeyframeEffect &&
              animation.effect.target instanceof Element &&
              !!animation.effect.target.closest('[data-sonner-toast]'),
          )
          .map((animation) => animation.finished.catch(() => undefined)),
      ),
    );
    expect(
      (
        await new AxeBuilder({ page })
          .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
          .analyze()
      ).violations,
    ).toEqual([]);
    await page.locator('[data-guide="trip-task-translations"]').click();
    await page.getByLabel(en.summary, { exact: true }).fill('QA summary');
    await expect(page.locator('.save-bar')).toContainText(en.basics);
    await page
      .locator('.sidebar:visible, .bottom-nav:visible')
      .locator('a[href="/trips"]')
      .click();
    await expect(page.getByRole('alertdialog')).toContainText(en.discardTitle);
    await page
      .getByRole('alertdialog')
      .getByRole('button', { name: en.cancel })
      .click();
    await expect(page).toHaveURL(new RegExp(copyId));
    await page
      .locator('.save-bar')
      .getByRole('button', { name: en.editSaveChanges, exact: true })
      .click();
    // A draft may be saved before every language is written (resume later);
    // publishing still requires all seven (API requireCoreCopy).
    await expect
      .poll(
        async () =>
          (await pool.query('select summary from trips where id=$1', [copyId]))
            .rows[0].summary?.en,
      )
      .toBe('QA summary');
    for (const lang of ['IT', 'ES', 'FR', 'DE', 'RU', 'TR']) {
      await page.locator('.language-bar .lang-chip', { hasText: lang }).click();
      await page.getByLabel(en.summary, { exact: true }).fill('QA ' + lang);
    }
    await page.setViewportSize({ width: 390, height: 844 });
    const path = '**/v1/admin/trips/' + copyId + '/basics';
    const sent = Promise.withResolvers<void>();
    const release = Promise.withResolvers<void>();
    await page.route(
      path,
      async (route) => {
        sent.resolve();
        await release.promise;
        await route.continue();
      },
      { times: 1 },
    );
    const saveBar = page.locator('.save-bar');
    const save = saveBar.getByRole('button', {
      name: en.editSaveChanges,
      exact: true,
    });
    const summary = page.getByLabel(en.summary, { exact: true });
    await save.click();
    await sent.promise;
    try {
      await summary.fill('QA TR after the first save');
    } finally {
      release.resolve();
    }
    await expect(summary).toHaveValue('QA TR after the first save');
    await expect(save).toBeEnabled();
    const saved = (
      await pool.query('select summary from trips where id=$1', [copyId])
    ).rows[0].summary;
    expect(saved.en).toBe('QA summary');
    expect(saved.ru).toBe('QA RU');
    expect(saved.tr).toBe('QA TR');
    await page.setViewportSize({ width: 768, height: 1024 });
    await page.route(
      path,
      (route) =>
        route.fulfill({
          status: 503,
          json: {
            error: {
              code: 'CATALOG_UNAVAILABLE',
              message: 'Synthetic QA failure',
            },
          },
        }),
      { times: 1 },
    );
    await save.click();
    await expect(
      page.locator('#section-translations .section-error'),
    ).toBeVisible();
    await expect(summary).toHaveValue('QA TR after the first save');
    await expect(save).toBeEnabled();
    await page.setViewportSize({ width: 1440, height: 900 });
    await save.click();
    await expect(saveBar).toHaveCount(0);
    const final = (
      await pool.query('select summary from trips where id=$1', [copyId])
    ).rows[0].summary;
    expect(final.tr).toBe('QA TR after the first save');
    await page
      .getByRole('button', { name: en.undo, exact: true })
      .last()
      .click();
    await expect(page.getByText(en.undone)).toBeVisible();
    await expect
      .poll(
        async () =>
          (await pool.query('select summary from trips where id=$1', [copyId]))
            .rows[0].summary?.tr,
      )
      .toBe('QA TR');
    const audit = async () =>
      (
        await pool.query(
          'select count(*)::int n from audit_log where entity_id=$1',
          [copyId],
        )
      ).rows[0].n;
    const before = await audit();
    await page.keyboard.press('Control+s');
    await page.waitForTimeout(800);
    expect(await audit()).toBe(before);

    const price = async () =>
      Number(
        (
          await pool.query(
            'select amount_eur from trip_prices where trip_id=$1 and is_primary',
            [copyId],
          )
        ).rows[0].amount_eur,
      );
    const original = await price();
    await pool.query(
      "update trips set format='both', private_on_request=true, private_surcharge_pct=null where id=$1",
      [copyId],
    );
    await page.goto('/trips?tab=prices');
    const row = page
      .locator('.data-table tr')
      .filter({ hasText: 'Quad Bike Safari (copy)' });
    const editPrice = row.getByRole('button', { name: /Edit price/ });
    await editPrice.click();
    const priceDialog = page.getByRole('dialog');
    const amount = priceDialog.getByRole('spinbutton').first();
    await amount.fill('-1');
    await priceDialog
      .getByRole('button', { name: en.close, exact: true })
      .click();
    const discard = page.getByRole('alertdialog');
    await expect(discard).toContainText(en.discardTitle);
    await discard.getByRole('button', { name: en.cancel, exact: true }).click();
    await expect(amount).toHaveValue('-1');
    await amount.fill(String(original + 1));
    await amount.press('Tab');
    await expect(amount).toHaveValue(String(original + 1));
    expect(await price()).toBe(original);
    await priceDialog
      .getByRole('button', { name: en.cancel, exact: true })
      .click();
    await discard
      .getByRole('button', { name: en.discard, exact: true })
      .click();
    await expect(amount).toHaveCount(0);
    expect(await price()).toBe(original);
    await editPrice.click();
    await amount.fill(String(original + 1));
    const privatePrice = priceDialog.locator(
      '[data-guide="trip-quick-private-price"]',
    );
    await privatePrice.locator('summary').click();
    await privatePrice
      .getByRole('radio', { name: en.privateSupplementOpt })
      .click();
    const supplement = privatePrice.getByRole('spinbutton');
    await supplement.fill('15');
    await priceDialog
      .getByRole('button', { name: en.catalogReviewPrices })
      .click();
    await expect(privatePrice).toBeHidden();
    await priceDialog
      .getByRole('button', { name: en.savePrices, exact: true })
      .click();
    await expect(supplement).toHaveValue('15');
    expect(await price()).toBe(original + 1);
    await privatePrice
      .locator('[data-guide="trip-quick-private-save"]')
      .click();
    await expect
      .poll(
        async () =>
          (
            await pool.query(
              'select private_surcharge_pct from trips where id=$1',
              [copyId],
            )
          ).rows[0].private_surcharge_pct,
      )
      .toBe('15.00');
    await expect(
      privatePrice.locator('[data-guide="trip-quick-private-save"]'),
    ).toBeDisabled();
    await priceDialog
      .getByRole('button', { name: en.close, exact: true })
      .click();
    await expect(priceDialog).toHaveCount(0);
    await page.goto('/trips/' + copyId);
    await page.locator('[data-guide="trip-task-translations"]').click();
    const dictionaries = { en, it, es, fr, de, ru, tr };
    let current = en;
    for (const { code, name } of coreLocaleOptions) {
      await page
        .locator('.sidebar')
        .getByRole('button', { name: current.accountMenu })
        .click();
      await page.getByRole('menuitemradio', { name, exact: true }).click();
      current = dictionaries[code];
      await expect(page.locator('html')).toHaveAttribute('lang', code);
      await expect(
        page.getByRole('textbox', { name: current.summary, exact: true }),
      ).toBeVisible();
    }
  } finally {
    if (copyId) {
      for (const table of [
        'trip_prices',
        'trip_itinerary',
        'trip_items',
        'trip_media',
      ])
        await pool.query(`delete from ${table} where trip_id=$1`, [copyId]);
      await pool.query('delete from content_translations where entity_id=$1', [
        copyId,
      ]);
      await pool.query('delete from trips where id=$1', [copyId]);
    }
    await pool.query('delete from sessions where user_id=$1', [id]);
    await pool.query('delete from audit_log where user_id=$1', [id]);
    await pool.query('delete from revisions where created_by=$1', [id]);
    await pool.query('delete from admin_users where id=$1', [id]);
    await pool.end();
  }
});

test('new trip wizard validates pricing, resumes the draft and blocks incomplete publication', async ({
  page,
}, info) => {
  test.skip(
    info.project.name !== 'mobile',
    'verify the setup workflow at 390px',
  );
  const { pool } = await localDatabase(
    process.env.STELLA_INTEGRATION_VERIFY === '1'
      ? 'verification'
      : 'development',
  );
  const id = randomUUID();
  const email = id + '@example.test';
  const password = 'QA-' + randomBytes(24).toString('base64url');
  const name = 'QA setup ' + id;
  let tripId = '';
  const guide = (value: string) => page.locator(`[data-guide="${value}"]`);
  try {
    await pool.query(
      'insert into admin_users(id,email,name,role,password_hash) values($1,$2,$3,$4,$5)',
      [id, email, 'Setup QA', 'owner', await passwordHash(password)],
    );
    await page.goto('/');
    await page.getByLabel(en.email, { exact: true }).fill(email);
    await page.getByLabel(en.password, { exact: true }).fill(password);
    await page.getByRole('button', { name: en.login, exact: true }).click();
    await expect(page.locator('.overview-page h1')).toBeVisible();
    await page.goto('/trips');
    await guide('trip-create').click();
    await guide('wizard-next').click();
    await expect(
      page.getByRole('dialog').getByText(en.requiredField).first(),
    ).toBeVisible();
    await guide('wizard-title').fill(name);
    await guide('wizard-category').selectOption({ index: 1 });
    await guide('wizard-next').click();

    await expect(
      page.getByRole('heading', { name: en.prices, exact: true }),
    ).toBeVisible();
    tripId = new URL(page.url()).pathname.split('/').at(-1)!;
    await guide('wizard-next').click();
    await expect(guide('editor-prices').getByRole('alert')).toContainText(
      en.pricesNeedMain,
    );
    await page.getByRole('button', { name: en.addPriceRow }).click();
    await guide('editor-prices')
      .getByRole('switch', { name: en.onRequest, exact: true })
      .click();
    await guide('wizard-next').click();
    await expect(guide('editor-schedule')).toBeVisible();
    await page.reload();
    await expect(guide('editor-schedule')).toBeVisible();

    await page.goto('/trips/' + tripId);
    await guide('trip-setup-resume').click();
    await expect(guide('editor-schedule')).toBeVisible();
    await guide('wizard-next').click();
    await expect(guide('trip-cover')).toBeVisible();
    await guide('wizard-next').click();
    await expect(guide('editor-review')).toContainText(en.errCoverRequired);
    await expect(guide('wizard-publish')).toBeDisabled();
    await expect(
      pool.query('select status from trips where id=$1', [tripId]),
    ).resolves.toMatchObject({ rows: [{ status: 'draft' }] });
  } finally {
    const saved = await pool.query(
      "select id from trips where title->>'en'=$1",
      [name],
    );
    for (const { id: draftId } of saved.rows) {
      await pool.query('delete from trip_prices where trip_id=$1', [draftId]);
      await pool.query('delete from trips where id=$1', [draftId]);
    }
    await pool.query('delete from sessions where user_id=$1', [id]);
    await pool.query('delete from audit_log where user_id=$1', [id]);
    await pool.query('delete from revisions where created_by=$1', [id]);
    await pool.query('delete from admin_users where id=$1', [id]);
    await pool.end();
  }
});
