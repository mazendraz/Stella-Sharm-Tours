import { setRequestLocale } from 'next-intl/server';
// Built on the first visit, then served from the page cache until the worker
// refreshes it (audit 2026-12 PERF-02). Without this export Next renders the
// route for every visitor. Nothing is built ahead: the API is not reachable
// at build time.
export function generateStaticParams() {
  return [];
}
export default async function CatchAll({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  setRequestLocale((await params).locale);
  return null;
}
