import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { whatsapp } from './links';
import { telegram } from './telegram';
it.each(['en', 'ru', 'it', 'de', 'es', 'tr', 'fr'])(
  'preserves the %s transfer enquiry',
  (locale) => {
    const messages = JSON.parse(
      readFileSync(
        new URL('../../messages/' + locale + '.json', import.meta.url),
        'utf8',
      ),
    );
    const text = messages.transferMessage;
    expect(
      text.split('\n').filter((s: string) => s.endsWith(': ')),
    ).toHaveLength(6);
    expect(
      new URL(whatsapp('+201000000000', text)!).searchParams.get('text'),
    ).toBe(text);
    const tg = telegram(locale, text);
    if (locale === 'ru' || locale === 'en')
      expect(new URL(tg!).searchParams.get('text')).toBe(text);
    else expect(tg).toBeNull();
  },
);
