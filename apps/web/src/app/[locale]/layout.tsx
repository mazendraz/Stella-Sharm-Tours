import { NextIntlClientProvider } from 'next-intl';
import { getMessages, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import type { ReactNode, CSSProperties } from 'react';
import Script from 'next/script';
import { env } from '@/lib/env';
import { RuntimeConfig } from '@/components/runtime-config';
import { ErrorTracking } from '@/components/error-tracking';
import { analyticsConfig } from '@stella/shared/analytics';
import {
  body as bodyFont,
  display,
  cyrillic as forum,
  arabic,
} from '@/lib/font-main';
import type { Collection } from '@stella/shared/public-contract';
import { isCoreLocale } from '@stella/shared';
import { getSite, getCollections, getContentList } from '@/lib/api';
import { Shell } from '@/components/shell';
import { CurrencyProvider } from '@/components/currency';
import {
  priceDisplay,
  displayCurrencyFor,
} from '@stella/shared/display-currency';
import { navCollection, shellSite } from '@stella/shared/card-trip';
import { JsonLd } from '@/lib/seo';
import { siteOrigin } from '@/lib/env';
import { graph, organization, website } from '@/lib/structured-data';
// Every public page is static (ISR): rendered on its first visit, then served
// from the cache until the worker revalidates its tags (audit 2026-12 PERF-02).
// No language is built in advance: the API is not reachable at build time.
export function generateStaticParams() {
  return [];
}
const rtlLanguages = new Set(['ar', 'he', 'fa', 'ur']);
export default async function LocaleLayout({
  children,
  modal,
  params,
}: {
  children: ReactNode;
  modal: ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  let site = null;
  let collections: Collection[] = [];
  // The footer links to /guides only once a guide is published.
  let guides = false;
  try {
    [site, collections, guides] = await Promise.all([
      getSite(locale),
      getCollections(locale),
      getContentList(locale).then(
        (pages) => pages.length > 0,
        () => false,
      ),
    ]);
    if (!site.locales.some((l) => l.code === locale)) notFound();
  } catch (error) {
    if (
      error instanceof Error &&
      error.message.includes('NEXT_HTTP_ERROR_FALLBACK')
    )
      throw error;
    if (!isCoreLocale(locale)) notFound();
  }
  const rtl =
    (site?.locales.find((l) => l.code === locale)?.dir ??
      (rtlLanguages.has(locale.split('-')[0]!) ? 'rtl' : 'ltr')) === 'rtl';
  const analytics = analyticsConfig(
    env.NEXT_PUBLIC_SITE_URL,
    process.env.UMAMI_SCRIPT_URL,
    process.env.UMAMI_WEBSITE_ID,
  );
  const body = bodyFont.style.fontFamily;
  const heading = (['ru', 'uk'].includes(locale) ? forum : display).style
    .fontFamily;
  const script =
    locale === 'ar'
      ? arabic.style.fontFamily + ',' + body
      : locale === 'zh'
        ? "'Noto Sans SC Variable'," + body
        : undefined;
  return (
    <html
      lang={locale}
      dir={rtl ? 'rtl' : 'ltr'}
      style={
        {
          '--font-body': body,
          '--font-display': heading,
          ...(script ? { '--font-script': script } : {}),
        } as CSSProperties
      }
    >
      <head>
        <link rel="apple-touch-icon" href="/brand/icon-180.png" />
        <link
          rel="icon"
          type="image/png"
          sizes="192x192"
          href="/brand/icon-192.png"
        />
        {process.env.MEDIA_PUBLIC_URL && (
          <link
            rel="preconnect"
            href={new URL(process.env.MEDIA_PUBLIC_URL).origin}
          />
        )}
        {locale === 'zh' && (
          <link rel="stylesheet" href="/fonts/chinese/index.css" />
        )}
      </head>
      <body>
        {analytics && (
          <>
            <Script src="/analytics-guard.js" strategy="beforeInteractive" />
            <Script
              src={analytics.script}
              data-website-id={analytics.website}
              data-before-send="stellaAnalytics"
              data-exclude-search="true"
              data-exclude-hash="true"
              data-do-not-track="true"
              strategy="afterInteractive"
            />
          </>
        )}
        <ErrorTracking enabled={Boolean(process.env.SENTRY_DSN)} />
        <RuntimeConfig apiOrigin={env.NEXT_PUBLIC_API_URL}>
          <NextIntlClientProvider
            messages={await getMessages()}
            locale={locale}
            timeZone="Africa/Cairo"
          >
            <CurrencyProvider
              currency={priceDisplay(
                displayCurrencyFor(locale, null),
                site?.exchange_rates,
              )}
              rates={site?.exchange_rates ?? null}
            >
              <Shell
                site={site && shellSite(site)}
                collections={collections.map(navCollection)}
                guides={guides}
              >
                {children}
                {modal}
              </Shell>
            </CurrencyProvider>
            {site && (
              // The business and website entities, once per page; page-level nodes
              // refer to them by @id.
              <JsonLd
                value={graph([
                  organization(site, siteOrigin),
                  website(
                    site,
                    siteOrigin,
                    site.locales.filter((l) => l.indexable).map((l) => l.code),
                  ),
                ])}
              />
            )}
          </NextIntlClientProvider>
        </RuntimeConfig>
      </body>
    </html>
  );
}
