import { useTranslations } from 'next-intl';
import { offerKey } from '@/lib/multi-trip';
export function TripOffer({ count }: { count: number }) {
  const t = useTranslations();
  return (
    <span className="trip-offer" role="status">
      <span>{t(offerKey(count))}</span>
      <progress aria-hidden="true" value={Math.min(count, 3)} max={3} />
    </span>
  );
}
