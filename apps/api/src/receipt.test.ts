import { it, expect } from 'vitest';
import { receiptMessage } from './receipt';
const request = {
  id: 'abc',
  ref: 'STL-TEST',
  email: 'visitor@example.org',
  start_date: '2027-01-01',
  adults: 2,
  children: 0,
  notes: 'PRIVATE',
  phone: 'PRIVATE',
};
const from = 'info@stellasharmtours.com';
it('isolates guest mail and localizes all seven receipts', () => {
  const subjects = new Set();
  for (const locale of ['en', 'it', 'es', 'fr', 'de', 'ru', 'tr']) {
    const m = receiptMessage(from, locale, request, [
      { en: 'Tour', it: 'Gita' },
    ])!;
    expect(m.to).toBe(request.email);
    expect(m.from).toContain(from);
    expect(m.text).toContain(locale === 'it' ? 'Gita' : 'Tour');
    expect(m.text).toContain(request.start_date);
    expect(m.subject).toContain(request.ref);
    expect(JSON.stringify(m)).not.toContain('PRIVATE');
    subjects.add(m.subject);
  }
  expect(subjects.size).toBe(7);
  expect(receiptMessage(from, 'ar', request, [])?.text).toContain('pending');
});
it('skips absent or unsafe recipients', () => {
  for (const email of [
    null,
    '',
    'a@example.org,b@example.org',
    'a@example.org\r\nBcc: b@example.org',
  ])
    expect(
      receiptMessage(from, 'en', { ...request, email }, []),
    ).toBeUndefined();
});
