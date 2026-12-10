import { getTranslations, setRequestLocale } from 'next-intl/server';
import { CollectionView } from '@/components/collection-view';
import { collectionData } from '@/lib/route-data';
import { metadataFor, JsonLd } from '@/lib/seo';
import { siteOrigin } from '@/lib/env';
import { breadcrumbs, graph, tripList, webPage } from '@/lib/structured-data';
export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  setRequestLocale((await params).locale);
  const { locale, slug } = await params;
  const [{ collection: c }, t] = await Promise.all([
    collectionData(slug, locale),
    getTranslations({ locale }),
  ]);
  return metadataFor(
    locale,
    '/c/' + slug,
    t('seoCollectionTitle', { name: c.name.text }),
    c.subline?.text ?? c.headline.text,
    c.cover?.url,
  );
}
// Built on the first visit, then served from the page cache until the worker
// refreshes it (audit 2026-12 PERF-02). Without this export Next renders the
// route for every visitor. Nothing is built ahead: the API is not reachable
// at build time.
export function generateStaticParams() {
  return [];
}
export default async function CollectionPage({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  setRequestLocale((await params).locale);
  const { locale, slug } = await params;
  const data = await collectionData(slug, locale);
  const home = siteOrigin + '/' + locale,
    url = home + '/c/' + slug,
    name = data.collection.name.text;
  return (
    <main id="main">
      <CollectionView data={data} />
      <JsonLd
        value={graph([
          webPage('CollectionPage', url, siteOrigin, locale, name, {
            description: data.collection.subline?.text,
            breadcrumb: { '@id': url + '#breadcrumb' },
            mainEntity: tripList(data.trips, locale, siteOrigin),
          }),
          breadcrumbs(url, [
            { name: 'Stella Sharm Tours', url: home },
            { name, url },
          ]),
        ])}
      />
    </main>
  );
}
