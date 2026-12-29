import { expect, it } from 'vitest';
import { whatsappNumberFor } from './whatsapp';

const contacts = {
  whatsapp_primary: '+201069012881',
  whatsapp_secondary: '+201008605904',
  whatsapp_italian: null,
};

it('sends FR, DE, ES and IT visitors to the main line', () => {
  for (const locale of ['fr', 'de', 'es', 'it', 'IT', 'it-IT'])
    expect(whatsappNumberFor(locale, contacts)).toBe('+201069012881');
});

it('sends EN, RU and TR visitors to the second line', () => {
  for (const locale of ['en', 'ru', 'tr', 'en-GB', 'ru-RU', 'TR'])
    expect(whatsappNumberFor(locale, contacts)).toBe('+201008605904');
});

it('uses the main line for machine-translated languages', () => {
  for (const locale of ['ar', 'pl', 'zh', 'nl'])
    expect(whatsappNumberFor(locale, contacts)).toBe('+201069012881');
});

it('falls back to the main line when the second line is empty', () => {
  for (const secondary of [null, '', undefined])
    expect(
      whatsappNumberFor('en', { ...contacts, whatsapp_secondary: secondary }),
    ).toBe('+201069012881');
  expect(whatsappNumberFor('en', null)).toBeNull();
});

it('uses an Italian line set by staff for Italian only', () => {
  const custom = { ...contacts, whatsapp_italian: '+390000000000' };
  expect(whatsappNumberFor('it', custom)).toBe('+390000000000');
  for (const locale of ['en', 'ru', 'tr', 'es'])
    expect(whatsappNumberFor(locale, custom)).not.toBe('+390000000000');
});
