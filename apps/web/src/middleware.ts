import { NextRequest, NextResponse } from 'next/server';
import { locales } from '@stella/shared';
import { analyticsConfig } from '@stella/shared/analytics';
type Direction = 'ltr' | 'rtl';
type LiveLocales = ReadonlyMap<string, Direction>;
const core: LiveLocales = new Map(locales.map((code) => [code, 'ltr']));
// Live locales change only when the owner switches a language in the admin.
// Cache them per instance so a page request does not wait on the API each time;
// 60 s matches the public API's s-maxage. Failures fall back to core quickly
// and are retried sooner.
const LOCALES_TTL_MS = 60_000;
const LOCALES_RETRY_MS = 10_000;
let cachedLocales: { value: LiveLocales; expires: number } | undefined;
let pendingLocales: Promise<LiveLocales> | undefined;
async function fetchLiveLocales(): Promise<LiveLocales> {
  try {
    const r = await fetch(
      new URL('/v1/public/locales', process.env.API_INTERNAL_URL),
      { signal: AbortSignal.timeout(1500) },
    );
    if (r.ok) {
      const data = await r.json();
      if (
        Array.isArray(data) &&
        data.every(
          (x) =>
            x &&
            (x.dir === 'ltr' || x.dir === 'rtl') &&
            typeof x.code === 'string' &&
            /^[a-z]{2,3}(?:-[A-Za-z0-9]+)?$/.test(x.code),
        )
      ) {
        const value: LiveLocales = new Map([
          ...core,
          ...data.map((x): [string, Direction] => [x.code, x.dir]),
        ]);
        cachedLocales = { value, expires: Date.now() + LOCALES_TTL_MS };
        return value;
      }
    }
  } catch {
    /* Core locales are a documented safe default. */
  }
  // Keep a previously known list over a transient failure; otherwise core.
  const value = cachedLocales?.value ?? core;
  cachedLocales = { value, expires: Date.now() + LOCALES_RETRY_MS };
  return value;
}
async function liveLocales(): Promise<LiveLocales> {
  if (cachedLocales && cachedLocales.expires > Date.now())
    return cachedLocales.value;
  pendingLocales ??= fetchLiveLocales().finally(() => {
    pendingLocales = undefined;
  });
  return pendingLocales;
}
// Script hashes are added per HTML page by server-csp.mjs, which replaces this
// placeholder (audit 2026-12 PERF-02: static pages cannot carry a nonce).
const HASHES = "'stella-script-hashes'";
export async function middleware(request: NextRequest) {
  const path = request.nextUrl.pathname;
  const media = process.env.MEDIA_PUBLIC_URL
    ? new URL(process.env.MEDIA_PUBLIC_URL).origin
    : '';
  const apiUrl = process.env.PUBLIC_API_URL ?? process.env.NEXT_PUBLIC_API_URL;
  const api = apiUrl ? new URL(apiUrl).origin : '';
  const analytics = analyticsConfig(
    process.env.SITE_URL ?? process.env.NEXT_PUBLIC_SITE_URL ?? '',
    process.env.UMAMI_SCRIPT_URL,
    process.env.UMAMI_WEBSITE_ID,
  );
  const dev = process.env.NODE_ENV !== 'production';
  // Development has no hashing server (next dev): inline scripts and eval are
  // allowed there only. Production: hashes only, never 'unsafe-inline'.
  const scripts = dev ? "'unsafe-inline' 'unsafe-eval'" : HASHES;
  const csp = `default-src 'self'; script-src 'self' ${analytics?.origin ?? ''} ${scripts}; style-src 'self' 'unsafe-inline'; img-src 'self' data: ${media}; media-src 'self' ${media}; font-src 'self'; connect-src 'self' ${api} ${analytics?.origin ?? ''}${dev ? ' ws:' : ''}; frame-ancestors 'none'; base-uri 'self'; form-action 'self' https://wa.me; object-src 'none'`;
  // Production hands the policy to server-csp.mjs (which removes this header);
  // without that server, Next's default `default-src 'none'` stays: fail closed.
  const setCsp = (response: NextResponse) => {
    response.headers.set(dev ? 'Content-Security-Policy' : 'X-Stella-CSP', csp);
    return response;
  };
  const live = await liveLocales();
  const segment = path.split('/')[1] ?? '';
  if (path === '/' || !segment) {
    const saved = request.cookies.get('NEXT_LOCALE')?.value;
    const bot = /bot|crawl|spider/i.test(
      request.headers.get('user-agent') ?? '',
    );
    const preferences = (request.headers.get('accept-language') ?? '')
      .split(',')
      .map((v, i) => {
        const [tag, quality] = v.trim().split(';q=');
        return {
          code: tag?.toLowerCase().split('-')[0] ?? '',
          q: quality ? Number(quality) : 1,
          i,
        };
      })
      .sort((a, b) => b.q - a.q || a.i - b.i);
    const locale = bot
      ? 'en'
      : saved && live.has(saved)
        ? saved
        : (preferences.find((p) => live.has(p.code) && p.q > 0)?.code ?? 'en');
    // The upstream address may be localhost behind a reverse proxy.
    const origin =
      process.env.SITE_URL || process.env.NEXT_PUBLIC_SITE_URL || request.url;
    const response = NextResponse.redirect(new URL('/' + locale, origin));
    response.headers.set('Cache-Control', 'private, no-store');
    return setCsp(response);
  }
  if (!live.has(segment))
    return setCsp(new NextResponse(null, { status: 404 }));
  const response = setCsp(NextResponse.next());
  if (path.endsWith('/preview')) {
    response.headers.set('Cache-Control', 'private, no-store');
    response.headers.set('X-Robots-Tag', 'noindex, nofollow, noarchive');
    response.headers.set('Referrer-Policy', 'no-referrer');
  }
  return response;
}
export const config = {
  matcher: [
    '/((?!api(?:/|$)|healthz(?:/|$)|readyz(?:/|$)|_next(?:/|$)|fonts(?:/|$)|brand(?:/|$)|map(?:/|$)|journey-tiles(?:/|$)|trust(?:/|$)|fleet(?:/|$)|favicon\\.ico$|robots\\.txt$|sitemap\\.xml$|llms\\.txt$|analytics-guard\\.js$).*)',
  ],
};
