import { test, expect } from '@playwright/test';
import { randomBytes, randomUUID } from 'node:crypto';
import { passwordHash } from '../../apps/api/src/auth';
import en from '../../apps/admin/messages/en.json' with { type: 'json' };
import { localDatabase } from '../real-api/setup';

test('finds and reviews a customer request before explicitly changing its status', async ({
  page,
  context,
}) => {
  const { pool } = await localDatabase(
    process.env.STELLA_INTEGRATION_VERIFY === '1'
      ? 'verification'
      : 'development',
  );
  const staffId = randomUUID();
  const requestId = randomUUID();
  const email = staffId + '@example.test';
  const customer = 'QA customer ' + requestId.slice(0, 8);
  const customerEmail = requestId + '@example.test';
  const password = 'QA-' + randomBytes(24).toString('base64url');
  const status = async () =>
    (
      await pool.query('select status from booking_requests where id=$1', [
        requestId,
      ])
    ).rows[0]?.status;
  try {
    await pool.query(
      'insert into admin_users(id,email,name,role,password_hash) values($1,$2,$3,$4,$5)',
      [staffId, email, 'Requests QA', 'owner', await passwordHash(password)],
    );
    await pool.query(
      "insert into booking_requests(id,ref,mode,locale,start_date,adults,name,phone,email,estimate_eur) values($1,$2,'single','fr',current_date - 2,2,$3,'+201000000000',$4,50)",
      [requestId, 'QA-' + requestId, customer, customerEmail],
    );
    const itinerary = await pool.query(
      "insert into booking_request_items(request_id,trip_id,day_index,price_snapshot) select $1,id,1,'{}'::jsonb from trips where kind='trip' and archived_at is null limit 1",
      [requestId],
    );
    expect(itinerary.rowCount).toBe(1);
    await page.goto('/');
    await page.getByLabel(en.email, { exact: true }).fill(email);
    await page.getByLabel(en.password, { exact: true }).fill(password);
    await page.getByRole('button', { name: en.login, exact: true }).click();
    await expect(page.locator('main h1')).toBeVisible();
    await page.goto('/requests');
    await page.getByRole('searchbox').fill(customerEmail);
    const row = page
      .locator('.request-list-item')
      .filter({ hasText: customer });
    await expect(row).toContainText(en.requestOverdue);
    await expect(
      row.getByRole('link', {
        name: en.requestCallTo.replace('{name}', customer),
      }),
    ).toHaveAttribute('href', 'tel:+201000000000');
    await row.locator('[data-guide="request-open"]').click();
    const detail = page.locator('[data-guide="request-detail"]');
    await expect(detail.getByRole('heading', { name: customer })).toBeVisible();
    await expect(
      detail.getByText(customerEmail, { exact: true }),
    ).toBeVisible();
    const whatsapp = detail.getByRole('link', {
      name: en.whatsapp,
      exact: true,
    });
    await expect(whatsapp).toHaveAttribute('href', /Bonjour%20QA%20customer/);
    await context.route('https://wa.me/**', (route) =>
      route.fulfill({ body: 'Draft preview' }),
    );
    const [draft] = await Promise.all([
      page.waitForEvent('popup'),
      whatsapp.click(),
    ]);
    await draft.close();
    await expect(
      detail.getByRole('button', { name: en.requestMarkContacted }),
    ).toBeVisible();
    expect(await status()).toBe('new');
    await detail.locator('details summary').click();
    await expect(detail.locator('details[open]')).toHaveCount(1);
    for (const [button, state] of [
      [en.requestMarkContacted, 'contacted'],
      [en.requestConfirm, 'confirmed'],
      [en.requestMarkCompleted, 'completed'],
    ] as const) {
      await detail.getByRole('button', { name: button, exact: true }).click();
      await expect.poll(status).toBe(state);
    }
    await expect(detail.getByText(en.requestEstimatedTotal)).toBeVisible();
    await detail
      .getByRole('button', { name: en.changeStatus, exact: true })
      .click();
    await page.locator('[data-guide="request-cancel"]').click();
    const confirm = page.getByRole('alertdialog');
    await confirm.getByRole('button', { name: en.keepRequest }).click();
    expect(await status()).toBe('completed');
    await detail
      .getByRole('button', { name: en.changeStatus, exact: true })
      .click();
    await page.locator('[data-guide="request-cancel"]').click();
    await confirm.getByRole('button', { name: en.markCancelled }).click();
    await expect.poll(status).toBe('cancelled');
    const note = 'Verified request note';
    await detail.getByLabel(en.internalNote).fill(note);
    await detail.getByRole('button', { name: en.saveNote }).click();
    await expect
      .poll(
        async () =>
          (
            await pool.query(
              'select internal_note from booking_requests where id=$1',
              [requestId],
            )
          ).rows[0]?.internal_note,
      )
      .toBe(note);
  } finally {
    await pool.query('delete from audit_log where user_id=$1', [staffId]);
    await pool.query('delete from revisions where created_by=$1', [staffId]);
    await pool.query('delete from booking_request_items where request_id=$1', [
      requestId,
    ]);
    await pool.query('delete from booking_requests where id=$1', [requestId]);
    await pool.query('delete from sessions where user_id=$1', [staffId]);
    await pool.query('delete from admin_users where id=$1', [staffId]);
    await pool.end();
  }
});
