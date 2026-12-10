// Re-encodes published videos with the current encoder settings.
//   pnpm media:reprocess-videos               every published video
//   pnpm media:reprocess-videos --oversized   only videos whose phone clip
//                                             (mp4_v) is over the size budget
//
// It only queues `media.process` jobs; the worker encodes them one at a time
// and refreshes the website after each. Videos stay online while this runs:
// the old files keep working until the new ones replace them. Originals are
// only read: every re-encode starts again from the untouched uploaded file.
import { stat } from 'node:fs/promises';
import { resolve } from 'node:path';
import { connectDatabase } from '../packages/db/src/index';
import { PHONE_CLIP_BUDGET_BYTES } from '../apps/api/src/media';

const connectionString =
  process.env.MIGRATION_DATABASE_URL ?? process.env.DATABASE_URL;
if (!connectionString)
  throw new Error('Set MIGRATION_DATABASE_URL (or DATABASE_URL)');
const args = process.argv.slice(2);
if (args.some((a) => a !== '--oversized'))
  throw new Error('Usage: reprocess-videos.ts [--oversized]');
const oversizedOnly = args.includes('--oversized');

const { pool } = connectDatabase(connectionString);
try {
  const { rows } = await pool.query<{ id: string; mp4_v: string | null }>(
    `select id, variants->>'mp4_v' as mp4_v
     from media
     where kind = 'video'
       and archived_at is null
       and rights_status <> 'unknown'
       and sha256 is not null`,
  );
  let ids = rows.map((r) => r.id);
  if (oversizedOnly) {
    const root = process.env.MEDIA_ROOT;
    if (!root) throw new Error('Set MEDIA_ROOT to measure the phone clips');
    ids = [];
    for (const r of rows) {
      if (!r.mp4_v || !/^[a-f0-9]{2}\/[a-f0-9]{64}\/mp4_v\.mp4$/.test(r.mp4_v))
        continue;
      const size = await stat(resolve(root, r.mp4_v)).then(
        (s) => s.size,
        () => 0,
      );
      if (size > PHONE_CLIP_BUDGET_BYTES) {
        ids.push(r.id);
        console.log(`${r.id}: ${(size / 1048576).toFixed(2)} MB`);
      }
    }
  }
  const result = await pool.query(
    `insert into outbox (name, data)
     select 'media.process', jsonb_build_object('mediaId', id)
     from unnest($1::uuid[]) as id`,
    [ids],
  );
  console.log(`Queued ${result.rowCount ?? 0} videos for re-encoding.`);
} finally {
  await pool.end();
}
