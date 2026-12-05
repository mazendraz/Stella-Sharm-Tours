import { describe, expect, it } from 'vitest';
import { inspectMediaUpload } from './media-upload-preview';

describe('media upload review', () => {
  it('detects an empty or oversized image before upload', () => {
    expect(
      inspectMediaUpload({ name: 'hero.jpg', size: 0, type: 'image/jpeg' })
        .error,
    ).toBe('empty');
    expect(
      inspectMediaUpload({
        name: 'hero.jpg',
        size: 25 * 1024 * 1024 + 1,
        type: 'image/jpeg',
      }).error,
    ).toBe('size');
  });

  it('accepts supported media with an empty browser MIME and rejects unknown files', () => {
    expect(
      inspectMediaUpload({
        name: 'camera.MOV',
        size: 26 * 1024 * 1024,
        type: '',
      }),
    ).toEqual({ kind: 'video' });
    expect(
      inspectMediaUpload({
        name: 'untrusted.svg',
        size: 1024,
        type: 'image/svg+xml',
      }).error,
    ).toBe('type');
  });
});
