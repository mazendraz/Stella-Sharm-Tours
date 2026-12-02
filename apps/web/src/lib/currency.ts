import { headers } from 'next/headers';
import {
  isDisplayCurrency,
  priceDisplay,
  type DisplayCurrency,
  type PriceDisplay,
} from '@stella/shared/display-currency';
import { getSite } from './api';
/** Server components: the display currency the middleware chose. */
export async function getCurrency(): Promise<DisplayCurrency> {
  const value = (await headers()).get('x-stella-currency');
  return isDisplayCurrency(value) ? value : 'EUR';
}
/** The display currency with today's euro rate (euros when none is known). */
export async function getPriceDisplay(locale: string): Promise<PriceDisplay> {
  const currency = await getCurrency();
  if (currency === 'EUR') return priceDisplay('EUR', null);
  const site = await getSite(locale).catch(() => null);
  return priceDisplay(currency, site?.exchange_rates);
}
