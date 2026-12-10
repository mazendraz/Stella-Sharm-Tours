import { setRequestLocale } from 'next-intl/server';
import { Overlay } from '@/components/overlay';
import { CollectionView } from '@/components/collection-view';
import { collectionData } from '@/lib/route-data';
// Overlays (intercepted routes) render per click: a static intercepted route
// answers its in-app navigation request with 404 in Next 15 (My trip broke in
// CI). Full pages stay static; overlays only open on in-site navigation
// (audit 2026-12 PERF-02).
export const dynamic = 'force-dynamic';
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
