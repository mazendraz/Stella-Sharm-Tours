import { describe, expect, it } from 'vitest';
import { createCatalogCache } from './catalog-cache';

const deferred = <T>() => {
  let resolve!: (value: T) => void, reject!: (error: unknown) => void;
  const promise = new Promise<T>((a, b) => ((resolve = a), (reject = b)));
  return { promise, resolve, reject };
};

describe('catalog cache (audit 2026-12 CAP-02)', () => {
  it('is bypassed until the change listener is connected', async () => {
    const cache = createCatalogCache();
    let loads = 0;
    const load = async () => ++loads;
    await cache.get('en', load);
    await cache.get('en', load);
    expect(loads).toBe(2);
    cache.setActive(true);
    await cache.get('en', load);
    await cache.get('en', load);
    expect(loads).toBe(3);
    cache.setActive(false);
    await cache.get('en', load);
    expect(loads).toBe(4);
  });
  it('builds once per key and window, then again after the TTL', async () => {
    let time = 0;
    const cache = createCatalogCache({ ttlMs: 1000, now: () => time });
    cache.setActive(true);
    let loads = 0;
    const load = async () => ++loads;
    const results = await Promise.all(
      Array.from({ length: 50 }, () => cache.get('en|2026-12-10', load)),
    );
    expect(new Set(results)).toEqual(new Set([1]));
    await cache.get('it|2026-12-10', load);
    expect(loads).toBe(2);
    time = 1001;
    expect(await cache.get('en|2026-12-10', load)).toBe(3);
    expect(cache.stats.hits).toBe(49);
  });
  it('clears on change and never keeps a build that overlapped the change', async () => {
    const cache = createCatalogCache();
    cache.setActive(true);
    const slow = deferred<string>();
    const first = cache.get('en', () => slow.promise);
    cache.clear(); // a price changed while the old build was running
    const fresh = await cache.get('en', async () => 'new');
    slow.resolve('old');
    expect(await first).toBe('old');
    expect(fresh).toBe('new');
    expect(await cache.get('en', async () => 'unexpected')).toBe('new');
    cache.clear();
    expect(await cache.get('en', async () => 'after')).toBe('after');
  });
  it('stays bounded: drops expired entries and the oldest when full', async () => {
    let time = 0;
    const cache = createCatalogCache({
      ttlMs: 1000,
      now: () => time,
      maxEntries: 3,
    });
    cache.setActive(true);
    let loads = 0;
    const load = async () => ++loads;
    for (let i = 0; i < 100; i++) await cache.get('xx-' + i, load);
    expect(cache.stats.size).toBe(3);
    // The newest entries survive and are still served from the cache.
    expect(await cache.get('xx-99', load)).toBe(100);
    time = 1001; // everything expired: the next miss sweeps it all
    await cache.get('en', load);
    expect(cache.stats.size).toBe(1);
  });
  it('does not cache failures', async () => {
    const cache = createCatalogCache();
    cache.setActive(true);
    await expect(
      cache.get('en', async () => {
        throw new Error('database down');
      }),
    ).rejects.toThrow('database down');
    expect(await cache.get('en', async () => 'ok')).toBe('ok');
  });
});
