import { setRequestLocale } from 'next-intl/server';
import { Overlay } from '@/components/overlay';
import { TripView } from '@/components/trip-view';
import { tripData } from '@/lib/route-data';
import { getSite } from '@/lib/api';
import { whatsapp } from '@/lib/links';
import { whatsappNumberFor } from '@stella/shared/whatsapp';
// Overlays (intercepted routes) render per click: a static intercepted route
// answers its in-app navigation request with 404 in Next 15 (My trip broke in
// CI). Full pages stay static; overlays only open on in-site navigation
// (audit 2026-12 PERF-02).
export const dynamic = 'force-dynamic';
export default async function TripModal({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  setRequestLocale((await params).locale);
  const { locale, slug } = await params;
  const [trip, site] = await Promise.all([
    tripData(slug, locale),
    getSite(locale),
  ]);
  return (
    <Overlay kind="trip">
      <TripView
        trip={trip}
        whatsappUrl={whatsapp(whatsappNumberFor(locale, site.contacts))}
      />
    </Overlay>
  );
}
