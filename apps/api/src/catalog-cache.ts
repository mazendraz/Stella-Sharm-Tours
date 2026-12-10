import { sql } from 'drizzle-orm';
import type { Pool, PoolClient } from 'pg';
import type { Database } from '@stella/db';

/**
 * In-process cache for the public catalog (audit 2026-12 CAP-02 / PERF-01).
 *
 * Building the catalog runs about ten queries and a lot of JavaScript; every
 * public read used to rebuild it. Each entry lives at most `ttlMs`, and every
 * change clears it at once:
 * - admin writes in this process clear it and notify the other processes;
 * - the worker sends `pg_notify('stella_catalog')` before it asks the website
 *   to refresh (translations, exchange rates, publishing jobs);
 * - table triggers (migration 0025) notify on every other write to a
 *   catalog table, e.g. operator SQL, at commit;
 * - every API process LISTENs on that channel.
 * While the listener is not connected the cache is bypassed, so a lost
 * connection can never serve stale prices or withdrawn trips.
 */
export const catalogChannel = 'stella_catalog';

export type CatalogCache = ReturnType<typeof createCatalogCache>;

export function createCatalogCache({
  ttlMs = 30_000,
  now = Date.now,
  // One entry per live locale and Cairo day: 7 core locales plus a few auto
  // ones. The cap keeps memory bounded whatever keys callers pass.
  maxEntries = 64,
}: { ttlMs?: number; now?: () => number; maxEntries?: number } = {}) {
  const entries = new Map<
    string,
    { value: Promise<unknown>; expires: number }
  >();
  let active = false,
    generation = 0,
    hits = 0,
    misses = 0;
  return {
    get active() {
      return active;
    },
    get stats() {
      return { hits, misses, size: entries.size };
    },
    setActive(value: boolean) {
      active = value;
      generation++;
      entries.clear();
    },
    clear() {
      generation++;
      entries.clear();
    },
    async get<T>(key: string, load: () => Promise<T>): Promise<T> {
      if (!active) return load();
      const hit = entries.get(key);
      if (hit && hit.expires > now()) {
        hits++;
        return hit.value as Promise<T>;
      }
      misses++;
      // Expired entries are otherwise only replaced when their own key is
      // read again (e.g. yesterday's Cairo date never is): drop them, then
      // the oldest entries while the cache is full.
      const time = now();
      for (const [k, entry] of entries)
        if (entry.expires <= time) entries.delete(k);
      for (const k of entries.keys()) {
        if (entries.size < maxEntries) break;
        entries.delete(k);
      }
      const started = generation,
        value = load();
      entries.set(key, { value, expires: now() + ttlMs });
      const forget = () => {
        if (entries.get(key)?.value === value) entries.delete(key);
      };
      // A failed load is never cached; a load that overlapped a change may
      // hold old data, so it is dropped once it settles.
      value.then(() => {
        if (started !== generation) forget();
      }, forget);
      return value;
    },
  };
}

/** Tell every API process that public catalog data changed. */
export async function notifyCatalogChange(db: Pick<Database, 'execute'>) {
  await db.execute(sql`select pg_notify(${catalogChannel}, '')`);
}

/**
 * Keeps one pooled connection LISTENing for catalog changes and reconnects
 * after a failure. The cache is active only while the listener is connected.
 */
export function listenForCatalogChanges(
  pool: Pool,
  cache: CatalogCache,
  {
    onError = () => {},
    onChange = () => {},
    retryMs = 5_000,
  }: {
    onError?: (error: unknown) => void;
    /** Also runs on every change notice and after each (re)connect. */
    onChange?: () => void;
    retryMs?: number;
  } = {},
) {
  let client: PoolClient | undefined,
    stopped = false,
    timer: ReturnType<typeof setTimeout> | undefined;
  const fail = (error: unknown) => {
    cache.setActive(false);
    client?.release(true);
    client = undefined;
    onError(error);
    if (!stopped) timer = setTimeout(() => void connect(), retryMs);
  };
  const connect = async () => {
    try {
      const next = await pool.connect();
      client = next;
      next.on('notification', (message) => {
        if (message.channel === catalogChannel) {
          cache.clear();
          onChange();
        }
      });
      next.on('error', fail);
      await next.query(`LISTEN ${catalogChannel}`);
      if (stopped) return;
      // Changes made while we were not listening are unknown: start empty.
      cache.setActive(true);
      onChange();
    } catch (error) {
      fail(error);
    }
  };
  const ready = connect();
  return {
    ready,
    async stop() {
      stopped = true;
      if (timer) clearTimeout(timer);
      cache.setActive(false);
      const current = client;
      client = undefined;
      if (current) {
        await current.query('UNLISTEN *').catch(() => {});
        current.release();
      }
    },
  };
}
