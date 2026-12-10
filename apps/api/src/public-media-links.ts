import {
  lstat,
  mkdir,
  readdir,
  readlink,
  symlink,
  unlink,
} from 'node:fs/promises';
import { join } from 'node:path';
import { and, isNull, ne, eq } from 'drizzle-orm';
import type { Database } from '@stella/db';
import { media, publicMediaRenditions } from '@stella/db/schema';

/**
 * Published media as plain files (audit 2026-12 PERF-03).
 *
 * Caddy used to ask the API (forward_auth) before every image and video
 * request. Now the API keeps `MEDIA_ROOT/public/<aa>/<key>` as a relative
 * symlink to `MEDIA_ROOT/<aa>/<key>` for every rendition that may be public,
 * and Caddy serves only from `MEDIA_ROOT/public`. Withdrawing rights or
 * archiving removes the link, so the next request is a 404, without the API
 * in the request path.
 */
export const PUBLIC_LINKS_DIR = 'public';
const shard = /^[a-f0-9]{2}$/,
  storageKey = /^[a-f0-9]{2}\/[a-f0-9]{64}$/;

export async function publicStorageKeys(db: Pick<Database, 'selectDistinct'>) {
  const rows = await db
    .selectDistinct({ key: publicMediaRenditions.storageKey })
    .from(publicMediaRenditions)
    .innerJoin(media, eq(media.id, publicMediaRenditions.mediaId))
    .where(and(ne(media.rightsStatus, 'unknown'), isNull(media.archivedAt)));
  return new Set(rows.map((r) => r.key).filter((key) => storageKey.test(key)));
}

async function exists(path: string) {
  try {
    return (await lstat(path)).isDirectory();
  } catch {
    return false;
  }
}

/** Makes the links match the database. Removals go first. */
export async function syncPublicMediaLinks(root: string, allowed: Set<string>) {
  const base = join(root, PUBLIC_LINKS_DIR);
  await mkdir(base, { recursive: true });
  const current = new Map<string, string>();
  for (const dir of await readdir(base)) {
    if (!shard.test(dir)) continue;
    for (const name of await readdir(join(base, dir)))
      current.set(dir + '/' + name, join(base, dir, name));
  }
  let removed = 0,
    added = 0;
  for (const [key, path] of current) {
    const info = await lstat(path);
    const target = info.isSymbolicLink() ? await readlink(path) : '';
    if (!allowed.has(key) || target !== join('..', '..', key)) {
      // Only links are ever created here; anything else is left alone.
      if (!info.isSymbolicLink()) continue;
      await unlink(path);
      current.delete(key);
      removed++;
    }
  }
  for (const key of allowed) {
    if (current.has(key) || !(await exists(join(root, key)))) continue;
    await mkdir(join(base, key.slice(0, 2)), { recursive: true });
    try {
      await symlink(join('..', '..', key), join(base, key));
      added++;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error;
    }
  }
  return { added, removed, published: allowed.size };
}

/** Runs syncs one after another, so two never race on the same folder. */
export function createPublicMediaSync(
  db: Pick<Database, 'selectDistinct'>,
  root: string,
) {
  let queue: Promise<unknown> = Promise.resolve();
  return () => {
    const run = queue.then(async () =>
      syncPublicMediaLinks(root, await publicStorageKeys(db)),
    );
    queue = run.catch(() => {});
    return run;
  };
}
