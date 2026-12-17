import {
  convertFromEur,
  type PriceDisplay,
} from '@stella/shared/display-currency';

export function offerKey(count: number) {
  return count >= 3
    ? 'unlocked'
    : count === 2
      ? 'addOne'
      : count === 1
        ? 'addTwo'
        : 'multiOffer';
}

// Apply the discount once to the displayed subtotal, preserving cents.
export function tripTotals(
  slugs: string[],
  amount: number,
  locale: string,
  currency: PriceDisplay,
) {
  const count = new Set(slugs).size;
  const cents = convertFromEur(amount, currency) * 100;
  const saving = count >= 3 ? Math.round((cents * 15) / 100) : 0;
  const format = (v: number) =>
    new Intl.NumberFormat(locale, {
      style: 'currency',
      currency: currency.currency,
      minimumFractionDigits: v % 100 === 0 ? 0 : 2,
      maximumFractionDigits: 2,
    }).format(v / 100);
  return {
    subtotal: format(cents),
    saving: saving ? format(saving) : null,
    total: format(cents - saving),
  };
}
