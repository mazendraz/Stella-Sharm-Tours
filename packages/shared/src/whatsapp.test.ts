import { expect, it } from 'vitest';
import { whatsappNumberFor } from './whatsapp';

const contacts = {
  whatsapp_primary: '+201069012881',
  whatsapp_secondary: '+201008605904',
  whatsapp_italian: '+393534862103',
};

it('sends EN, FR, ES and DE visitors to the main line', () => {
  for (const locale of ['en', 'fr', 'es', 'de'])
    expect(whatsappNumberFor(locale, contacts)).toBe('+201069012881');
});

it('sends IT visitors to the Italian line', () => {
  for (const locale of ['it', 'IT', 'it-IT'])
    expect(whatsappNumberFor(locale, contacts)).toBe('+393534862103');
});

it('sends RU and TR visitors to the second line', () => {
  for (const locale of ['ru', 'tr', 'ru-RU', 'TR'])
    expect(whatsappNumberFor(locale, contacts)).toBe('+201008605904');
});

it('uses the main line for machine-translated languages', () => {
  for (const locale of ['ar', 'pl', 'zh', 'nl'])
    expect(whatsappNumberFor(locale, contacts)).toBe('+201069012881');
});

it('falls back to the second line, then the main line, for Italian', () => {
  for (const italian of [null, '', undefined])
    expect(
      whatsappNumberFor('it', { ...contacts, whatsapp_italian: italian }),
    ).toBe('+201008605904');
  expect(
    whatsappNumberFor('it', {
      whatsapp_primary: '+201069012881',
      whatsapp_secondary: null,
      whatsapp_italian: null,
    }),
  ).toBe('+201069012881');
});

it('falls back to the main line when the second line is empty', () => {
  for (const secondary of [null, '', undefined])
    expect(
      whatsappNumberFor('ru', { ...contacts, whatsapp_secondary: secondary }),
    ).toBe('+201069012881');
  expect(whatsappNumberFor('en', null)).toBeNull();
});

it('never uses the Italian line for other languages', () => {
  for (const locale of ['en', 'ru', 'tr', 'es'])
    expect(whatsappNumberFor(locale, contacts)).not.toBe('+393534862103');
});
