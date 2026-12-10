import { notFound } from 'next/navigation';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { getPage, ApiError } from '@/lib/api';
import { Content } from '@/components/text';
import { Markdown } from '@/components/markdown';
import { metadataFor } from '@/lib/seo';
import { Unavailable } from '@/components/unavailable';
export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; key: string }>;
}) {
  setRequestLocale((await params).locale);
  const { locale, key } = await params;
  if (!['terms', 'privacy', 'cancellation'].includes(key)) notFound();
  const t = await getTranslations();
  try {
    const page = await getPage(key, locale);
    return metadataFor(locale, '/legal/' + key, page.title.text);
  } catch {
    return {
      title: t(key) + ' | Stella Sharm Tours',
      robots: { index: false, follow: true },
    };
  }
}
// Built on the first visit, then served from the page cache until the worker
// refreshes it (audit 2026-12 PERF-02). Without this export Next renders the
// route for every visitor. Nothing is built ahead: the API is not reachable
// at build time.
export function generateStaticParams() {
  return [];
}
export default async function LegalPage({
  params,
}: {
  params: Promise<{ locale: string; key: string }>;
}) {
  setRequestLocale((await params).locale);
  const { locale, key } = await params;
  if (!['terms', 'privacy', 'cancellation'].includes(key)) notFound();
  const t = await getTranslations();
  let page;
  try {
    page = await getPage(key, locale);
  } catch (error) {
    if (error instanceof ApiError && error.status === 404)
      return (
        <main className="wrap content-page" id="main">
          <h1>{t(key)}</h1>
          <p>{t('contentPending')}</p>
        </main>
      );
    return <Unavailable />;
  }
  return (
    <main id="main" className="wrap content-page">
      <h1>
        <Content value={page.title} />
      </h1>
      {page.blocks.map((b, i) => (
        <section key={i}>
          {b.heading && (
            <h2>
              <Content value={b.heading} />
            </h2>
          )}
          <div lang={b.text.lang}>
            <Markdown text={b.text.text} />
          </div>
        </section>
      ))}
    </main>
  );
}
