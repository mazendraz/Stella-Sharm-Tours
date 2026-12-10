// ISR cache for the public pages (audit 2026-12 PERF-02).
//
// Next's own file-system cache with one change: a 404 render is stored only
// for an address that already has a cached page. Unpublishing a trip still
// replaces its cached page with the 404 (BUG-06), but a random unknown
// address is rendered and answered without being written to disk, so
// made-up URLs cannot fill the server's disk.
//
// Memory only (flushToDisk off): the web container's filesystem is read-only
// and, as for the data cache (tmpfs in docker-compose.prod.yml), a page cache
// must not outlive the process: tag invalidations are kept in memory only, so
// a persisted page could show a withdrawn trip again after a restart. Size:
// next.config.mjs cacheMaxMemorySize (least recently used pages drop out and
// are rendered again on their next visit).
import fileSystemCache from 'next/dist/server/lib/incremental-cache/file-system-cache.js';

const FileSystemCache = fileSystemCache.default ?? fileSystemCache;

export default class StellaCacheHandler extends FileSystemCache {
  constructor(ctx) {
    super({ ...ctx, flushToDisk: false });
  }
  async set(key, data, ctx) {
    if (data?.kind === 'APP_PAGE' && data.status === 404) {
      const existing = await super
        .get(key, {
          kind: 'APP_PAGE',
          isRoutePPREnabled: false,
          isFallback: false,
        })
        .catch(() => null);
      if (!existing?.value) return;
    }
    return super.set(key, data, ctx);
  }
}
