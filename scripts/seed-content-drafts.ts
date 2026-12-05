// Inserts the first content drafts (data/content/guides-draft.json) as
// DRAFTS. Existing slugs are skipped, so it never overwrites staff edits and
// never publishes anything.
//
//   pnpm db:seed-content
//
// With --update-drafts, pages that already exist and are still DRAFTS get
// the file's title, summary and body (all seven languages). Published pages
// are never touched. Use it once after the file is replaced by owner-approved
// text (2026-12-05); it overwrites text typed into those drafts in the admin.
//
//   pnpm db:seed-content --update-drafts
import { readFile } from 'node:fs/promises';
import { connectDatabase } from '../packages/db/src/index';
import { contentPages } from '../packages/db/src/schema';
import { contentPageInput } from '../packages/shared/src/content';
import { verifiedFaqFile } from '../packages/shared/src/faq-verified';

const url = process.env.MIGRATION_DATABASE_URL ?? process.env.DATABASE_URL;
if (!url) throw new Error('Set DATABASE_URL');

export async function seedContentDrafts(
  db: ReturnType<typeof connectDatabase>['db'],
  file = new URL('../data/content/guides-draft.json', import.meta.url),
  options: {
    updateDrafts?: ReturnType<typeof connectDatabase>['pool'];
  } = {},
) {
  const { pages } = JSON.parse(await readFile(file, 'utf8')) as {
    pages: unknown[];
  };
  // Re-verified FAQ answers whose home is one of these drafts (7 languages).
  const { items } = verifiedFaqFile.parse(
    JSON.parse(
      await readFile(
        new URL('../data/content/faq-verified.json', import.meta.url),
        'utf8',
      ),
    ),
  );
  const parsed = pages.map((p) => contentPageInput.parse(p));
  // drizzle-orm is not a root dependency, so no query operators here; the
  // table is small and only the slugs are read.
  const wanted = new Set(parsed.map((p) => p.slug));
  const existing = new Set(
    (await db.select({ slug: contentPages.slug }).from(contentPages))
      .map((r) => r.slug)
      .filter((slug) => wanted.has(slug)),
  );
  const fresh = parsed.filter((p) => !existing.has(p.slug));
  if (fresh.length)
    await db.insert(contentPages).values(
      fresh.map((p, sort) => ({
        slug: p.slug,
        kind: p.kind,
        category: p.category ?? null,
        title: p.title,
        summary: p.summary ?? null,
        body: p.body ?? null,
        relatedTrips: p.relatedTrips ?? [],
        relatedPages: p.relatedPages ?? [],
        faqs: [
          ...(p.faqs ?? []),
          ...items
            .filter((item) => item.home === p.slug)
            .map((item) => ({ q: item.q, a: item.a })),
        ],
        sort,
        status: 'draft' as const,
      })),
    );
  let updated = 0;
  if (options.updateDrafts)
    for (const p of parsed.filter((p) => existing.has(p.slug))) {
      const result = await options.updateDrafts.query(
        `update content_pages
            set title = $2, summary = $3, body = $4, updated_at = now()
          where slug = $1 and status = 'draft'`,
        [
          p.slug,
          JSON.stringify(p.title),
          p.summary ? JSON.stringify(p.summary) : null,
          p.body ? JSON.stringify(p.body) : null,
        ],
      );
      updated += result.rowCount ?? 0;
    }
  return {
    inserted: fresh.length,
    updated,
    skipped: existing.size - updated,
  };
}

if (
  import.meta.url === `file:///${process.argv[1]?.replace(/\\/g, '/')}` ||
  process.argv[1]?.endsWith('seed-content-drafts.ts')
) {
  const { db, pool } = connectDatabase(url);
  try {
    console.log(
      await seedContentDrafts(db, undefined, {
        updateDrafts: process.argv.includes('--update-drafts')
          ? pool
          : undefined,
      }),
    );
  } finally {
    await pool.end();
  }
}
