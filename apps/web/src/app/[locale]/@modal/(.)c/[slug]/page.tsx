import { setRequestLocale } from 'next-intl/server';
import { Overlay } from '@/components/overlay';
import { CollectionView } from '@/components/collection-view';
import { collectionData } from '@/lib/route-data';
// Built on the first visit, then served from the page cache until the worker
// refreshes it (audit 2026-12 PERF-02). Without this export Next renders the
// route for every visitor. Nothing is built ahead: the API is not reachable
// at build time.
export function generateStaticParams() {
  return [];
}
export default async function CollectionModal({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  setRequestLocale((await params).locale);
  const { locale, slug } = await params;
  return (
    <Overlay kind="collection">
      <CollectionView data={await collectionData(slug, locale)} />
    </Overlay>
  );
}
