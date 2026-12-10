import { setRequestLocale } from 'next-intl/server';
import { TripView } from '@/components/trip-view';
import { priceDisplay } from '@stella/shared/display-currency';
import { displayCurrencyFor } from '@stella/shared/display-currency';
import { TripGuides } from '@/components/trip-guides';
import { tripData } from '@/lib/route-data';
import { getSite, getCollections } from '@/lib/api';
import { metadataFor, JsonLd } from '@/lib/seo';
import { tripSeo } from '@/lib/trip-seo';
import { whatsapp } from '@/lib/links';
import { whatsappNumberFor } from '@stella/shared/whatsapp';
import { siteOrigin } from '@/lib/env';
import {
  breadcrumbs,
  collectionName,
  graph,
  touristTrip,
  webPage,
} from '@/lib/structured-data';
export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  setRequestLocale((await params).locale);
  const { locale, slug } = await params;
  const trip = await tripData(slug, locale),
    seo = tripSeo(trip, locale);
  return metadataFor(
    locale,
    '/t/' + slug,
    seo.title,
    seo.description,
    trip.cover?.url,
  );
}
// Built on the first visit, then served from the page cache until the worker
// refreshes it (audit 2026-12 PERF-02). Without this export Next renders the
// route for every visitor. Nothing is built ahead: the API is not reachable
// at build time.
export function generateStaticParams() {
  return [];
}
export default async function TripPage({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  setRequestLocale((await params).locale);
  const { locale, slug } = await params,
    trip = await tripData(slug, locale),
    site = await getSite(locale),
    collections = await getCollections(locale).catch(() => []);
  const url = siteOrigin + '/' + locale + '/t/' + slug,
    home = siteOrigin + '/' + locale,
    inCollection = collectionName(collections, trip.collection);
  const jsonLd = graph([
    webPage('WebPage', url, siteOrigin, locale, trip.title.text, {
      mainEntity: { '@id': url + '#trip' },
      breadcrumb: { '@id': url + '#breadcrumb' },
      ...(trip.cover ? { primaryImageOfPage: trip.cover.url } : {}),
    }),
    touristTrip(
      trip,
      url,
      siteOrigin,
      priceDisplay(displayCurrencyFor(locale, null), site.exchange_rates),
    ),
    breadcrumbs(url, [
      { name: site.name, url: home },
      ...(inCollection
        ? [{ name: inCollection, url: home + '/c/' + trip.collection }]
        : []),
      { name: trip.title.text, url },
    ]),
  ]);
  return (
    <main id="main" className="trip-page">
      <TripView
        trip={trip}
        whatsappUrl={whatsapp(whatsappNumberFor(locale, site.contacts))}
      />
      <TripGuides slug={slug} locale={locale} />
      <JsonLd value={jsonLd} />
    </main>
  );
}
