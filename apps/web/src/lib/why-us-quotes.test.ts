import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  googleListingUrl,
  googleRating,
  googleRatingAtCapture,
  guestQuotes,
  quotesFor,
} from './why-us-quotes';
import { officeMap } from './links';

type Source = {
  meta: {
    listingUrl: string;
    mapsUrl: string;
    ratingAtCapture: number;
    reviewCountAtCapture: number;
  };
  reviews: {
    externalId: string;
    author: string;
    rating: number;
    text: string;
  }[];
};
const source = JSON.parse(
  readFileSync(
    fileURLToPath(
      new URL('../../../../data/google-reviews.json', import.meta.url),
    ),
    'utf8',
  ),
) as Source;
const byId = new Map(source.reviews.map((r) => [r.externalId, r]));

describe('why-us guest quotes', () => {
  it('copies every quote verbatim from a real 5-star Google review', () => {
    for (const quotes of Object.values(guestQuotes)) {
      for (const q of quotes) {
        const review = byId.get(q.id);
        expect(review, q.author).toBeDefined();
        expect(q.text).toBe(review?.text);
        expect(q.author).toBe(review?.author);
        expect(review?.rating).toBe(5);
      }
    }
  });

  it('links to the Google place itself (by CID) from the source file', () => {
    expect(googleListingUrl).toBe(source.meta.mapsUrl);
    // Footer, contact page and Why Stella open the same selected place.
    expect(officeMap.url).toBe(source.meta.mapsUrl);
  });

  it('keeps the archived count separate from the owner update', () => {
    expect(googleRating.rating).toBe(source.meta.ratingAtCapture);
    expect(googleRatingAtCapture.count).toBe(source.meta.reviewCountAtCapture);
    expect(googleRating.count).toBe(700);
  });

  it('shows twelve quotes in every core language and Arabic, own language first', () => {
    for (const locale of ['en', 'it', 'es', 'fr', 'de', 'ru', 'tr', 'ar']) {
      const quotes = quotesFor(locale);
      expect(quotes, locale).toHaveLength(12);
      expect(quotes[0]?.lang, locale).toBe(locale);
      // English fills in only after the language's own reviews.
      const firstEnglish = quotes.findIndex((q) => q.lang === 'en');
      if (firstEnglish >= 0)
        expect(quotes.slice(firstEnglish).every((q) => q.lang === 'en')).toBe(
          true,
        );
    }
    expect(quotesFor('pl')).toBe(guestQuotes.en);
  });

  it('never repeats a review in the same language', () => {
    for (const [locale, quotes] of Object.entries(guestQuotes))
      expect(new Set(quotes.map((q) => q.id)).size, locale).toBe(quotes.length);
  });
});
