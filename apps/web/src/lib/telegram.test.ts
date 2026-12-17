import { expect, it } from 'vitest';
import { telegram } from './telegram';
it('offers Telegram only in English and Russian, preserving the draft', () => {
  const draft = 'Заявка +20 & 15% #1\nTwo trips';
  for (const locale of ['en', 'ru']) {
    const url = new URL(telegram(locale, draft)!);
    expect(url.origin + url.pathname).toBe('https://t.me/+201008605904');
    expect(url.searchParams.get('text')).toBe(draft);
  }
  for (const locale of ['it', 'es', 'fr', 'de', 'tr', 'ar'])
    expect(telegram(locale, draft)).toBeNull();
});
