// Re-encodes every published video with the current encoder settings.
// Run once after the video encoder changes:  pnpm media:reprocess-videos
//
// It only queues `media.process` jobs; the worker encodes them one at a time
// and refreshes the website after each. Videos stay online while this runs:
// the old files keep working until the new ones replace them.
import { connectDatabase } from '../packages/db/src/index';

const connectionString =
  process.env.MIGRATION_DATABASE_URL ?? process.env.DATABASE_URL;
if (!connectionString)
  throw new Error('Set MIGRATION_DATABASE_URL (or DATABASE_URL)');

const { pool } = connectDatabase(connectionString);
try {
  const result = await pool.query(
    `insert into outbox (name, data)
     select 'media.process', jsonb_build_object('mediaId', id)
     from media
     where kind = 'video'
       and archived_at is null
       and rights_status <> 'unknown'
       and sha256 is not null`,
  );
  console.log(`Queued ${result.rowCount ?? 0} videos for re-encoding.`);
} finally {
  await pool.end();
}
