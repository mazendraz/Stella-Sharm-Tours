import { describe, expect, it } from 'vitest';
import { PHONE_CLIP_BUDGET_BYTES, videoMaxrateKbps } from './media';

const bytes = (kbps: number, seconds: number) => (kbps * 1000 * seconds) / 8;

describe('hero clip size budget (audit 2026-12)', () => {
  it('keeps the phone clip within ~1.4 MB for usual hero lengths', () => {
    for (const seconds of [6, 8, 10, 12, 15, 20, 25])
      expect(
        bytes(videoMaxrateKbps('mp4_v', seconds), seconds),
        seconds + ' s',
      ).toBeLessThanOrEqual(PHONE_CLIP_BUDGET_BYTES);
  });
  it('never exceeds the old ceiling and keeps a quality floor', () => {
    expect(videoMaxrateKbps('mp4_v', 4)).toBe(1500);
    expect(videoMaxrateKbps('mp4_v', 120)).toBe(400);
    expect(videoMaxrateKbps('mp4_h', 20)).toBe(1500);
  });
});
