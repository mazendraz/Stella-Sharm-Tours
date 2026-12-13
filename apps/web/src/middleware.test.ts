import { it, expect, vi, afterEach } from 'vitest';
import { NextRequest } from 'next/server';
import { middleware } from './middleware';

afterEach(() => {
  vi.unstubAllEnvs();
});
it.each(['en', 'it', 'es', 'fr', 'de', 'ru', 'tr'])(
  'keeps /%s on the visitor origin behind a proxy',
  async (locale) => {
    vi.stubEnv('SITE_URL', 'https://stellasharmtours.com');
    const result = await middleware(
      new NextRequest('https://localhost:3109/', {
        headers: { 'accept-language': locale },
      }),
    );
    expect(result.status).toBe(307);
    expect(result.headers.get('location')).toBe(
      'https://stellasharmtours.com/' + locale,
    );
    expect(result.headers.get('cache-control')).toContain('no-store');
  },
);
