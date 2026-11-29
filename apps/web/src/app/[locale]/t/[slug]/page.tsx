import { TripView } from '@/components/trip-view';
import { getTranslations } from 'next-intl/server';
import { tripData } from '@/lib/route-data';
import { getSite } from '@/lib/api';
import { metadataFor, JsonLd } from '@/lib/seo';
import { whatsapp } from '@/lib/links';
import { getCurrency } from '@/lib/currency';
import { whatsappNumberFor } from '@stella/shared/whatsapp';
import { siteOrigin } from '@/lib/env';
export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale, slug } = await params;
  const trip = await tripData(slug, locale);
  const t = await getTranslations();
  const description = [
    t('tripSeoFromSharm', { title: trip.title.text }),
    trip.duration_label?.text,
    trip.summary?.text,
  ]
    .filter(Boolean)
    .join(' · ');
  return metadataFor(
    locale,
    '/t/' + slug,
    trip.seo_title?.text ?? trip.title.text,
    trip.seo_description?.text || description,
    trip.cover?.url,
  );
}
export default async function TripPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string; slug: string }>;
  searchParams: Promise<{ format?: string | string[] }>;
}) {
  const { locale, slug } = await params,
    trip = await tripData(slug, locale),
    site = await getSite(locale),
    requestedPrivate = (await searchParams).format === 'private',
    currency = await getCurrency();
  return (
    <main id="main" className="trip-page">
      <TripView
        trip={trip}
        whatsappUrl={whatsapp(whatsappNumberFor(locale, site.contacts))}
        requestedPrivate={requestedPrivate}
      />
      <JsonLd
        value={{
          '@context': 'https://schema.org',
          '@type': 'TouristTrip',
          name: trip.title.text,
          inLanguage: locale,
          url: siteOrigin + '/' + locale + '/t/' + slug,
          provider: {
            '@type': 'TravelAgency',
            '@id': siteOrigin + '/#agency',
            name: site.name,
          },
          ...(trip.summary ? { description: trip.summary.text } : {}),
          offers: trip.prices
            .filter((p) => p.amount_eur !== null)
            .map((p) => ({
              '@type': 'Offer',
              ...(p.label ? { name: p.label.text } : {}),
              price: p.amount_eur,
              priceCurrency: currency,
            })),
          ...(trip.itinerary.length > 0 && {
            itinerary: {
              '@type': 'ItemList',
              itemListElement: trip.itinerary.map((step, i) => ({
                '@type': 'ListItem',
                position: i + 1,
                name: step.text.text,
              })),
            },
          }),
        }}
      />
    </main>
  );
}
