/**
 * Display currency. Prices are stored once, in euros. Pounds and dollars are
 * converted at the European Central Bank's daily reference rate and rounded
 * up to a whole unit (owner, 2026-12-02): €35 at 1.08 shows as $38. Until a
 * rate is known (or when the last one is too old) the page shows euros, so a
 * euro amount is never shown with a foreign sign.
 *
 * - English pages follow the device's region from the browser's own
 *   `navigator.languages` (the single source since pages are static; the
 *   request header is not used): en-GB → GBP, en-US → USD, any other
 *   English → EUR. The booking request sends the currency the visitor saw.
 * - Russian and Turkish pages show USD (owner, 2026-11-29).
 * - Every other language (core and machine-translated) shows EUR.
 *
 * A booking request stores the currency and the rate the customer saw, so
 * staff quote the same amount back.
 */
export const displayCurrencies = ['EUR', 'GBP', 'USD'] as const;
export type DisplayCurrency = (typeof displayCurrencies)[number];

export const isDisplayCurrency = (value: unknown): value is DisplayCurrency =>
  typeof value === 'string' &&
  (displayCurrencies as readonly string[]).includes(value);

/** Languages whose visitors see dollars whatever their region. */
const usdLanguages = new Set(['ru', 'tr']);

const englishRegions: Record<string, DisplayCurrency> = {
  GB: 'GBP',
  UK: 'GBP',
  US: 'USD',
};

export function displayCurrencyFor(
  locale: string,
  acceptLanguage: string | null | undefined,
): DisplayCurrency {
  const language = locale.toLowerCase().split('-')[0] ?? '';
  if (usdLanguages.has(language)) return 'USD';
  if (language !== 'en') return 'EUR';
  // The visitor's most preferred English variant decides (q-values honoured).
  const english = (acceptLanguage ?? '')
    .slice(0, 1000)
    .split(',')
    .map((part, index) => {
      const [tag = '', ...params] = part.trim().split(';');
      const q = params.map((p) => p.trim()).find((p) => p.startsWith('q='));
      const quality = q ? Number(q.slice(2)) : 1;
      return {
        tag: tag.trim(),
        quality: Number.isFinite(quality) ? quality : 0,
        index,
      };
    })
    .filter((p) => p.quality > 0 && p.tag.toLowerCase().split('-')[0] === 'en')
    .sort((a, b) => b.quality - a.quality || a.index - b.index)
    .find((p) => p.tag.includes('-'));
  const region = english?.tag.split('-').at(-1)?.toUpperCase() ?? '';
  return englishRegions[region] ?? 'EUR';
}

/** Euro reference rates: how many dollars and pounds one euro buys. */
export type ExchangeRates = { USD: number; GBP: number; date: string };
/** The currency a page shows and the euro rate that converts into it. */
export type PriceDisplay = { currency: DisplayCurrency; rate: number };
export const euroDisplay: PriceDisplay = { currency: 'EUR', rate: 1 };

// Wide sanity bounds: a rate outside them is a parsing or source error.
const rateBounds: Record<'USD' | 'GBP', readonly [number, number]> = {
  USD: [0.5, 2.5],
  GBP: [0.4, 1.5],
};
/** Rates older than this are not used; prices fall back to euros. */
export const exchangeRateMaxAgeDays = 10;

const isRate = (code: 'USD' | 'GBP', value: unknown): value is number =>
  typeof value === 'number' &&
  Number.isFinite(value) &&
  value >= rateBounds[code][0] &&
  value <= rateBounds[code][1];

/**
 * The stored `exchange_rates` setting, or null when it is missing, malformed
 * or older than `exchangeRateMaxAgeDays` on `now`.
 */
export function usableExchangeRates(
  value: unknown,
  now: Date = new Date(),
): ExchangeRates | null {
  if (!value || typeof value !== 'object') return null;
  const { USD, GBP, date } = value as Record<string, unknown>;
  if (!isRate('USD', USD) || !isRate('GBP', GBP)) return null;
  if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date))
    return null;
  const day = Date.parse(date + 'T00:00:00Z');
  if (!Number.isFinite(day)) return null;
  const age = (now.getTime() - day) / 86_400_000;
  if (age < -1 || age > exchangeRateMaxAgeDays) return null;
  return { USD, GBP, date };
}

/** EUR when no usable rate exists for the requested currency. */
export function priceDisplay(
  currency: DisplayCurrency,
  rates: ExchangeRates | null | undefined,
): PriceDisplay {
  if (currency === 'EUR' || !rates) return euroDisplay;
  return { currency, rate: rates[currency] };
}

/** A euro amount in the display currency, rounded up to a whole unit. */
export function convertFromEur(amount: number, display: PriceDisplay) {
  if (display.currency === 'EUR' || display.rate === 1) return amount;
  // Round away float noise first (25 × 1.2 = 30.000000000000004 → 30).
  return Math.ceil(Number((amount * display.rate).toFixed(6)));
}

/**
 * A euro amount as a whole-unit price in the display currency:
 * 25 → "€25", or "$27" at a rate of 1.08. A bare currency code shows the
 * amount unconverted (euros, or a request that predates conversion).
 */
export function formatPrice(
  amount: number,
  locale: string,
  display: PriceDisplay | DisplayCurrency = 'EUR',
) {
  const resolved =
    typeof display === 'string' ? { currency: display, rate: 1 } : display;
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency: resolved.currency,
    maximumFractionDigits: 0,
  }).format(convertFromEur(amount, resolved));
}

/**
 * USD and GBP from the ECB daily reference file
 * (https://www.ecb.europa.eu/stats/eurofxref/eurofxref-daily.xml).
 * Throws when the file does not contain both sane rates and a date.
 */
export function parseEcbRates(xml: string): ExchangeRates {
  const text = xml.slice(0, 50_000);
  const date = /time=['"](\d{4}-\d{2}-\d{2})['"]/.exec(text)?.[1];
  const rate = (code: 'USD' | 'GBP') => {
    const match = new RegExp(
      `currency=['"]${code}['"]\\s+rate=['"]([0-9.]+)['"]`,
    ).exec(text);
    const value = match ? Number(match[1]) : NaN;
    if (!isRate(code, value)) throw new Error('ECB rate missing: ' + code);
    return value;
  };
  if (!date) throw new Error('ECB rate date missing');
  return { USD: rate('USD'), GBP: rate('GBP'), date };
}
