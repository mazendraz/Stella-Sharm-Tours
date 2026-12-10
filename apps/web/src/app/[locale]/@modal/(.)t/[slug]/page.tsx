import { setRequestLocale } from 'next-intl/server';
import { Overlay } from '@/components/overlay';
import { TripView } from '@/components/trip-view';
import { tripData } from '@/lib/route-data';
import { getSite } from '@/lib/api';
import { whatsapp } from '@/lib/links';
import { whatsappNumberFor } from '@stella/shared/whatsapp';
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
