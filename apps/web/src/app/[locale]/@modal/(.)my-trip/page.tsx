import { setRequestLocale } from 'next-intl/server';
import { Overlay } from '@/components/overlay';
import { MyTrip } from '@/components/my-trip';
// Overlays (intercepted routes) render per click: a static intercepted route
// answers its in-app navigation request with 404 in Next 15 (My trip broke in
// CI). Full pages stay static; overlays only open on in-site navigation
// (audit 2026-12 PERF-02).
export const dynamic = 'force-dynamic';
export default async function BuilderModal({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  setRequestLocale((await params).locale);
  return (
    <Overlay kind="builder">
      <MyTrip overlay />
    </Overlay>
  );
}
