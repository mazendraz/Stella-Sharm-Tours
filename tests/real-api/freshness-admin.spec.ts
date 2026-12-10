import { test, expect } from '@playwright/test';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { randomBytes, randomUUID } from 'node:crypto';
import { passwordHash, seal } from '../../apps/api/src/auth';
import { localDatabase } from './setup';
const otp = createRequire(resolve('apps/api/package.json'))(
  'otplib',
) as typeof import('../../apps/api/node_modules/otplib');
const verification = process.env.STELLA_INTEGRATION_VERIFY === '1';
const apiOrigin = verification
  ? 'http://localhost:4984'
  : 'http://localhost:4000';
const adminOrigin = verification
  ? 'http://localhost:4986'
  : 'http://localhost:3001';
const webOrigin = verification
  ? 'http://localhost:4983'
  : 'http://localhost:3000';
const locales = ['en', 'it', 'es', 'fr', 'de', 'ru', 'tr'] as const;

// Static pages (audit 2026-12 PERF-02): every admin save must reach the cached
// pages in all seven languages within seconds, without a deploy. Runs on the
// full stack with the real worker (staging is retired, so this is where it is
// proven). Each change is undone at the end.
test('admin saves refresh cached trip pages in all seven languages', async ({}, info) => {
  test.skip(info.project.name !== 'mobile', 'Shared by all viewport sizes.');
  test.setTimeout(240000);
  const { pool, env } = await localDatabase(
      verification ? 'verification' : 'development',
    ),
    id = randomUUID(),
    password = randomBytes(24).toString('base64url'),
    secret = otp.generateSecret(),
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
  const slug = 'tiran-island-boat';
  const {
    rows: [trip],
  } = await pool.query('select id, description from trips where slug=$1', [
    slug,
  ]);
  const { rows: media } = await pool.query(
    'select media_id, role from trip_media where trip_id=$1 order by role, sort',
    [trip.id],
  );
  const html = async (locale: string) => {
    const r = await fetch(`${webOrigin}/${locale}/t/${slug}`);
    return { status: r.status, text: await r.text() };
  };
  // Polls every language until the check holds; fails after 30 s.
  const everywhere = async (
    label: string,
    check: (page: { status: number; text: string }) => boolean,
  ) => {
    for (const locale of locales)
      await expect
        .poll(async () => check(await html(locale)), {
          message: `${label} (${locale})`,
          timeout: 30000,
          intervals: [500, 1000],
        })
        .toBe(true);
  };
  const { rows: prices } = await pool.query(
    'select * from trip_prices where trip_id=$1 order by sort',
    [trip.id],
  );
  const priceBody = (amount: number) => ({
    rows: prices.map((p) => ({
      id: p.id,
      label: p.label,
      amountEur: p.is_primary ? amount : Number(p.amount_eur),
      unit: p.unit,
      isPrimary: p.is_primary,
      minQty: p.min_qty,
      maxQty: p.max_qty,
      validFrom: null,
      validTo: null,
    })),
  });
  const marker = 'QA-' + id.slice(0, 8);
  const coverUrl = async () =>
    (
      await (
        await fetch(`${apiOrigin}/v1/public/trips/${slug}?locale=en`)
      ).json()
    ).cover?.url as string | undefined;
  try {
    await pool.query(
      'insert into admin_users(id,email,name,role,password_hash,totp_enabled,totp_secret_enc) values($1,$2,$3,$4,$5,true,$6)',
      [
        id,
        email,
        'Local revalidation QA',
        'manager',
        await passwordHash(password),
        seal(secret, env.TOTP_ENC_KEY!, id),
      ],
    );
    expect(
      (await call('/auth/login', 'POST', { email, password })).status,
    ).toBe(200);
    expect(
      (
        await call('/auth/2fa/verify', 'POST', {
          code: otp.generateSync({ secret }),
        })
      ).status,
    ).toBe(200);
    // Warm every language, so each check below starts from a cached page.
    for (const locale of locales) await html(locale);

    // 1. Price. RU/TR show dollars, so the euro amount is read from the
    // page's embedded trip data, the same in every language.
    // A small change: over 40 % needs an extra confirmation (by design).
    const price = Number(prices.find((p) => p.is_primary)!.amount_eur) + 3;
    expect(
      (await call(`/trips/${trip.id}/prices`, 'PUT', priceBody(price))).status,
    ).toBe(200);
    await everywhere('new price', (p) =>
      new RegExp(`amount_eur\\\\?":${price}[,}]`).test(p.text),
    );
    expect(
      (
        await call(
          `/trips/${trip.id}/prices`,
          'PUT',
          priceBody(Number(prices.find((p) => p.is_primary)!.amount_eur)),
        )
      ).status,
    ).toBe(200);

    // 2. Description, in all seven languages.
    const description = Object.fromEntries(
      locales.map((l) => [l, `${marker} ${l}`]),
    );
    expect(
      (await call(`/trips/${trip.id}/basics`, 'PATCH', { description })).status,
    ).toBe(200);
    await everywhere('new description', (p) => p.text.includes(marker));

    // 3. Photos: the first gallery photo becomes the cover.
    const cover = media.find((m) => m.role === 'cover');
    const gallery = media.filter((m) => m.role === 'gallery');
    if (cover && gallery.length) {
      const before = await coverUrl();
      const rows = media.map((m) => ({ mediaId: m.media_id, role: m.role }));
      const swapped = rows.map((r) =>
        r.mediaId === cover.media_id && r.role === 'cover'
          ? { mediaId: gallery[0]!.media_id, role: 'cover' }
          : r.mediaId === gallery[0]!.media_id && r.role === 'gallery'
            ? { mediaId: cover.media_id, role: 'gallery' }
            : r,
      );
      expect(
        (await call(`/trips/${trip.id}/media`, 'PUT', { rows: swapped }))
          .status,
      ).toBe(200);
      const after = await coverUrl();
      expect(after).toBeTruthy();
      expect(after).not.toBe(before);
      const path = new URL(after!).pathname;
      await everywhere('new cover', (p) => p.text.includes(path));
      expect(
        (await call(`/trips/${trip.id}/media`, 'PUT', { rows })).status,
      ).toBe(200);
    }

    // 4. Hiding and publishing again.
    expect((await call(`/trips/${trip.id}/unpublish`, 'POST', {})).status).toBe(
      200,
    );
    await everywhere('hidden trip answers 404', (p) => p.status === 404);
    expect((await call(`/trips/${trip.id}/publish`, 'POST', {})).status).toBe(
      200,
    );
    await everywhere('published again', (p) => p.status === 200);
  } finally {
    for (const p of prices)
      await pool.query('update trip_prices set amount_eur=$1 where id=$2', [
        p.amount_eur,
        p.id,
      ]);
    await pool.query('update trips set description=$1, status=$2 where id=$3', [
      trip.description,
      'published',
      trip.id,
    ]);
    for (const m of media)
      await pool.query(
        'insert into trip_media(trip_id, media_id, role) values($1,$2,$3) on conflict do nothing',
        [trip.id, m.media_id, m.role],
      );
    await pool.query('delete from admin_users where id=$1', [id]);
    await pool.end();
  }
});
