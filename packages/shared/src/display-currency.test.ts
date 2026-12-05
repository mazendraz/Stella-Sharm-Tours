import { describe, expect, it } from 'vitest';
import {
  convertFromEur,
  displayCurrencyFor,
  formatPrice,
  isDisplayCurrency,
  parseEcbRates,
  priceDisplay,
  usableExchangeRates,
} from './display-currency';

describe('displayCurrencyFor', () => {
  it('follows the device region on English pages', () => {
    expect(displayCurrencyFor('en', 'en-GB,en;q=0.9')).toBe('GBP');
    expect(displayCurrencyFor('en', 'en-US,en;q=0.9')).toBe('USD');
    expect(displayCurrencyFor('en', 'en-us')).toBe('USD');
    expect(displayCurrencyFor('en', 'en-AU,en;q=0.9')).toBe('EUR');
    expect(displayCurrencyFor('en', 'en')).toBe('EUR');
    expect(displayCurrencyFor('en', null)).toBe('EUR');
  });

  it('uses the most preferred English variant', () => {
    expect(displayCurrencyFor('en', 'de-DE,en-GB;q=0.8,en-US;q=0.9')).toBe(
      'USD',
    );
    expect(displayCurrencyFor('en', 'it-IT,en-GB;q=0.5')).toBe('GBP');
    expect(displayCurrencyFor('en', 'en-US;q=0,en-GB;q=0.4')).toBe('GBP');
  });

  it('shows dollars on Russian and Turkish pages', () => {
    for (const locale of ['ru', 'tr', 'RU', 'tr-TR'])
      for (const accept of [null, 'en-GB,en-US', 'ru-RU', 'tr-TR'])
        expect(displayCurrencyFor(locale, accept)).toBe('USD');
  });

  it('shows euros on every other language', () => {
    for (const locale of ['it', 'es', 'fr', 'de', 'ar', 'pl'])
      expect(displayCurrencyFor(locale, 'en-GB,en-US')).toBe('EUR');
  });
});

const ecb = `<?xml version="1.0" encoding="UTF-8"?>
<gesmes:Envelope xmlns:gesmes="http://www.gesmes.org/xml/2002-08-01" xmlns="http://www.ecb.int/vocabulary/2002-08-01/eurofxref">
<Cube><Cube time='2026-12-01'>
<Cube currency='USD' rate='1.0812'/><Cube currency='JPY' rate='160.12'/>
<Cube currency='GBP' rate='0.8341'/></Cube></Cube></gesmes:Envelope>`;
const rates = { USD: 1.0812, GBP: 0.8341, date: '2026-12-01' };

describe('exchange rates', () => {
  it('reads USD and GBP from the ECB daily file', () => {
    expect(parseEcbRates(ecb)).toEqual(rates);
  });

  it('rejects a file without both rates or a date', () => {
    expect(() => parseEcbRates('<Cube/>')).toThrow();
    expect(() => parseEcbRates(ecb.replace("'GBP'", "'CHF'"))).toThrow();
    expect(() => parseEcbRates(ecb.replace('0.8341', '83.41'))).toThrow();
  });

  it('ignores missing, malformed and old rates', () => {
    const now = new Date('2026-12-02T12:00:00Z');
    expect(usableExchangeRates(rates, now)).toEqual(rates);
    expect(usableExchangeRates(null, now)).toBeNull();
    expect(usableExchangeRates({ ...rates, USD: '1.08' }, now)).toBeNull();
    expect(
      usableExchangeRates(rates, new Date('2026-12-20T12:00:00Z')),
    ).toBeNull();
  });

  it('converts and rounds up to a whole unit', () => {
    expect(convertFromEur(35, { currency: 'USD', rate: 1.0812 })).toBe(38);
    expect(convertFromEur(25, { currency: 'USD', rate: 1.2 })).toBe(30);
    expect(convertFromEur(35, { currency: 'EUR', rate: 1 })).toBe(35);
  });

  it('shows euros when no rate is known', () => {
    expect(priceDisplay('USD', null)).toEqual({ currency: 'EUR', rate: 1 });
    expect(priceDisplay('GBP', rates)).toEqual({
      currency: 'GBP',
      rate: 0.8341,
    });
  });
});

describe('formatPrice', () => {
  it('converts euros at the display rate', () => {
    expect(formatPrice(35, 'en', priceDisplay('USD', rates))).toBe('$38');
    expect(formatPrice(35, 'en', priceDisplay('GBP', rates))).toBe('£30');
    expect(formatPrice(35, 'en', priceDisplay('USD', null))).toBe('€35');
  });

  it('keeps the amount for a bare currency code', () => {
    expect(formatPrice(25, 'en', 'EUR')).toBe('€25');
    expect(formatPrice(25, 'en', 'GBP')).toBe('£25');
    expect(formatPrice(25, 'en', 'USD')).toBe('$25');
  });

  it('accepts only the three display currencies', () => {
    expect(isDisplayCurrency('GBP')).toBe(true);
    expect(isDisplayCurrency('EGP')).toBe(false);
    expect(isDisplayCurrency(undefined)).toBe(false);
  });
});

describe('staff estimate', () => {
  it('quotes the request in the currency the customer saw', async () => {
    const { bookingEstimate } = await import('./i18n/guests');
    expect(bookingEstimate(50, 0, 'en', 'GBP')).toBe('Estimated total: £50');
    expect(bookingEstimate(50, 0, 'en')).toBe('Estimated total: €50');
  });

  it('adds the euro price when the customer saw a converted amount', async () => {
    const { bookingEstimate } = await import('./i18n/guests');
    expect(bookingEstimate(35, 0, 'en', 'USD', 1.0812)).toBe(
      'Estimated total: $38 (€35)',
    );
    expect(bookingEstimate(null, 35, 'en', 'GBP', 0.8341)).toBe(
      'Subtotal for tours with prices: £30 (€35)\nEstimated total: On request',
    );
  });
});
