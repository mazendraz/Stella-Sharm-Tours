'use client';
import { useLocale, useTranslations } from 'next-intl';
import { money } from '@/lib/links';
import { PriceText } from './currency';
/** "from €X" in the visitor's display currency (static page, client currency). */
export function FromPrice({ eur }: { eur: number }) {
  const t = useTranslations(),
    locale = useLocale();
  return (
    <bdi>
      <PriceText render={(c) => t('from', { price: money(eur, locale, c) })} />
    </bdi>
  );
}
