import path from 'node:path';

const requestConfig = './src/i18n/request.ts';
/** @type {import('next').NextConfig} */
const config = {
  transpilePackages: ['@stella/shared', '@stella/ui'],
  output: 'standalone',
  outputFileTracingRoot: path.resolve(import.meta.dirname, '../..'),
  poweredByHeader: false,
  // Static public pages (audit 2026-12 PERF-02): Next's cache, minus 404s for
  // addresses that never existed (see the file).
  cacheHandler: path.resolve(import.meta.dirname, 'cache-handler.mjs'),
  // Caddy compresses; the CSP server (server-csp.mjs) needs plain HTML.
  compress: false,
  // Page + data cache in memory (~7 languages x ~60 pages); web mem_limit 768m.
  cacheMaxMemorySize: 128 * 1024 * 1024,
  // Put <title>, canonical, hreflang and robots in <head> for every user
  // agent. Next otherwise streams them into <body> for agents missing from
  // its built-in bot list, which includes OAI-SearchBot, PerplexityBot and
  // other AI search crawlers that read the raw HTML (SEO audit 2026-11-27).
  // Pages already await the same cached data for their content.
  htmlLimitedBots: /.*/,
  experimental: { cpus: 2 },
  // Load the checked-in messages without the experimental extraction plugin.
  turbopack: {
    resolveAlias: { 'next-intl/config': requestConfig },
  },
  webpack(config) {
    config.resolve.alias['next-intl/config'] = path.resolve(
      config.context,
      requestConfig,
    );
    return config;
  },
  async headers() {
    return [
      {
        // Trip-story map tiles never change in place; a new set gets a new
        // folder, so browsers can keep them for a month.
        source: '/journey-tiles/:path*',
        headers: [{ key: 'Cache-Control', value: 'public, max-age=2592000' }],
      },
      {
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          {
            key: 'Permissions-Policy',
            value: 'camera=(), microphone=(), geolocation=()',
          },
          { key: 'X-Frame-Options', value: 'DENY' },
          {
            key: 'Content-Security-Policy',
            value:
              "default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
          },
        ],
      },
    ];
  },
};
export default config;
