import { setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { Confirmation } from '@/components/confirmation';
// One page per booking reference: rendered per request, never written to the
// page cache (audit 2026-12 PERF-02), so made-up references cannot fill disk.
export const dynamic = 'force-dynamic';
export const metadata = { robots: { index: false, follow: false } };
export default async function ConfirmationPage({
  params,
}: {
  params: Promise<{ locale: string; ref: string }>;
}) {
  setRequestLocale((await params).locale);
  const { ref } = await params;
  if (!/^STL-[A-Z0-9]{3,30}$/.test(ref)) notFound();
  return <Confirmation reference={ref} />;
}
