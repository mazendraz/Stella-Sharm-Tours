import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { MyTrip } from '@/components/my-trip';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const t = await getTranslations({ locale: (await params).locale });
  return {
    title: t('myTrip') + ' | Stella Sharm Tours',
    robots: { index: false, follow: true },
  };
}

export default async function MyTripPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  setRequestLocale((await params).locale);
  return <MyTrip />;
}
