import { notFound } from 'next/navigation';
// Unknown addresses inside a language get that language's not-found page.
// Built on the first visit, then served from the page cache until the worker
// refreshes it (audit 2026-12 PERF-02). Without this export Next renders the
// route for every visitor. Nothing is built ahead: the API is not reachable
// at build time.
export function generateStaticParams() {
  return [];
}
export default function UnknownPage() {
  notFound();
}
