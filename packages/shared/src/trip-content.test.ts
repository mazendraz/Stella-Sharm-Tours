import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { tripContentFile } from './trip-content';

const file = tripContentFile.parse(
  JSON.parse(
    readFileSync(
      new URL('../../../data/content/trip-content.json', import.meta.url),
      'utf8',
    ),
  ),
);
const catalog = JSON.parse(
  readFileSync(new URL('../../../data/catalog.json', import.meta.url), 'utf8'),
) as { trips: { slug: string }[] };

// Digits as written, ignoring thousands separators and spacing.
const numbers = (text: string) =>
  (text.match(/\d[\d\s., ]*\d|\d/g) ?? [])
    .map((n) => n.replace(/[\s., ]/g, ''))
    .sort();

describe('owner-approved trip content', () => {
  it('covers every catalogue trip once, with all seven languages', () => {
    const slugs = file.trips.map((t) => t.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    expect([...slugs].sort()).toEqual(catalog.trips.map((t) => t.slug).sort());
  });
  it('keeps numbers, times and ages identical in every language', () => {
    for (const t of file.trips)
      for (const text of [t.description, ...t.excludes, ...t.bring, ...t.notes])
        for (const [locale, value] of Object.entries(text))
          expect(numbers(value), t.slug + ' ' + locale).toEqual(
            numbers(text.en),
          );
  });
  it('keeps the description paragraphs aligned across languages', () => {
    for (const t of file.trips)
      for (const value of Object.values(t.description))
        expect(value.split('\n\n').length).toBe(
          t.description.en.split('\n\n').length,
        );
  });
  it('has a search title and description for every trip, without prices', () => {
    for (const t of file.trips) {
      expect(t.seo, t.slug).toBeDefined();
      for (const v of [
        ...Object.values(t.seo!.title),
        ...Object.values(t.seo!.description),
      ])
        expect(v, t.slug).not.toMatch(/[€$£]/);
    }
  });
  it('never says a park, port or marina fee is paid on the day', () => {
    for (const t of file.trips)
      for (const text of [t.description, ...t.bring, ...t.notes])
        expect(text.en, t.slug).not.toMatch(
          /cash for fees|paid (locally|on the day)/i,
        );
  });
});
