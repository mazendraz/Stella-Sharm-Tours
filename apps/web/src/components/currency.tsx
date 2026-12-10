'use client';
import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import { useLocale } from 'next-intl';
import {
  displayCurrencyFor,
  euroDisplay,
  priceDisplay,
  type ExchangeRates,
  type PriceDisplay,
} from '@stella/shared/display-currency';
const Currency = createContext<PriceDisplay>(euroDisplay);
/**
 * Currency and euro rate for every price. Pages are static (one HTML for every
 * visitor), so the server renders each language's default currency and the
 * browser applies the visitor's English region (en-GB → £, en-US → $) with the
 * same rule the server used to apply per request (audit 2026-12 PERF-02).
 */
export function CurrencyProvider({
  currency,
  rates,
  children,
}: {
  currency: PriceDisplay;
  rates?: ExchangeRates | null;
  children: ReactNode;
}) {
  const locale = useLocale();
  const [value, setValue] = useState(currency);
  useEffect(() => {
    const wanted = displayCurrencyFor(locale, navigator.languages.join(','));
    setValue(
      wanted === currency.currency ? currency : priceDisplay(wanted, rates),
    );
  }, [locale, currency, rates]);
  return <Currency.Provider value={value}>{children}</Currency.Provider>;
}
export const useCurrency = () => useContext(Currency);
