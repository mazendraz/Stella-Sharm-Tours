// Writes the owner-approved trip page content (data/content/trip-content.json)
// into existing trips: description, "Not included" and "What to bring" items,
// the public "Good to know" notes, the search title and description and,
// for the VIP boats, the run days and times the owner gave. All seven core languages are written into the
// content columns, which take precedence over translation rows.
//
// Dry run by default: it prints what would change and writes nothing.
//
//   pnpm db:seed-trip-content            # dry run
//   pnpm db:seed-trip-content --apply    # write
//
// With --apply, each trip is updated in its own transaction. The previous
// values go into `revisions` and `audit_log` (user: none, action
// "content_import"), and the site is revalidated through the outbox like an
// admin save. Includes, optional extras, highlights, prices and the
// itinerary are never touched.
import { readFile } from 'node:fs/promises';
import { tripContentFile } from '../packages/shared/src/trip-content';
import type { TripContent } from '../packages/shared/src/trip-content';
import { connectDatabase } from '../packages/db/src/index';

export async function readTripContent(
  file = new URL('../data/content/trip-content.json', import.meta.url),
) {
  return tripContentFile.parse(JSON.parse(await readFile(file, 'utf8')));
}

type Pool = ReturnType<typeof connectDatabase>['pool'];

export async function seedTripContent(
  pool: Pool,
  content: TripContent,
  options: { apply?: boolean } = {},
) {
  const report: { slug: string; status: string; changes: string[] }[] = [];
  for (const t of content.trips) {
    const client = await pool.connect();
    try {
      await client.query('begin');
      const { rows } = await client.query(
        `select t.*, c.slug as collection_slug
           from trips t join collections c on c.id = t.collection_id
          where t.slug = $1 and t.archived_at is null
          for update of t`,
        [t.slug],
      );
      const trip = rows[0];
      if (!trip) {
        report.push({ slug: t.slug, status: 'missing', changes: [] });
        await client.query('rollback');
        continue;
      }
      const items = (
        await client.query(
          `select id, type, text, extra_price_eur, sort from trip_items
            where trip_id = $1 and type in ('exclude', 'bring')
            order by type, sort`,
          [trip.id],
        )
      ).rows;
      // jsonb stores object keys in its own order: compare canonically.
      const canonical = (v: unknown): unknown =>
        Array.isArray(v)
          ? v.map(canonical)
          : v && typeof v === 'object'
            ? Object.fromEntries(
                Object.entries(v)
                  .sort(([a], [b]) => a.localeCompare(b))
                  .map(([k, x]) => [k, canonical(x)]),
              )
            : v;
      const same = (a: unknown, b: unknown) =>
        JSON.stringify(canonical(a ?? null)) ===
        JSON.stringify(canonical(b ?? null));
      const changes: string[] = [];
      if (!same(trip.description, t.description)) changes.push('description');
      if (!same(trip.notes, t.notes)) changes.push('notes');
      for (const type of ['exclude', 'bring'] as const) {
        const wanted = type === 'exclude' ? t.excludes : t.bring;
        const now = items.filter((i) => i.type === type).map((i) => i.text);
        if (!same(now, wanted)) changes.push(type);
      }
      if (
        t.seo &&
        (!same(trip.seo_title, t.seo.title) ||
          !same(trip.seo_description, t.seo.description))
      )
        changes.push('seo');
      if (
        t.schedule &&
        (!same(trip.days_label, t.schedule.daysLabel) ||
          trip.departure_label !== t.schedule.departureLabel ||
          trip.return_label !== t.schedule.returnLabel)
      )
        changes.push('schedule');
      if (!changes.length || !options.apply) {
        report.push({
          slug: t.slug,
          status: changes.length ? 'would change' : 'unchanged',
          changes,
        });
        await client.query('rollback');
        continue;
      }
      const before = {
        description: trip.description,
        notes: trip.notes,
        daysLabel: trip.days_label,
        departureLabel: trip.departure_label,
        returnLabel: trip.return_label,
        seoTitle: trip.seo_title,
        seoDescription: trip.seo_description,
        items,
      };
      await client.query(
        `update trips
            set description = $2::jsonb, notes = $3::jsonb,
                days_label = coalesce($4::jsonb, days_label),
                departure_label = coalesce($5, departure_label),
                return_label = coalesce($6, return_label),
                seo_title = coalesce($7::jsonb, seo_title),
                seo_description = coalesce($8::jsonb, seo_description),
                updated_at = now()
          where id = $1`,
        [
          trip.id,
          JSON.stringify(t.description),
          JSON.stringify(t.notes),
          t.schedule ? JSON.stringify(t.schedule.daysLabel) : null,
          t.schedule?.departureLabel ?? null,
          t.schedule?.returnLabel ?? null,
          t.seo ? JSON.stringify(t.seo.title) : null,
          t.seo ? JSON.stringify(t.seo.description) : null,
        ],
      );
      await client.query(
        `delete from trip_items where trip_id = $1 and type in ('exclude', 'bring')`,
        [trip.id],
      );
      for (const [type, list] of [
        ['exclude', t.excludes],
        ['bring', t.bring],
      ] as const)
        for (const [sort, text] of list.entries())
          await client.query(
            `insert into trip_items (trip_id, type, text, sort)
             values ($1, $2, $3::jsonb, $4)`,
            [trip.id, type, JSON.stringify(text), sort],
          );
      const after = {
        description: t.description,
        notes: t.notes,
        excludes: t.excludes,
        bring: t.bring,
        ...(t.seo ? { seo: t.seo } : {}),
        ...(t.schedule ?? {}),
      };
      await client.query(
        `insert into revisions (entity, entity_id, snapshot) values ('trip', $1, $2::jsonb)`,
        [
          trip.id,
          JSON.stringify({ section: 'content_import', values: before }),
        ],
      );
      await client.query(
        `insert into audit_log (action, entity, entity_id, before, after)
         values ('content_import', 'trip', $1, $2::jsonb, $3::jsonb)`,
        [trip.id, JSON.stringify(before), JSON.stringify(after)],
      );
      await client.query(
        `insert into outbox (name, data) values ('revalidate.web', $1::jsonb)`,
        [
          JSON.stringify({
            tags: [
              'site',
              'collections',
              'trip:' + trip.slug,
              'collection:' + trip.collection_slug,
            ],
          }),
        ],
      );
      await client.query('commit');
      report.push({ slug: t.slug, status: 'updated', changes });
    } catch (error) {
      await client.query('rollback');
      throw error;
    } finally {
      client.release();
    }
  }
  return report;
}

if (
  import.meta.url === `file:///${process.argv[1]?.replace(/\\/g, '/')}` ||
  process.argv[1]?.endsWith('seed-trip-content.ts')
) {
  const url = process.env.MIGRATION_DATABASE_URL ?? process.env.DATABASE_URL;
  if (!url) throw new Error('Set DATABASE_URL');
  const apply = process.argv.includes('--apply');
  const { pool } = connectDatabase(url);
  try {
    const report = await seedTripContent(pool, await readTripContent(), {
      apply,
    });
    for (const r of report)
      console.log(
        r.status.padEnd(12),
        r.slug,
        r.changes.length ? '(' + r.changes.join(', ') + ')' : '',
      );
    if (!apply)
      console.log('\nDry run: nothing written. Add --apply to write.');
  } finally {
    await pool.end();
  }
}
