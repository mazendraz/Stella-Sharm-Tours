import { describe, expect, it } from 'vitest';
import { visitorLimits } from './rate-limits';

// Peak use per guest per minute, counted from the web client (rate-limits.ts).
const guestsPerAddress = 30;
const peakPerGuestPerMinute = { webProxy: 6, quote: 12, status: 3 };

describe('visitor limits for a shared hotel or carrier address', () => {
  it('lets 30 guests browse at their peak rate behind one address', () => {
    expect(guestsPerAddress * peakPerGuestPerMinute.webProxy).toBeLessThan(
      visitorLimits.webProxyPerMinute,
    );
    expect(guestsPerAddress * peakPerGuestPerMinute.status).toBeLessThan(
      visitorLimits.statusPerMinute,
    );
  });
  it('lets 10 of them fill the request sheet in the same minute', () => {
    expect(10 * peakPerGuestPerMinute.quote).toBeLessThanOrEqual(
      visitorLimits.quotePerMinute,
    );
  });
  it('lets 15 requests through per address in 10 minutes, still bounded', () => {
    expect(visitorLimits.requestsWindowSeconds).toBe(600);
    expect(visitorLimits.requestsPerWindow).toBeGreaterThanOrEqual(15);
    expect(visitorLimits.requestsPerWindow).toBeLessThanOrEqual(30);
  });
});
