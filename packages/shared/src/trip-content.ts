/**
 * Owner-approved trip page content (data/content/trip-content.json), written
 * into existing trips by scripts/seed-trip-content.ts. Every text has all
 * seven core languages.
 */
import { z } from 'zod';
import { locales } from './index';

const seven = z.strictObject(
  Object.fromEntries(
    locales.map((l) => [l, z.string().trim().min(1).max(20000)]),
  ) as Record<(typeof locales)[number], z.ZodString>,
);
export const tripContentFile = z.object({
  approvedOn: z.iso.date(),
  trips: z.array(
    z.strictObject({
      slug: z.string().regex(/^[a-z0-9-]{1,120}$/),
      description: seven,
      excludes: z.array(seven).max(30),
      bring: z.array(seven).max(30),
      notes: z.array(seven).max(20),
      seo: z
        .strictObject({
          title: seven.refine(
            (v) => Object.values(v).every((x) => x.length <= 60),
            'search title longer than 60 characters',
          ),
          description: seven.refine(
            (v) => Object.values(v).every((x) => x.length <= 158),
            'search description longer than 158 characters',
          ),
        })
        .optional(),
      schedule: z
        .strictObject({
          daysLabel: seven,
          departureLabel: z.string().max(100),
          returnLabel: z.string().max(100),
        })
        .optional(),
    }),
  ),
});
export type TripContent = z.infer<typeof tripContentFile>;
