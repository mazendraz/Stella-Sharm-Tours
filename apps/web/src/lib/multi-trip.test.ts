import { describe, it, expect } from 'vitest';
import { euroDisplay } from '@stella/shared/display-currency';
import { offerKey, tripTotals } from './multi-trip';
describe('multi-trip quote', () => {
  it('tracks progress and removes the discount when a trip is removed', () => {
    const ids = ['a', 'b', 'c'];
    expect([0, 1, 2, 3, 4].map(offerKey)).toEqual([
      'multiOffer',
      'addTwo',
      'addOne',
      'unlocked',
      'unlocked',
    ]);
    const quote = () => tripTotals(ids, 150, 'en', euroDisplay);
    expect(quote()).toEqual({
      subtotal: '€150',
      saving: '€22.50',
      total: '€127.50',
    });
    ids.push('d');
    expect(quote().saving).toBe('€22.50');
    ids.splice(2, 2, 'a');
    expect(quote().saving).toBeNull();
  });
  it('respects display rates and on-request amounts across locales', () => {
    for (const locale of ['en', 'it', 'es', 'fr', 'de', 'ru', 'tr']) {
      const ids = ['a', 'b', 'c'];
      expect(tripTotals(ids, 0, locale, euroDisplay).saving).toBeNull();
      expect(
        tripTotals(ids, 100, locale, {
          ...euroDisplay,
          currency: 'USD',
          rate: 1.2,
        }).total,
      ).toContain('102');
    }
  });
});
