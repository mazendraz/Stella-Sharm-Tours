import type { priceRowSchema } from '@stella/shared/admin';
import type { z } from 'zod';
import { isDefaultChildPrice } from './catalog';
import { rows } from './content';

export type PriceRow = z.input<typeof priceRowSchema>;
export type QuickPriceRow = { key: string; price: PriceRow };

export function quickPriceRows(value: unknown, offerChild: boolean) {
  const persisted = rows(value);
  const primary =
    persisted.find((row) => row.unit !== 'child' && row.isPrimary) ??
    persisted.find((row) => row.unit !== 'child');
  const prices: QuickPriceRow[] = persisted.map((row) => ({
    key: row.id,
    price: {
      id: row.id,
      label: (row.label ?? null) as PriceRow['label'],
      unit: row.unit as PriceRow['unit'],
      amountEur: row.amountEur == null ? null : Number(row.amountEur),
      isPrimary: row.id === primary?.id,
      minQty: (row.minQty ?? null) as PriceRow['minQty'],
      maxQty: (row.maxQty ?? null) as PriceRow['maxQty'],
      validFrom: (row.validFrom ?? null) as PriceRow['validFrom'],
      validTo: (row.validTo ?? null) as PriceRow['validTo'],
    },
  }));
  if (!primary && prices.length < 30)
    prices.unshift({
      key: 'main',
      price: { label: null, unit: 'person', amountEur: null, isPrimary: true },
    });
  if (
    offerChild &&
    prices.length < 30 &&
    !prices.some(({ price }) => isDefaultChildPrice(price))
  )
    prices.push({
      key: 'child',
      price: {
        id: undefined,
        label: null,
        unit: 'child',
        amountEur: null,
        isPrimary: false,
        minQty: null,
        maxQty: null,
        validFrom: null,
        validTo: null,
      },
    });
  return prices;
}

export function priceAmount(draft: string): number | null | undefined {
  if (draft.trim() === '') return null;
  const amount = Number(draft);
  if (
    !Number.isFinite(amount) ||
    amount < 0 ||
    amount > 99999999 ||
    amount !== Number(amount.toFixed(2))
  )
    return undefined;
  return amount;
}

export function pricePayload(
  prices: QuickPriceRow[],
  drafts: Record<string, string>,
): PriceRow[] {
  return prices.flatMap(({ key, price }) => {
    const amount =
      drafts[key] === undefined ? price.amountEur : priceAmount(drafts[key]);
    if (key === 'child' && !price.id && amount == null) return [];
    return [{ ...price, amountEur: amount ?? null }];
  });
}
