import { getTranslations, setRequestLocale } from 'next-intl/server';
import Link from 'next/link';
import { getFaq, getSavedTrips } from '@/lib/api';
import { Content } from '@/components/text';
import { Markdown } from '@/components/markdown';
import { metadataFor, JsonLd } from '@/lib/seo';
import { siteOrigin } from '@/lib/env';
import { faqEntities, graph, webPage } from '@/lib/structured-data';
import { Unavailable } from '@/components/unavailable';
export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  setRequestLocale((await params).locale);
  const { locale } = await params,
    t = await getTranslations();
  return metadataFor(locale, '/faq', t('faq'), t('seoFaqDescription'));
}
export default async function FaqPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  setRequestLocale((await params).locale);
  const { locale } = await params,
    t = await getTranslations();
  let items;
  const alternatives = getSavedTrips(
    [
      'ras-mohammed-bus',
      'ras-mohammed-private-car',
      'ras-mohammed-white-island-boat',
      'ras-mohammed-white-island-vip-boat',
    ],
    locale,
  ).catch(() => []);
  try {
    items = await getFaq(locale);
  } catch {
    return <Unavailable />;
  }
  const trips = (await alternatives).flatMap((entry) =>
    entry.status === 'available' ? [entry.trip] : [],
  );
  return (
    <main id="main" className="wrap content-page">
      <p className="kicker">Stella Sharm Tours</p>
      <h1>{t('faq')}</h1>
      {items.length ? (
        items.map((item) => (
          <details className="faq-item" key={item.id}>
            <summary>
              <Content value={item.q} />
            </summary>
            <div lang={item.a.lang}>
              <Markdown text={item.a.text} />
            </div>
          </details>
        ))
      ) : trips.length < 2 ? (
        <p>{t('contentPending')}</p>
      ) : null}
      {trips.length >= 2 && (
        <details className="faq-item">
          <summary>{t('compareRasMohammed')}</summary>
          <ul>
            {trips.map((trip) => (
              <li key={trip.slug}>
                <Link href={'/' + locale + '/t/' + trip.slug}>
                  <Content value={trip.title} />
                </Link>
                {trip.duration_label && (
                  <>
                    {' '}
                    · <Content value={trip.duration_label} />
                  </>
                )}
                {trip.summary && (
                  <p>
                    <Content value={trip.summary} />
                  </p>
                )}
              </li>
            ))}
          </ul>
        </details>
      )}
      {items.length > 0 && (
        // Valid FAQPage markup; Google shows FAQ rich results only for
        // authoritative government and health sites, so this is for meaning,
        // not for a rich result.
        <JsonLd
          value={graph([
            webPage(
              'FAQPage',
              siteOrigin + '/' + locale + '/faq',
              siteOrigin,
              locale,
              t('faq'),
              { mainEntity: faqEntities(items) },
            ),
          ])}
        />
      )}
    </main>
  );
}
