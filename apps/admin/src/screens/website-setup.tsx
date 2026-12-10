'use client';
import { useQueries } from '@tanstack/react-query';
import { AlertCircle, ChevronRight } from 'lucide-react';
import { can } from '@stella/shared/admin';
import { locales } from '@stella/shared';
import { useAdmin, useData } from '../lib/admin-context';
import { content, obj, rows, type Row } from '../lib/content';
import { usePageTitle } from '../components/ui/editor';
import { AppLink } from '../components/ui/link';
import { EmptyState, LoadError, Skeleton } from '../components/ui/states';

export function WebsiteSetup() {
  const { t, tp, me, locale, request } = useAdmin();
  const role = me!.role;
  const contentRole = can(role, 'content');
  const settingsAccess = can(role, 'settings');
  const translationsAccess = can(role, 'advanced');
  usePageTitle(t('websiteSetup'));
  const trips = useData<Row[]>('/v1/admin/trips', contentRole),
    packages = useData<Row[]>('/v1/admin/packages', contentRole),
    settings = useData<Row>('/v1/admin/settings', settingsAccess),
    faqs = useData<Row[]>('/v1/admin/faqs', contentRole);
  const pages = useQueries({
    queries: ['contact', 'terms', 'privacy', 'cancellation'].map((key) => ({
      queryKey: ['/v1/admin/pages/' + key + '/blocks'],
      queryFn: () => request<Row[]>('/v1/admin/pages/' + key + '/blocks'),
      enabled: contentRole,
    })),
  });
  const queue = useQueries({
    queries: locales
      .filter((code) => code !== 'en')
      .map((code) => ({
        queryKey: ['/v1/admin/i18n/queue?locale=' + code],
        queryFn: () => request<Row[]>('/v1/admin/i18n/queue?locale=' + code),
        enabled: translationsAccess,
        staleTime: 60000,
      })),
  });
  const setupQueries = [
    trips,
    packages,
    faqs,
    ...pages,
    ...(settingsAccess ? [settings] : []),
    ...(translationsAccess ? queue : []),
  ];
  const tripRows = (trips.data ?? []).filter((row) => row.kind === 'trip'),
    missingPrice = tripRows.filter(
      (row) => row.primaryUnit == null && !row.onRequest,
    ),
    noCover = tripRows.filter((row) => !row.coverMediaId),
    packagesNoCover = (packages.data ?? []).filter((row) => !row.coverMediaId),
    draftPackages = (packages.data ?? []).filter(
      (row) => row.status !== 'published',
    ),
    toTranslate = queue.every((q) => q.data)
      ? queue.reduce(
          (sum, q) =>
            sum +
            (q.data ?? []).filter((item) => item.state !== 'human').length,
          0,
        )
      : null;
  const attention: { key: string; text: string; href: string }[] = [];
  // No photos at all is a bigger gap than photos without a chosen cover.
  for (const row of noCover)
    attention.push({
      key: 'cover' + row.id,
      text: t(Number(row.photoCount) ? 'attnNoCover' : 'attnNoPhotos', {
        name: content(row.title, locale),
      }),
      href: '/trips/' + row.id + '#section-media',
    });
  for (const row of packagesNoCover)
    attention.push({
      key: 'pkgcover' + row.id,
      text: t('attnPackageNoCover', { name: content(row.title, locale) }),
      href: '/packages/' + row.id,
    });
  for (const row of missingPrice)
    attention.push({
      key: 'price' + row.id,
      text: t('attnNoPrice', { name: content(row.title, locale) }),
      href: '/trips/' + row.id + '#section-prices',
    });
  if (draftPackages.length)
    attention.unshift({
      key: 'draftPackages',
      text: tp('packagesStillHidden', draftPackages.length),
      href: '/trips?tab=packages&status=draft',
    });
  if (can(role, 'advanced') && toTranslate)
    attention.push({
      key: 'translations',
      text: t('statTranslate'),
      href: '/translations',
    });
  // Footer pages: empty first, then pages whose changes aren't live yet.
  ['contact', 'terms', 'privacy', 'cancellation'].forEach((key, index) => {
    const data = pages[index]?.data;
    if (data && !data.length)
      attention.unshift({
        key: 'page' + key,
        text:
          key === 'cancellation'
            ? t('writeCancellation')
            : t('attnEmptyPage', { name: t('page_' + key) }),
        href: '/pages/' + key,
      });
    else if (data?.some((b) => b.status === 'draft'))
      attention.unshift({
        key: 'pagedraft' + key,
        text: t('attnPageDraft', { name: t('page_' + key) }),
        href: '/pages/' + key,
      });
  });
  if (faqs.data && !faqs.data.some((f) => f.status === 'published'))
    attention.unshift({
      key: 'faq',
      text: t('attnFaqEmpty'),
      href: '/pages/faq',
    });
  for (const row of tripRows.filter((r) => !obj(r.summary).en))
    attention.push({
      key: 'summary' + row.id,
      text: t('attnNoSummary', { name: content(row.title, locale) }),
      href: '/trips/' + row.id,
    });
  if (settings.data) {
    const contacts = obj(settings.data.contacts);
    if (!contacts.phone || !contacts.email)
      attention.push({
        key: 'contacts',
        text: t('attnContacts'),
        href: '/website?tab=contact#section-contact',
      });
    if (!rows(settings.data.social).length)
      attention.push({
        key: 'social',
        text: t('attnSocial'),
        href: '/website?tab=contact#section-social',
      });
  }
  return (
    <div className="page">
      <section className="panel" aria-labelledby="attn-h">
        <div className="panel-head">
          <h1 id="attn-h">{t('websiteSetup')}</h1>
        </div>
        {setupQueries.some((query) => query.isPending) ? (
          <Skeleton rows={4} />
        ) : setupQueries.some((query) => query.isError) ? (
          <LoadError
            retry={() =>
              void Promise.all(
                setupQueries
                  .filter((query) => query.isError)
                  .map((query) => query.refetch()),
              )
            }
          />
        ) : !attention.length ? (
          <EmptyState title={t('allGood')} body={t('allGoodBody')} />
        ) : (
          <ul className="simple-list">
            {attention.map((item) => (
              <li key={item.key}>
                <AppLink href={item.href} className="simple-row">
                  <AlertCircle size={18} aria-hidden className="attn-icon" />
                  <span className="simple-main">{item.text}</span>
                  <ChevronRight size={18} aria-hidden />
                </AppLink>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
