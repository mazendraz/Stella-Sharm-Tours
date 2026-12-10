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
type CurrencyState = { current: PriceDisplay; options: PriceDisplay[] };
const Currency = createContext<CurrencyState>({
  current: euroDisplay,
  options: [euroDisplay],
});
/**
 * Currency and euro rate for every price. Pages are static (one HTML for every
 * visitor), so the server renders each language's default currency and the
 * browser applies the visitor's English region (en-GB → £, en-US → $) with the
 * same rule the server used to apply per request (audit 2026-12 PERF-02).
 * English pages carry every currency they can show (`options`) so PriceText
 * can reserve the widest one: the switch moves nothing (CLS 0).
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
  const english = locale.toLowerCase().split('-')[0] === 'en';
  const [options] = useState(() => {
    if (!english) return [currency];
    const all = (['EUR', 'GBP', 'USD'] as const).map((c) =>
      priceDisplay(c, rates),
    );
    return all.filter(
      (o, i) => all.findIndex((p) => p.currency === o.currency) === i,
    );
  });
  const [current, setCurrent] = useState(currency);
  useEffect(() => {
    const wanted = displayCurrencyFor(locale, navigator.languages.join(','));
    setCurrent(
      options.find((o) => o.currency === wanted) ?? priceDisplay(wanted, rates),
    );
  }, [locale, options, rates]);
  return (
    <Currency.Provider value={{ current, options }}>
      {children}
    </Currency.Provider>
  );
}
export const useCurrency = () => useContext(Currency).current;
/**
 * A price text in the visitor's currency, without layout shift: every currency
 * the page can show is rendered in the same grid cell (sized by the widest),
 * and only the current one is visible. One currency: plain text.
 */
export function PriceText({
  render,
}: {
  render: (currency: PriceDisplay) => string;
}) {
  const { current, options } = useContext(Currency);
  if (options.length < 2) return <>{render(current)}</>;
  return (
    <span className="price-swap">
      {options.map((o) => {
        const shown = o.currency === current.currency;
        return (
          <span
            key={o.currency}
            data-shown={shown || undefined}
            aria-hidden={shown ? undefined : true}
          >
            {render(o)}
          </span>
        );
      })}
    </span>
  );
}
