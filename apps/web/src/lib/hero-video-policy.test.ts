import { describe, expect, it } from 'vitest';
import { heroVideoAllowed, heroVideoBudget } from './hero-video-policy';

const base = { slideId: 'a', played: new Set<string>(), reducedMotion: false };

describe('hero video policy', () => {
  it('plays video on an ordinary connection', () => {
    expect(heroVideoAllowed(base)).toBe(true);
    expect(
      heroVideoAllowed({ ...base, connection: { effectiveType: '4g' } }),
    ).toBe(true);
  });
  it('never loads video for reduced motion, Save-Data or 2G', () => {
    expect(heroVideoAllowed({ ...base, reducedMotion: true })).toBe(false);
    expect(heroVideoAllowed({ ...base, connection: { saveData: true } })).toBe(
      false,
    );
    expect(
      heroVideoAllowed({ ...base, connection: { effectiveType: '2g' } }),
    ).toBe(false);
    expect(
      heroVideoAllowed({ ...base, connection: { effectiveType: 'slow-2g' } }),
    ).toBe(false);
  });
  it('loads at most the budget of different clips per page view', () => {
    const played = new Set(['a', 'b', 'c']);
    expect(heroVideoBudget).toBe(3);
    expect(heroVideoAllowed({ ...base, slideId: 'd', played })).toBe(false);
    // A clip already played replays from the browser cache.
    expect(heroVideoAllowed({ ...base, slideId: 'b', played })).toBe(true);
    expect(
      heroVideoAllowed({ ...base, slideId: 'c', played: new Set(['a', 'b']) }),
    ).toBe(true);
  });
});
