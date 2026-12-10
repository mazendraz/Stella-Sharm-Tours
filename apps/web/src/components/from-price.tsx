'use client';
import { useLocale, useTranslations } from 'next-intl';
import { money } from '@/lib/links';
import { useCurrency } from './currency';
/** "from €X" in the visitor's display currency (static page, client currency). */
export function FromPrice({ eur }: { eur: number }) {
  const t = useTranslations(),
    locale = useLocale(),
    currency = useCurrency();
  return <bdi>{t('from', { price: money(eur, locale, currency) })}</bdi>;
}
