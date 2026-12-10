import { test, expect, type Page } from '@playwright/test';
import { randomUUID, randomBytes } from 'node:crypto';
import { passwordHash } from '../../apps/api/src/auth';
import { localDatabase } from '../real-api/setup';
import en from '../../apps/admin/messages/en.json' with { type: 'json' };
import ar from '../../apps/admin/messages/ar.json' with { type: 'json' };

// Interactive guides: they observe the staff member's real actions and never
// write on their own. Completion waits for a successful save; exit and
// missing targets always leave the dashboard usable.
test('guides wait for real saves, can be exited, recover from missing targets and work in Arabic RTL', async ({
  page,
}) => {
  test.setTimeout(240000);
  const { pool } = await localDatabase(
    process.env.STELLA_INTEGRATION_VERIFY === '1'
      ? 'verification'
      : 'development',
  );
  const id = randomUUID(),
    tripId = randomUUID(),
    tripTitle = 'Guide price fixture ' + tripId.slice(0, 8),
    email = id + '@example.test',
    password = 'QA-' + randomBytes(24).toString('base64url');
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const price = async () =>
    Number(
      (
        await pool.query(
          'select amount_eur from trip_prices where trip_id=$1 and is_primary',
          [tripId],
        )
      ).rows[0]?.amount_eur,
    );
  const help = async (pageRef: Page, title: string) => {
    await pageRef.locator('[data-guide="help-launch"]').click();
    return pageRef.getByRole('dialog', { name: title });
  };
  try {
    await pool.query(
      'insert into admin_users(id,email,name,role,password_hash) values($1,$2,$3,$4,$5)',
      [id, email, 'Guide browser QA', 'owner', await passwordHash(password)],
    );
    const fixture = await pool.query(
      "insert into trips(id, slug, collection_id, title, format) select $1, $2, collection_id, jsonb_build_object('en', $3::text), 'group' from trips where kind='trip' and archived_at is null limit 1",
      [tripId, 'qa-guide-price-' + tripId, tripTitle],
    );
    expect(fixture.rowCount).toBe(1);
    await pool.query(
      "insert into trip_prices(trip_id, amount_eur, unit, is_primary) values($1, 55, 'person', true)",
      [tripId],
    );

    await page.goto('/');
    await page.locator('.language-select select').selectOption('en');
    await page.getByLabel(en.email, { exact: true }).fill(email);
    await page.getByLabel(en.password, { exact: true }).fill(password);
    await page.getByRole('button', { name: en.login, exact: true }).click();
    await expect(page.locator('main h1')).toBeVisible();

    // 1. Cross-page start + write-gated completion (change a trip price).
    let library = await help(page, en.guideHelp);
    await library.getByRole('searchbox').fill(en.guideChangeTripPrice);
    await library
      .getByRole('button', { name: en.guideChangeTripPrice, exact: true })
      .click();
    await expect(page).toHaveURL(/\/trips$/);
    const prompt = page.getByRole('region', { name: en.guideChangeTripPrice });
    await expect(prompt).toContainText(en.guideChooseTripPrice);
    await expect(
      page.locator('[data-guide="trip-quick-price"].guide-target'),
    ).toHaveCount(1);
    await expect(page.locator('.guide-spotlight')).toHaveCount(1);
    // The prompt never covers the highlighted control.
    const overlap = await page.evaluate(() => {
      const a = document
        .querySelector('.guide-target')!
        .getBoundingClientRect();
      const b = document
        .querySelector('.guide-prompt')!
        .getBoundingClientRect();
      return !(
        a.right <= b.left ||
        b.right <= a.left ||
        a.bottom <= b.top ||
        b.bottom <= a.top
      );
    });
    expect(overlap).toBe(false);

    await page
      .locator('[data-guide="trips-search"] input')
      .fill(tripTitle.slice(-8));
    await expect(
      page.locator('[data-guide="trip-quick-price"]:visible'),
    ).toHaveCount(1);
    await page
      .locator('[data-guide="trip-quick-price"]:visible')
      .first()
      .click();
    const dialog = page.getByRole('dialog');
    await expect(dialog.locator('.guide-prompt')).toContainText(
      en.guideFillPrice,
    );
    await dialog
      .locator('[data-guide="trip-price-main"] input[inputmode="decimal"]')
      .fill('61');
    await dialog.locator('[data-guide="trip-price-review-action"]').click();
    await expect(
      dialog.locator('[data-guide="trip-price-save"]'),
    ).toBeVisible();
    // The guide is waiting for the staff member's save; nothing was written.
    await expect(dialog.locator('.guide-prompt')).toContainText(en.savePrices);
    expect(await price()).toBe(55);
    await dialog.locator('[data-guide="trip-price-save"]').click();
    await expect.poll(price).toBe(61);
    const done = page.getByRole('region', { name: en.guideChangeTripPrice });
    await expect(done).toContainText(en.guideDone);
    await expect(done).toContainText(en.guideCompleteSaved);
    await done.getByRole('button', { name: en.guideFinish }).click();
    await expect(page.locator('.guide-spotlight')).toHaveCount(0);
    await expect(page.locator('.guide-target')).toHaveCount(0);
    await page.keyboard.press('Escape');

    // 2. Exit with Escape removes every overlay and keeps the page usable.
    await page.goto('/requests');
    library = await help(page, en.guideHelp);
    await library.getByRole('searchbox').fill(en.guideViewNewRequests);
    await library
      .getByRole('button', { name: en.guideViewNewRequests, exact: true })
      .click();
    await expect(page.locator('[data-guide="request-filter-new"]')).toHaveClass(
      /guide-target/,
    );
    await page.keyboard.press('Escape');
    await expect(page.locator('.guide-prompt')).toHaveCount(0);
    await expect(page.locator('.guide-spotlight')).toHaveCount(0);
    await expect(page.locator('.guide-target')).toHaveCount(0);
    await page.locator('[data-guide="request-filter-new"]').click();
    await expect(page).toHaveURL(/status=new/);

    // 3. A missing target shows recovery actions instead of trapping the user.
    library = await help(page, en.guideHelp);
    await library.getByRole('searchbox').fill(en.guideViewNewRequests);
    await library
      .getByRole('button', { name: en.guideViewNewRequests, exact: true })
      .click();
    const target = page.locator('[data-guide="request-filter-new"]');
    await expect(target).toHaveClass(/guide-target/);
    // Simulate a control that is gone from this layout (survives re-renders).
    const hidden = await page.addStyleTag({
      content: '[data-guide="request-filter-new"]{display:none!important}',
    });
    await page.evaluate(() => window.dispatchEvent(new Event('resize')));
    const stuck = page.getByRole('region', { name: en.guideViewNewRequests });
    await expect(stuck).toContainText(en.guideMissing, { timeout: 15000 });
    await expect(stuck.getByRole('button', { name: en.retry })).toBeVisible();
    await expect(
      stuck.getByRole('button', { name: en.guideRestart }),
    ).toBeVisible();
    await stuck.getByRole('button', { name: en.guideExit }).click();
    await hidden.evaluate((element) => element.remove());
    await expect(page.locator('.guide-prompt')).toHaveCount(0);
    await expect(page.locator('.guide-spotlight')).toHaveCount(0);

    // 4. Arabic RTL: help library and prompt are Arabic, on screen, no overflow.
    await page.reload();
    await page
      .locator('.avatar-btn:visible, .account-trigger:visible')
      .first()
      .click();
    await page
      .getByRole('menuitemradio', { name: 'العربية', exact: true })
      .click();
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    library = await help(page, ar.guideHelp);
    await expect(library).toContainText(ar.guideIntro);
    await library.getByRole('searchbox').fill(ar.guideViewNewRequests);
    await library
      .getByRole('button', { name: ar.guideViewNewRequests, exact: true })
      .click();
    const arabic = page.getByRole('region', { name: ar.guideViewNewRequests });
    await expect(arabic).toBeVisible();
    await expect(page.locator('[data-guide="request-filter-new"]')).toHaveClass(
      /guide-target/,
    );
    const box = (await arabic.boundingBox())!;
    const viewport = page.viewportSize()!;
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(viewport.width + 1);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await arabic.getByRole('button', { name: ar.guideExit }).click();
    await expect(page.locator('.guide-prompt')).toHaveCount(0);
    expect(errors).toEqual([]);
  } finally {
    await page.evaluate(() => localStorage.clear()).catch(() => undefined);
    await pool.query('delete from audit_log where user_id=$1', [id]);
    await pool.query('delete from revisions where created_by=$1', [id]);
    await pool.query("delete from outbox where data->>'userId'=$1", [id]);
    await pool.query('delete from trips where id=$1', [tripId]);
    await pool.query('delete from admin_users where id=$1', [id]);
    await pool.end();
  }
});
