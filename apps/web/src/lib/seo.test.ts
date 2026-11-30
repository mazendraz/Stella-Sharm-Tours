import { expect, it, vi } from 'vitest';
import { locales } from '@stella/shared';
import { getSite } from './api';
import { metadataFor } from './seo';

vi.mock('./api', () => ({ getSite: vi.fn() }));
vi.mock('./env', () => ({ siteOrigin: 'https://example.test' }));

it('keeps core pages indexable during a settings outage and protects auto locales', async () => {
  vi.mocked(getSite).mockRejectedValue(new Error('temporarily unavailable'));
  for (const locale of locales) {
    const metadata = await metadataFor(locale, '/faq');
    expect(metadata.robots).toMatchObject({ index: true, follow: true });
    expect(metadata.alternates?.languages).toHaveProperty(
      locale,
      'https://example.test/' + locale + '/faq',
    );
  }
  expect((await metadataFor('ar', '/faq')).robots).toMatchObject({
    index: false,
    follow: true,
  });
});
