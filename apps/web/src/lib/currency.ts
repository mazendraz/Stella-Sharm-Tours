import {
  displayCurrencyFor,
  priceDisplay,
  type PriceDisplay,
} from '@stella/shared/display-currency';
import { getSite } from './api';
/**
 * Server components: a language's default display currency with today's euro
 * rate. Pages are static, so this is the same for every visitor (English: €);
 * the browser switches English visitors to £/$ (components/currency.tsx).
 * Structured data uses this, so it always matches the static HTML.
 */
export async function getPriceDisplay(locale: string): Promise<PriceDisplay> {
  const currency = displayCurrencyFor(locale, null);
  if (currency === 'EUR') return priceDisplay('EUR', null);
  const site = await getSite(locale).catch(() => null);
  return priceDisplay(currency, site?.exchange_rates);
}
