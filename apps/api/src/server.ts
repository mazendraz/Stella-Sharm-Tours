import { serve } from '@hono/node-server';
import pino from 'pino';
import { reportOperationalError } from '@stella/shared/operational-errors';
import { summarizeError } from '@stella/shared/error-summary';

import { relative, resolve, isAbsolute } from 'node:path';
import { connectDatabase } from '@stella/db';
import { createApp } from './app';
import { createPublicMediaSync } from './public-media-links';
import { createCatalogCache, listenForCatalogChanges } from './catalog-cache';
import { reapplyErasures } from './privacy';
import { loadConfig } from './config';
const cfg = loadConfig();
const contains = (a: string, b: string) => {
  const rel = relative(resolve(a), resolve(b));
  return rel === '' || (!rel.startsWith('..') && !isAbsolute(rel));
};
if (
  contains(cfg.MEDIA_ROOT, cfg.ORIGINALS_ROOT) ||
  contains(cfg.ORIGINALS_ROOT, cfg.MEDIA_ROOT)
)
  throw new Error(
    'Public media and private originals must use separate storage trees',
  );
const logger = pino({ level: cfg.LOG_LEVEL }),
  { db, pool } = connectDatabase(cfg.DATABASE_URL),
  catalogCache = createCatalogCache(),
  // Published media are served by Caddy as files; keep the links current.
  syncPublicMedia = createPublicMediaSync(db, cfg.MEDIA_ROOT),
  resyncMedia = () =>
    void syncPublicMedia().catch((error: unknown) =>
      logger.error(
        { error: summarizeError(error) },
        'Published media links could not be updated',
      ),
    ),
  catalogListener = listenForCatalogChanges(pool, catalogCache, {
    onError: (error) =>
      logger.warn(
        { error: summarizeError(error) },
        'Catalog change listener lost; serving uncached until it reconnects',
      ),
    // Worker jobs (new uploads processed) and other processes notify here.
    onChange: resyncMedia,
  }),
  app = createApp(
    db,
    cfg,
    (error, route) => {
      // Route pattern and a redacted error summary only: never the request.
      logger.error(
        { code: 'unexpected_api_error', route, error: summarizeError(error) },
        'API operation failed',
      );
      void reportOperationalError('api', 'unexpected_api_error');
    },
    { catalogCache, syncPublicMedia },
  );
// Safety net for changes made outside the API and worker (seed, scripts).
resyncMedia();
setInterval(resyncMedia, 60_000).unref();
const server = serve(
  { fetch: app.fetch, port: cfg.PORT, hostname: cfg.HOST },
  () => logger.info({ port: cfg.PORT }, 'API ready'),
);
// Re-apply recorded privacy erasures in case an older backup was restored
// (audit SEC-10). Runs in the background; a failure is logged, never fatal.
reapplyErasures(db, cfg.IP_HASH_SALT).then(
  (removed) => {
    if (removed)
      logger.warn({ removed }, 'Re-applied privacy erasures after a restore');
  },
  (error: unknown) =>
    logger.error(
      { error: summarizeError(error) },
      'Privacy erasure re-application failed',
    ),
);
for (const signal of ['SIGINT', 'SIGTERM'])
  process.once(signal, () => {
    server.close(() => {
      void catalogListener
        .stop()
        .then(() => pool.end())
        .then(() => process.exit(0));
    });
  });
