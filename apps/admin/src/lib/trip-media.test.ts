import { expect, it } from 'vitest';
import { tripMediaRows } from './trip-media';

it('saves the cover first, then videos, then the other photos', () => {
  expect(
    tripMediaRows({
      cover: 'cover',
      gallery: ['a', 'cover', 'b'],
      videos: ['clip-1', 'clip-2'],
    }),
  ).toEqual([
    { mediaId: 'cover', role: 'cover' },
    { mediaId: 'clip-1', role: 'video' },
    { mediaId: 'clip-2', role: 'video' },
    { mediaId: 'a', role: 'gallery' },
    { mediaId: 'b', role: 'gallery' },
  ]);
});
it('puts videos first when there is no cover', () => {
  expect(
    tripMediaRows({ cover: null, gallery: ['a'], videos: ['clip'] }),
  ).toEqual([
    { mediaId: 'clip', role: 'video' },
    { mediaId: 'a', role: 'gallery' },
  ]);
});
