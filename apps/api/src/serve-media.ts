import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { Readable } from 'node:stream';
import { and, eq, isNull, ne } from 'drizzle-orm';
import type { Database } from '@stella/db';
import { media, publicMediaRenditions } from '@stella/db/schema';
import { inside } from './media';
// Public renditions are content-addressed (media.ts storage key), so a URL never
// changes bytes and browsers may keep them for a year (audit 2026-12 PERF-03,
// replacing the one-hour policy of 2026-12-05). A rights withdrawal stops the
// server at once; a copy a visitor already downloaded stays in their browser.
export const PUBLIC_MEDIA_CACHE_CONTROL = 'public, max-age=31536000, immutable';
export const processedPath =
  /^[a-f0-9]{2}\/[a-f0-9]{64}\/(?:(?:160|480|768|1200|1920)\.(?:jpg|webp|avif)|poster\.(?:jpg|avif)|mp4_[vhf]\.mp4)$/;
export async function publicRenditionAllowed(db: Database, storageKey: string) {
  if (!/^[a-f0-9]{2}\/[a-f0-9]{64}$/.test(storageKey)) return false;
  const [match] = await db
    .select({ key: publicMediaRenditions.storageKey })
    .from(publicMediaRenditions)
    .innerJoin(media, eq(media.id, publicMediaRenditions.mediaId))
    .where(
      and(
        eq(publicMediaRenditions.storageKey, storageKey),
        ne(media.rightsStatus, 'unknown'),
        isNull(media.archivedAt),
      ),
    );
  return !!match;
}

/**
 * Caches publicRenditionAllowed decisions so that media traffic (every image,
 * revalidation and video range request goes through Caddy's forward_auth)
 * costs at most one query per key per TTL (audit INF-03). The API clears the
 * cache after every admin write, so withdrawals made in the dashboard apply at
 * once. Changes made by other processes (seed and sync scripts) apply within
 * the TTL.
 */
export function createMediaAccess(
  db: Database,
  options: { ttlMs?: number; maxEntries?: number } = {},
) {
  const ttlMs = options.ttlMs ?? 10000,
    maxEntries = options.maxEntries ?? 5000;
  const cache = new Map<string, { allowed: boolean; until: number }>();
  return {
    async allowed(storageKey: string) {
      if (!/^[a-f0-9]{2}\/[a-f0-9]{64}$/.test(storageKey)) return false;
      const now = Date.now(),
        hit = cache.get(storageKey);
      if (hit && hit.until > now) return hit.allowed;
      const allowed = await publicRenditionAllowed(db, storageKey);
      cache.delete(storageKey);
      if (cache.size >= maxEntries)
        cache.delete(cache.keys().next().value as string);
      cache.set(storageKey, { allowed, until: now + ttlMs });
      return allowed;
    },
    clear() {
      cache.clear();
    },
  };
}

export async function serveProcessed(
  root: string,
  path: string,
  range: string | undefined,
  accept: string,
  publicAsset: boolean,
): Promise<Response> {
  if (!processedPath.test(path)) return new Response(null, { status: 404 });
  let selected = path;
  if (publicAsset && path.endsWith('.jpg')) {
    const accepted = accept
      .split(',')
      .map((part) => part.trim())
      .filter((part) => !/(?:^|;)\s*q=0(?:\.0*)?(?:;|$)/.test(part));
    for (const format of ['avif', 'webp'].filter((ext) =>
      accepted.some((part) => part.split(';')[0] === 'image/' + ext),
    )) {
      const candidate = path.replace(/\.jpg$/, '.' + format);
      try {
        if ((await stat(inside(root, candidate))).isFile()) {
          selected = candidate;
          break;
        }
      } catch {
        /* JPEG remains available. */
      }
    }
  }
  const target = inside(root, selected);
  let info;
  try {
    info = await stat(target);
  } catch {
    return new Response(null, { status: 404 });
  }
  if (!info.isFile()) return new Response(null, { status: 404 });
  let start = 0,
    end = info.size - 1,
    status = 200;
  if (range) {
    const match = /^bytes=(\d*)-(\d*)$/.exec(range);
    if (!match || (!match[1] && !match[2]))
      return new Response(null, {
        status: 416,
        headers: { 'Content-Range': `bytes */${info.size}` },
      });
    start = match[1]
      ? Number(match[1])
      : Math.max(0, info.size - Number(match[2]));
    end = match[1] && match[2] ? Math.min(end, Number(match[2])) : end;
    if (
      !Number.isSafeInteger(start) ||
      !Number.isSafeInteger(end) ||
      start > end ||
      start >= info.size
    )
      return new Response(null, {
        status: 416,
        headers: { 'Content-Range': `bytes */${info.size}` },
      });
    status = 206;
  }
  const type = selected.endsWith('.mp4')
    ? 'video/mp4'
    : selected.endsWith('.avif')
      ? 'image/avif'
      : selected.endsWith('.webp')
        ? 'image/webp'
        : 'image/jpeg';
  const headers: Record<string, string> = {
    'Content-Type': type,
    'Content-Length': String(end - start + 1),
    'Accept-Ranges': 'bytes',
    'Cache-Control': publicAsset
      ? PUBLIC_MEDIA_CACHE_CONTROL
      : 'private, no-store',
    'X-Content-Type-Options': 'nosniff',
    'Cross-Origin-Resource-Policy': publicAsset ? 'cross-origin' : 'same-site',
  };
  if (publicAsset && path.endsWith('.jpg')) headers.Vary = 'Accept';
  if (status === 206)
    headers['Content-Range'] = `bytes ${start}-${end}/${info.size}`;
  return new Response(
    Readable.toWeb(createReadStream(target, { start, end })) as ReadableStream,
    { status, headers },
  );
}
