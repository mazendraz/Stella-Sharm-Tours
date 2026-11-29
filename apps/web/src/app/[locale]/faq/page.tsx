import { getTranslations } from 'next-intl/server';
import Link from 'next/link';
import { getFaq, getSavedTrips } from '@/lib/api';
import { Content } from '@/components/text';
import { Markdown } from '@/components/markdown';
import { metadataFor } from '@/lib/seo';
import { Unavailable } from '@/components/unavailable';
export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params,
    t = await getTranslations();
  return metadataFor(locale, '/faq', t('faq'), t('faqSeoDescription'));
}
export default async function FaqPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params,
    t = await getTranslations();
  let items, options;
  try {
    [items, options] = await Promise.all([
      getFaq(locale),
      getSavedTrips(
        [
          'ras-mohammed-bus',
          'ras-mohammed-private-car',
          'ras-mohammed-white-island-boat',
        ],
        locale,
      ).catch(() => []),
    ]);
  } catch {
    return <Unavailable />;
  }
  const trips = options.flatMap((option) =>
    option.status === 'available' ? [option.trip] : [],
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
    </main>
  );
}
