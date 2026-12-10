import { describe, expect, it } from 'vitest';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { locales } from '@stella/shared';
import { loadMediaAlt } from './seed-data';

const root = new URL('../../../', import.meta.url);
const catalog = JSON.parse(
  readFileSync(new URL('data/catalog.json', root), 'utf8'),
) as {
  collections: Record<string, unknown>[];
  trips: {
    title: string;
    media?: { cover?: string; video?: string; gallery?: string[] };
  }[];
};
const file = JSON.parse(
  readFileSync(new URL('data/media-alt.json', root), 'utf8'),
) as { media: Record<string, { sha256: string }> };

describe('data/media-alt.json (audit 2026-12 content check)', () => {
  it('describes every listed file in all seven core languages', async () => {
    const alts = await loadMediaAlt(new URL('data/media-alt.json', root));
    expect(alts.size).toBeGreaterThan(0);
    for (const [path, alt] of alts)
      for (const locale of locales)
        expect(alt[locale]?.trim(), path + ' ' + locale).toBeTruthy();
  });
  it('pins each entry to the file it describes', () => {
    for (const [path, { sha256 }] of Object.entries(file.media))
      expect(
        createHash('sha256')
          .update(readFileSync(new URL(path, root)))
          .digest('hex'),
        path,
      ).toBe(sha256);
  });
  it('only lists files the catalog uses and never uses a trip title as alt', async () => {
    const used = new Set<string>();
    for (const c of catalog.collections)
      for (const key of ['cover', 'hero_video', 'hero_video_mobile'])
        if (typeof c[key] === 'string') used.add(c[key] as string);
    for (const t of catalog.trips)
      for (const path of [
        t.media?.cover,
        t.media?.video,
        ...(t.media?.gallery ?? []),
      ])
        if (path) used.add(path);
    const titles = new Set(catalog.trips.map((t) => t.title));
    for (const [path, alt] of await loadMediaAlt(
      new URL('data/media-alt.json', root),
    )) {
      expect(used.has(path), path).toBe(true);
      expect(titles.has(alt.en), path).toBe(false);
    }
  });
  it('gives the Ras Mohammed boat and bus trips different covers', () => {
    const cover = (slug: string) =>
      (
        catalog.trips as unknown as {
          slug: string;
          media?: { cover?: string };
        }[]
      ).find((t) => t.slug === slug)?.media?.cover;
    expect(cover('ras-mohammed-white-island-boat')).toBeTruthy();
    expect(cover('ras-mohammed-white-island-boat')).not.toBe(
      cover('ras-mohammed-bus'),
    );
  });
});
