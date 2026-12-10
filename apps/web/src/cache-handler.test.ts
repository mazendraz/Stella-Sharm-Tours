import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import StellaCacheHandler from '../cache-handler.mjs';

const page = (status: number) => ({
  kind: 'APP_PAGE',
  html: '<p>' + status + '</p>',
  rscData: undefined,
  headers: {},
  postponed: undefined,
  status,
  segmentData: undefined,
});
type Cache = {
  flushToDisk: boolean;
  get(
    key: string,
    ctx: object,
  ): Promise<{ value?: { status?: number } } | null>;
  set(key: string, data: object, ctx: object): Promise<void>;
};
const ctx = { kind: 'APP_PAGE', isRoutePPREnabled: false, isFallback: false };

describe('page cache (audit 2026-12 PERF-02)', () => {
  const cache = new StellaCacheHandler({
    fs,
    dev: false,
    flushToDisk: true,
    serverDistDir: '/nonexistent-stella-test',
    maxMemoryCacheSize: 1024 * 1024,
    revalidatedTags: [],
  }) as unknown as Cache;
  it('never writes to disk', () => {
    expect(cache.flushToDisk).toBe(false);
  });
  it('does not store a 404 for an address that was never a page', async () => {
    await cache.set('/en/t/made-up-' + Date.now(), page(404), ctx);
    expect(await cache.get('/en/t/made-up-x', ctx)).toBeNull();
    const key = '/en/t/never-' + Date.now();
    await cache.set(key, page(404), ctx);
    expect(await cache.get(key, ctx)).toBeNull();
  });
  it('replaces a cached page with its 404 when it is withdrawn', async () => {
    const key = '/en/t/withdrawn-' + Date.now();
    await cache.set(key, page(200), ctx);
    expect((await cache.get(key, ctx))?.value?.status).toBe(200);
    await cache.set(key, page(404), ctx);
    expect((await cache.get(key, ctx))?.value?.status).toBe(404);
  });
});
