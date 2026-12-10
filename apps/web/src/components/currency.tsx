'use client';
import { createContext, useContext, type ReactNode } from 'react';
import {
  euroDisplay,
  type PriceDisplay,
} from '@stella/shared/display-currency';
const Currency = createContext<PriceDisplay>(euroDisplay);
/** Currency and euro rate for every price; chosen by the server per request. */
export function CurrencyProvider({
  currency,
  children,
}: {
  currency: PriceDisplay;
  children: ReactNode;
}) {
  return <Currency.Provider value={currency}>{children}</Currency.Provider>;
}
export const useCurrency = () => useContext(Currency);
