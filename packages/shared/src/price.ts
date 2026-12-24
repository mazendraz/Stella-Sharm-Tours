import type { Price, Trip } from './public-contract';
export function guestLimit(trips: readonly { slug: string }[]) {
  return trips.some((t) => t.slug === 'private-speed-boat') ? 5 : Infinity;
}
export type Estimate = { amount: number; onRequest: boolean };
export function primaryPrice(trip: Pick<Trip, 'prices'>): Price | undefined {
  return (
    trip.prices.find((p) => p.is_primary && p.unit !== 'child') ??
    trip.prices.find((p) => p.unit !== 'child')
  );
}
type PricedTrip = Pick<Trip, 'prices' | 'format' | 'private_surcharge_pct'> & {
  slug?: string;
  kind?: Trip['kind'];
  parts?: readonly Pick<
    Trip['parts'][number],
    'prices' | 'format' | 'private_surcharge_pct' | 'slug'
  >[];
};
export function childOnRequest(slug?: string) {
  return slug === 'cairo-plane-2-days-private' || slug === 'camping-nabq';
}
export function estimateTrip(
  trip: PricedTrip,
  adults: number,
  children = 0,
  format: 'group' | 'private' = 'group',
  priceId?: string,
  hours = 1,
  ages?: readonly number[],
): Estimate {
  const row = priceId
    ? trip.prices.find((p) => p.id === priceId)
    : primaryPrice(trip);
  if (
    trip.kind === 'package' &&
    (!row || row.amount_eur === null) &&
    !priceId &&
    trip.parts?.length
  )
    return trip.parts.reduce<Estimate>(
      (sum, part) => {
        const partFormat = part.format ?? 'both';
        const next = estimateTrip(
          {
            slug: part.slug,
            prices: part.prices ?? [],
            format: partFormat,
            private_surcharge_pct: part.private_surcharge_pct ?? null,
          },
          adults,
          children,
          partFormat === 'private' ? 'private' : format,
          undefined,
          1,
          ages,
        );
        return {
          amount: sum.amount + next.amount,
          onRequest: sum.onRequest || next.onRequest,
        };
      },
      { amount: 0, onRequest: false },
    );
  if (!row || row.amount_eur === null) return { amount: 0, onRequest: true };
  if (
    format === 'private' &&
    trip.format !== 'private' &&
    trip.private_surcharge_pct === null
  )
    return { amount: 0, onRequest: true };
  const cents = Math.round(row.amount_eur * 100),
    people = adults + children;
  let total = 0;
  if (row.unit === 'person') {
    const child = trip.prices.find(
      (p) => p.unit === 'child' && p.amount_eur !== null,
    );
    const show = trip.slug === 'dolphin-show';
    const limit = show ? 8 : 10;
    const eligible =
      show && row.id !== primaryPrice(trip)?.id
        ? 0
        : ages
          ? ages.slice(0, children).filter((age) => age < limit).length
          : children;
    if (eligible && !child && childOnRequest(trip.slug))
      return { amount: 0, onRequest: true };
    total =
      cents * (people - eligible) +
      Math.round((child?.amount_eur ?? row.amount_eur) * 100) * eligible;
  } else if (row.unit === 'hour') total = cents * hours;
  else total = cents * (row.max_qty ? Math.ceil(people / row.max_qty) : 1);
  if (format === 'private' && trip.format !== 'private')
    total = Math.round(total * (1 + (trip.private_surcharge_pct ?? 0) / 100));
  return { amount: total / 100, onRequest: false };
}
export function estimateTrips(
  trips: Trip[],
  adults: number,
  children = 0,
  format: 'group' | 'private' = 'group',
): Estimate {
  return trips.reduce<Estimate>(
    (sum, t) => {
      const next = estimateTrip(
        t,
        adults,
        children,
        t.format === 'private' ? 'private' : format,
      );
      return {
        amount: sum.amount + (next.onRequest ? 0 : next.amount),
        onRequest: sum.onRequest || next.onRequest,
      };
    },
    { amount: 0, onRequest: false },
  );
}
