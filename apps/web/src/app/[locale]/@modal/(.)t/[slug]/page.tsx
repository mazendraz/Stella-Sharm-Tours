import { setRequestLocale } from 'next-intl/server';
import { Overlay } from '@/components/overlay';
import { TripView } from '@/components/trip-view';
import { tripData } from '@/lib/route-data';
import { getSite } from '@/lib/api';
import { whatsapp } from '@/lib/links';
import { whatsappNumberFor } from '@stella/shared/whatsapp';
// Built on the first visit, then served from the page cache until the worker
// refreshes it (audit 2026-12 PERF-02). Without this export Next renders the
// route for every visitor. Nothing is built ahead: the API is not reachable
// at build time.
export function generateStaticParams() {
  return [];
}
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
