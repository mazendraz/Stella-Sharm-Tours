import { describe, expect, it } from 'vitest';
import { requestContacts, requestTravel } from './request-contact';

describe('request travel indicators', () => {
  const startDate = '2026-12-02';
  const items = [
    { id: 'first', dayIndex: 2 },
    { id: 'second', dayIndex: 4 },
  ];

  it('uses the actual trip days and the Cairo calendar', () => {
    const row = { id: 'request', startDate, status: 'new' };
    expect(requestTravel(row, items, new Date('2026-12-03T21:59:00Z'))).toEqual(
      {
        dates: ['2026-12-03', '2026-12-05'],
        past: false,
        overdue: false,
      },
    );
    expect(requestTravel(row, items, new Date('2026-12-03T22:00:00Z'))).toEqual(
      {
        dates: ['2026-12-03', '2026-12-05'],
        past: true,
        overdue: true,
      },
    );
  });

  it('labels past travel without flagging a completed request as overdue', () => {
    const row = { id: 'request', startDate, status: 'completed' };
    expect(requestTravel(row, [], new Date('2026-12-04T00:00:00Z'))).toEqual({
      dates: ['2026-12-02'],
      past: true,
      overdue: false,
    });
  });

  it('keeps undated requests clear of past-travel warnings', () => {
    expect(
      requestTravel({ id: 'request', status: 'contacted' }, items),
    ).toEqual({
      dates: [],
      past: false,
      overdue: false,
    });
  });
});

describe('request contact actions', () => {
  const row = {
    id: 'request',
    name: 'Luca',
    ref: 'ST-123',
    locale: 'it',
    phone: '+393491234567',
    email: 'luca+trip@example.test',
    startDate: '2026-12-02',
    tripItems: [{ id: 'trip', title: { en: 'Island', it: 'Isola' } }],
  };

  it('builds a localized and reviewable WhatsApp draft', () => {
    const contact = requestContacts(row);
    const whatsapp = new URL(contact.whatsapp!);
    expect(whatsapp.origin + whatsapp.pathname).toBe(
      'https://wa.me/393491234567',
    );
    expect(whatsapp.searchParams.get('text')).toContain('Ciao Luca');
    expect(whatsapp.searchParams.get('text')).toContain('Isola');
    expect(contact.call).toBe('tel:+393491234567');
    expect(contact.email).toBe('mailto:luca%2Btrip@example.test');
  });

  it('suppresses all contact links on anonymized data', () => {
    expect(requestContacts({ ...row, anonymizedAt: '2026-12-03' })).toEqual({
      whatsapp: null,
      call: null,
      email: null,
    });
  });

  it('keeps mailto query characters in the address', () => {
    expect(
      requestContacts({ ...row, email: 'trip?day@example.test' }).email,
    ).toBe('mailto:trip%3Fday@example.test');
  });
});
