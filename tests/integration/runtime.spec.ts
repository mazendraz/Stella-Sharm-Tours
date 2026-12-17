import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { createHash, createHmac } from 'node:crypto';
import { locales } from '../../packages/shared/src/index';

test('hash CSP protects static, redirect and dotted HTML responses', async ({
  request,
  page,
}) => {
  const scriptSrc = (csp: string) =>
    csp.split(';').find((v) => v.trim().startsWith('script-src')) ?? '';
  for (const path of ['/en', '/it', '/', '/untrusted.page']) {
    const response = await request.get(path, {
      maxRedirects: 0,
      headers: {
        'x-nonce': 'attacker-controlled',
        'x-stella-csp': "script-src 'unsafe-inline'",
        'content-security-policy': "script-src 'unsafe-inline'",
      },
    });
    const headers = response.headers();
    const csp = headers['content-security-policy'] ?? '';
    expect(csp).toContain('script-src');
    expect(csp).not.toContain('attacker-controlled');
    expect(csp).not.toContain('nonce-');
    expect(csp).not.toContain('stella-script-hashes');
    expect(scriptSrc(csp)).not.toMatch(/unsafe-inline|unsafe-eval|\*/);
    expect(headers['x-stella-csp']).toBeUndefined();
    if (path === '/en' || path === '/it') {
      expect(csp).toContain("frame-ancestors 'none'");
      // Every inline script the page runs is allowed by its exact hash.
      const html = await response.text();
      const inline = [
        ...html.matchAll(/<script(\s[^>]*)?>([\s\S]*?)<\/script>/g),
      ].filter(
        (m) =>
          !/\ssrc=/.test(m[1] ?? '') &&
          !/type="application\/ld\+json"/.test(m[1] ?? '') &&
          m[2]!.trim(),
      );
      expect(inline.length).toBeGreaterThan(0);
      for (const m of inline)
        expect(scriptSrc(csp)).toContain(
          "'sha256-" +
            createHash('sha256').update(m[2]!).digest('base64') +
            "'",
        );
      // Static: the same HTML for the next visitor (no per-request nonce).
      const again = await request.get(path);
      expect(await again.text()).toBe(html);
    }
  }
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  await page.addInitScript(() => {
    document.addEventListener('securitypolicyviolation', (e) =>
      console.error(
        'CSP violation: ' + e.violatedDirective + ' ' + e.blockedURI,
      ),
    );
  });
  for (const path of ['/en', '/ru'])
    await page.goto(path).then(() => expect(page.locator('h1')).toBeVisible());
  expect(errors).toEqual([]);
});
test('production-like proxy, runtime URLs, sitemap, media negotiation and private boundaries', async ({
  page,
  request,
}) => {
  for (const port of [4984, 4985, 4986])
    expect((await request.get(`http://localhost:${port}/readyz`)).ok()).toBe(
      true,
    );
  expect((await request.get('/api/revalidate')).status()).toBe(404);
  expect((await request.get('/readyz')).status()).toBe(404);
  expect((await request.get('/media/quarantine/private.jpg')).status()).toBe(
    404,
  );
  expect(
    (
      await request.post('/api/client-error', {
        headers: { Origin: 'https://untrusted.example.test' },
        data: { code: 'web_client_error' },
      })
    ).status(),
  ).toBe(403);
  expect(
    (
      await request.post('/api/client-error', {
        headers: {
          Origin: 'http://localhost:4983',
          'Content-Type': 'application/json',
        },
        data: '{"code":"web_client_error"}',
      })
    ).status(),
  ).toBe(204);
  expect(
    (
      await request.post('/api/client-error', {
        headers: { Origin: 'http://localhost:4983' },
        data: { code: 'web_client_error', phone: 'never forwarded' },
      })
    ).status(),
  ).toBe(400);
  await page.goto('/fr');
  const html = await page.content();
  expect(html).not.toContain('example.invalid');
  expect(html).toContain('http://localhost:4984');
  const sitemap = await (await request.get('/sitemap.xml')).text();
  expect(sitemap).not.toContain('example.invalid');
  for (const locale of locales)
    expect(sitemap).toContain(`http://localhost:4983/${locale}`);
  for (const key of ['terms', 'privacy', 'cancellation']) {
    const data = await request.get(
      'http://localhost:4984/v1/public/pages/' + key,
    );
    const url = 'http://localhost:4983/en/legal/' + key;
    if (data.ok()) expect(sitemap).toContain(url);
    else {
      expect(data.status()).toBe(404);
      expect(sitemap).not.toContain(url);
      await page.goto('/en/legal/' + key);
      await expect(page.locator('meta[name=robots]')).toHaveAttribute(
        'content',
        /noindex/,
      );
    }
  }
  const robots = await (await request.get('/robots.txt')).text();
  expect(robots).toContain('http://localhost:4983/sitemap.xml');
  const site = await (
    await request.get('http://localhost:4984/v1/public/site?locale=en')
  ).json();
  const image = site.hero_slides.find(
    (slide: { cover?: { url?: string } }) => slide.cover?.url,
  )?.cover.url;
  expect(image).toBeTruthy();
  const avif = await request.get(image, {
    headers: { Accept: 'image/avif,image/webp' },
  });
  expect(avif.ok()).toBe(true);
  expect(avif.headers()['content-type']).toContain('image/avif');
  expect(avif.headers()['vary']).toContain('Accept');
  const jpeg = await request.get(image, {
    headers: { Accept: 'image/avif;q=0,image/webp;q=0,image/jpeg' },
  });
  expect(jpeg.headers()['content-type']).toContain('image/jpeg');
  expect(avif.headers()['cache-control']).toBe(
    'public, max-age=31536000, immutable',
  );
});
test('the same built image serves the runtime canonical, API and sitemap URLs in a second environment', async ({
  request,
}) => {
  const origin = 'http://localhost:4990';
  const response = await request.get(origin + '/de');
  expect(response.ok()).toBe(true);
  const html = await response.text();
  expect(html).toContain('href="' + origin + '/de"');
  expect(html).toContain('http://localhost:4984');
  expect(html).not.toContain('example.invalid');
  const sitemap = await (await request.get(origin + '/sitemap.xml')).text();
  expect(sitemap).toContain(origin + '/de');
  expect(sitemap).not.toContain('localhost:4983');
});
test('signed previews work in all seven locales without enabling draft bookings or leaking the token in referrers', async ({
  page,
}) => {
  const config = await readFile(
    '.local/integration-runtime/production/env/api.env',
    'utf8',
  );
  const secret = config
    .split('\n')
    .find((line) => line.startsWith('SESSION_SECRET='))!
    .slice('SESSION_SECRET='.length);
  for (const locale of locales) {
    const payload = Buffer.from(
      JSON.stringify({
        path: `/${locale}/t/quad-bike-safari`,
        expires: Date.now() + 300000,
      }),
    ).toString('base64url');
    const token =
      payload +
      '.' +
      // Preview signatures are purpose-bound (signPurpose('preview', ...)).
      createHmac('sha256', secret)
        .update('preview:' + payload)
        .digest('base64url');
    const response = await page.goto(
      `/${locale}/preview?token=${encodeURIComponent(token)}`,
    );
    expect(response!.headers()['x-robots-tag']).toContain('noindex');
    expect(response!.headers()['cache-control']).toContain('no-store');
    expect(response!.headers()['referrer-policy']).toBe('no-referrer');
    await expect(page.locator('main [role=status]')).toBeVisible();
    await expect(page.locator('.trip-sticky button')).toBeDisabled();
    expect(await page.locator('.trip-sticky .add-button').count()).toBe(0);
  }
  await page.goto('/en/preview?token=invalid.invalid');
  await expect(page.locator('.trip-sticky')).toHaveCount(0);
});
test('real booking uses the runtime API address and delivers only to isolated Mailpit', async ({
  page,
  request,
}, info) => {
  // Direct messaging (default): answer the chat app locally.
  await page
    .context()
    .route(/^https:\/\/wa\.me\//, (route) =>
      route.fulfill({ contentType: 'text/html', body: '<title>chat</title>' }),
    );
  await page.goto('/en/t/quad-bike-safari');
  await page.getByRole('button', { name: 'Request', exact: true }).click();
  const sheet = page.getByRole('dialog').last();
  await sheet.locator('.range-day:enabled').first().click();
  await sheet.getByRole('button', { name: 'Nabq Bay', exact: true }).click();
  await sheet
    .getByLabel('Your name', { exact: true })
    .fill('Synthetic integration QA ' + info.project.name);
  await sheet.locator('#booking-country').click();
  await sheet.locator('[data-country-option=EG]').click();
  await sheet
    .getByLabel('Contact number', { exact: true })
    .fill(
      '105559990' +
        ({ mobile: '1', tablet: '2', desktop: '3' }[info.project.name] ?? '4'),
    );
  const sent = page.waitForResponse(
    (response) =>
      response.url() === 'http://localhost:4984/v1/requests' &&
      response.request().method() === 'POST',
  );
  const popup = page.waitForEvent('popup');
  await sheet
    .getByRole('button', {
      name: 'Send booking request via WhatsApp',
      exact: true,
    })
    .click();
  await (await popup).close();
  const response = await sent;
  expect(response.status()).toBe(201);
  const value = await response.json();
  await expect(sheet.locator('.confirmation h2')).toHaveText(
    'Your booking message is ready',
  );
  await expect
    .poll(
      async () => {
        const mail = await (
          await request.get('http://127.0.0.1:4987/api/v1/messages')
        ).json();
        return mail.messages.some((message: { Subject: string }) =>
          message.Subject.includes(value.ref),
        );
      },
      { timeout: 20000 },
    )
    .toBe(true);
});
