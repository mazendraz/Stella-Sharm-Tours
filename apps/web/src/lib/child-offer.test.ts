import { it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { estimateTrip } from '@stella/shared/price';
import type { Trip } from '@stella/shared/public-contract';
import { euroDisplay } from '@stella/shared/display-currency';
import { tripTotals } from './multi-trip';
import { whatsapp } from './links';
const catalog = JSON.parse(
  readFileSync(
    new URL('../../../../data/catalog.json', import.meta.url),
    'utf8',
  ),
) as { trips: Trip[] };
const sql = readFileSync(
  new URL(
    '../../../../packages/db/drizzle/0028_children_rates.sql',
    import.meta.url,
  ),
  'utf8',
);
const expected = {
  'cairo-bus-2-days': 160,
  'cairo-alexandria-bus-2-days': 170,
  'jerusalem-bethlehem': 300,
  'tiran-island-boat': 15,
  'glass-bottom-boat': 10,
  'stella-sharm-7in1': 50,
  'dahab-day-trip': 15,
  'petra-bus-ferry': 220,
  'cairo-bus-gem': 80,
  'cairo-bus-old-museum': 40,
  'cairo-plane-1-day': 225,
  'luxor-plane-1-day': 220,
  'ras-mohammed-white-island-boat': 20,
  'ras-mohammed-white-island-vip-boat': 40,
  'ras-mohammed-white-island-assal-vip': 30,
  'red-canyon-three-pools': 20,
  'red-canyon-blue-hole': 40,
  'ras-mohammed-bus': 15,
  'st-catherine-monastery-dahab': 25,
  'mount-sinai-st-catherine': 25,
  'romantic-dinner-cruise': 20,
  'super-safari-5in1': 20,
  'dolphin-show': 15,
  'sea-scope-submarine': 15,
  'aqua-park': 30,
};
function tour(slug: string) {
  const t = catalog.trips.find((t) => t.slug === slug)!;
  return {
    ...t,
    prices: t.prices.map((p, i) => ({
      ...p,
      id: String(i),
      is_primary: i === 0,
    })),
  };
}
function group(slug: string, age: number, id = '0') {
  return estimateTrip(tour(slug), 1, 1, 'group', id, 1, [age]).amount;
}
it.each(Object.entries(expected))(
  '%s matches the client list and age boundary',
  (slug, amount) => {
    expect(sql).toContain("('" + slug + "', " + amount + ')');
    const adult = tour(slug).prices[0]!.amount_eur!;
    const limit = slug === 'dolphin-show' ? 8 : 10;
    expect(group(slug, limit - 1)).toBe(adult + amount);
    expect(group(slug, limit)).toBe(adult * 2);
  },
);
it('does not discount either swim option', () => {
  expect(group('dolphin-show', 7, '1')).toBe(180);
  expect(group('dolphin-show', 7, '2')).toBe(240);
});
it('prices the same nine-year-old per trip and removes the offer after removal', () => {
  const ids = ['dolphin-show', 'cairo-bus-gem', 'sea-scope-submarine'];
  const amounts = ids.map((id) => group(id, 9));
  expect(amounts).toEqual([50, 170, 50]);
  const total = () =>
    tripTotals(
      ids,
      amounts.reduce((a, b) => a + b, 0),
      'en',
      euroDisplay,
    );
  expect(total()).toEqual({
    subtotal: '€270',
    saving: '€40.50',
    total: '€229.50',
  });
  const message = ids.join('\n') + '\n' + total().total;
  expect(
    new URL(whatsapp('000000000', message)!).searchParams.get('text'),
  ).toBe(message);
  ids.pop();
  amounts.pop();
  expect(total()).toEqual({ subtotal: '€220', saving: null, total: '€220' });
});

it.each([
  'water-activities',
  'quad-bike-safari',
  'arabian-night-safari',
  'desert-horse-riding',
  'horse-riding-by-sea-nabq',
  'spa-turkish-bath',
])('inherits the chosen adult option for %s', (slug) => {
  const t = tour(slug);
  for (const row of t.prices.filter((p) => p.unit === 'person')) {
    const result = estimateTrip(t, 1, 1, 'group', row.id, 1, [9]);
    if (row.amount_eur === null) expect(result.onRequest).toBe(true);
    else expect(result.amount).toBe(2 * row.amount_eur);
  }
});
it.each(['camping-nabq', 'cairo-plane-2-days-private'])(
  'requests a child quote for %s',
  (slug) => {
    const t = tour(slug);
    expect(estimateTrip(t, 1, 1, 'group', '0', 1, [9]).onRequest).toBe(true);
    if (slug === 'cairo-plane-2-days-private')
      expect(group(slug, 10)).toBe(900);
  },
);
