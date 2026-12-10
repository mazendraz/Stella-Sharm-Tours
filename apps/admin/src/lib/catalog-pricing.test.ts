import { describe, expect, it } from 'vitest';
import { priceAmount, pricePayload, quickPriceRows } from './catalog-pricing';

describe('quick price edits', () => {
  it('adds a child fare without rewriting seasonal and vehicle price metadata', () => {
    const current = [
      { id: 'adult', unit: 'person', amountEur: '55.00', isPrimary: true },
      {
        id: 'seasonal',
        unit: 'child',
        amountEur: '30.00',
        isPrimary: false,
        label: { en: 'Summer' },
        validFrom: '2026-06-01',
        validTo: '2026-08-31',
      },
      {
        id: 'vehicle',
        unit: 'car',
        amountEur: null,
        isPrimary: false,
        minQty: 1,
        maxQty: 4,
      },
    ];
    const draft = quickPriceRows(current, true);
    expect(draft.map((row) => row.key)).toEqual([
      'adult',
      'seasonal',
      'vehicle',
      'child',
    ]);
    expect(pricePayload(draft, { child: '0' })).toEqual([
      {
        id: 'adult',
        unit: 'person',
        amountEur: 55,
        isPrimary: true,
        label: null,
        validFrom: null,
        validTo: null,
        minQty: null,
        maxQty: null,
      },
      {
        id: 'seasonal',
        unit: 'child',
        amountEur: 30,
        isPrimary: false,
        label: { en: 'Summer' },
        validFrom: '2026-06-01',
        validTo: '2026-08-31',
        minQty: null,
        maxQty: null,
      },
      {
        id: 'vehicle',
        unit: 'car',
        amountEur: null,
        isPrimary: false,
        label: null,
        validFrom: null,
        validTo: null,
        minQty: 1,
        maxQty: 4,
      },
      {
        id: undefined,
        unit: 'child',
        amountEur: 0,
        isPrimary: false,
        label: null,
        validFrom: null,
        validTo: null,
        minQty: null,
        maxQty: null,
      },
    ]);
    expect(pricePayload(draft, { adult: '56' })).toHaveLength(3);
  });

  it('distinguishes same-as-adult from a zero-priced child fare', () => {
    const draft = quickPriceRows(
      [
        { id: 'adult', unit: 'person', amountEur: '55', isPrimary: true },
        { id: 'child', unit: 'child', amountEur: '0', isPrimary: false },
      ],
      true,
    );
    expect(pricePayload(draft, { child: '' }).at(-1)?.amountEur).toBeNull();
    expect(priceAmount('0')).toBe(0);
    expect(priceAmount('')).toBeNull();
    expect(priceAmount('-1')).toBeUndefined();
    expect(priceAmount('1.234')).toBeUndefined();
  });
});
