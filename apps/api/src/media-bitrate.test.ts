import { describe, expect, it } from 'vitest';
import {
  PHONE_CLIP_BUDGET_BYTES,
  videoMaxrateKbps,
  videoRenditionSize,
} from './media';

const bytes = (kbps: number, seconds: number) => (kbps * 1000 * seconds) / 8;

describe('phone clip size budget (audit 2026-12, raised 2026-12-30)', () => {
  it('allows 3 MB, about 1130 kbit/s for a 20 s clip', () => {
    expect(PHONE_CLIP_BUDGET_BYTES).toBe(3 * 1024 * 1024);
    expect(videoMaxrateKbps('mp4_v', 20)).toBe(1132);
  });
  it('keeps the phone clip within the budget for every accepted length', () => {
    for (const seconds of [6, 8, 10, 12, 15, 20, 25])
      expect(
        bytes(videoMaxrateKbps('mp4_v', seconds), seconds),
        seconds + ' s',
      ).toBeLessThanOrEqual(PHONE_CLIP_BUDGET_BYTES);
  });
  it('keeps the phone ceiling and floor, and a higher desktop ceiling', () => {
    expect(videoMaxrateKbps('mp4_v', 4)).toBe(1500);
    expect(videoMaxrateKbps('mp4_v', 120)).toBe(400);
    expect(videoMaxrateKbps('mp4_h', 20)).toBe(2500);
    expect(videoMaxrateKbps('mp4_f', 20)).toBe(5000);
  });
});

describe('rendition size', () => {
  it('uses the full target for sources that are large enough', () => {
    for (const [w, h] of [
      [3840, 2160],
      [2160, 3840],
      [1280, 1280],
    ] as const) {
      expect(videoRenditionSize('mp4_v', w, h)).toEqual({
        width: 720,
        height: 1280,
      });
      expect(videoRenditionSize('mp4_h', w, h)).toEqual({
        width: 1280,
        height: 720,
      });
    }
  });
  it('never upscales a small source', () => {
    expect(videoRenditionSize('mp4_v', 854, 480)).toEqual({
      width: 270,
      height: 480,
    });
    expect(videoRenditionSize('mp4_h', 854, 480)).toEqual({
      width: 852,
      height: 480,
    });
    expect(videoRenditionSize('mp4_h', 720, 1280)).toEqual({
      width: 720,
      height: 404,
    });
  });
  it('keeps the whole frame for the full-screen file', () => {
    for (const [w, h, width, height] of [
      [3840, 2160, 1920, 1080],
      [2160, 3840, 1080, 1920],
      [720, 1280, 720, 1280],
      [854, 480, 854, 480],
      [1080, 1350, 1080, 1350],
      [2000, 2000, 1080, 1080],
    ] as const)
      expect(videoRenditionSize('mp4_f', w, h)).toEqual({ width, height });
  });
  it('keeps even sides, the aspect ratio and the source limits', () => {
    for (const variant of ['mp4_v', 'mp4_h'] as const)
      for (const [w, h] of [
        [161, 91],
        [480, 854],
        [640, 360],
        [853, 479],
        [1024, 576],
        [1080, 1080],
      ] as const) {
        const size = videoRenditionSize(variant, w, h);
        expect(size.width % 2 || size.height % 2).toBe(0);
        expect(size.width).toBeLessThanOrEqual(w);
        expect(size.height).toBeLessThanOrEqual(h);
        // Rounding to even sides may move each side by less than 2 px.
        const ratio = variant === 'mp4_v' ? 9 / 16 : 16 / 9;
        expect(Math.abs(size.width - size.height * ratio)).toBeLessThan(4);
      }
  });
});
