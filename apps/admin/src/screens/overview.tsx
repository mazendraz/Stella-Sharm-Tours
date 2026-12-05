'use client';
import { useQueries } from '@tanstack/react-query';
import { AlertCircle, ArrowUpRight, ChevronRight } from 'lucide-react';
import { can } from '@stella/shared/admin';
import { locales } from '@stella/shared';
import { useAdmin, useData } from '../lib/admin-context';
import { content, obj, rows, type Row } from '../lib/content';
import { addDays, money, relative, TZ } from '../lib/format';
import { usePageTitle } from '../components/ui/editor';
import { WhatsAppIcon } from '../components/ui/whatsapp-icon';
import { requestWhatsApp } from '../lib/request-contact';
import { AppLink } from '../components/ui/link';
import { EmptyState, LoadError, Skeleton } from '../components/ui/states';

const pageSize = 50;
const oneDay = 86400000;

export function Overview() {
  const { t, tp, me, locale, request, webOrigin } = useAdmin(),
    role = me!.role,
    sales = can(role, 'requests'),
    contentRole = can(role, 'content'),
    now = new Date(),
    today = new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(now),
    weekday = new Date(today + 'T12:00:00Z').getUTCDay(),
    weekStart = addDays(today, -((weekday + 6) % 7));
  const hour = Number(
    new Intl.DateTimeFormat('en-US', {
      hour: 'numeric',
      hourCycle: 'h23',
      timeZone: TZ,
    }).format(now),
  );
  const greeting = t(
    hour < 12 ? 'goodMorning' : hour < 18 ? 'goodAfternoon' : 'goodEvening',
  );
  usePageTitle(t('overview'));
  const counts = useData<Record<string, number>>(
      '/v1/admin/requests/counts',
      sales,
    ),
    week = useData<Record<string, number>>(
      '/v1/admin/requests/counts?from=' + weekStart,
      sales,
    ),
    latest = useData<Row[]>('/v1/admin/requests?page=1&status=new', sales),
    trips = useData<Row[]>('/v1/admin/trips', contentRole),
    packages = useData<Row[]>('/v1/admin/packages', contentRole),
    settings = useData<Row>('/v1/admin/settings', can(role, 'settings')),
    faqs = useData<Row[]>('/v1/admin/faqs', contentRole);
  const newCount = counts.data?.new ?? 0;
  const oldestPage = Math.ceil(newCount / pageSize);
  const oldest = useData<Row[]>(
    '/v1/admin/requests?page=' + oldestPage + '&status=new',
    sales && oldestPage > 1,
  );
  const firstWaiting = (oldestPage > 1 ? oldest.data : latest.data)?.at(-1);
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
        enabled: can(role, 'advanced'),
        staleTime: 60000,
      })),
  });
  const tripRows = (trips.data ?? []).filter((row) => row.kind === 'trip'),
    publishedTrips = tripRows.filter((row) => row.status === 'published'),
    publishedMissingPrice = publishedTrips.filter(
      (row) => row.primaryUnit == null && !row.onRequest,
    ),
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
  const stats = [
    sales && {
      key: 'new',
      label: t('waitingForReply'),
      value: counts.data?.new,
      href: '/requests?status=new',
      note: firstWaiting
        ? t('oldestRequest', {
            age: relative(String(firstWaiting.createdAt), locale),
          })
        : undefined,
    },
    sales && {
      key: 'week',
      label: t('statWeek'),
      value: week.data?.all,
      href: '/requests?status=all&from=' + weekStart,
      note: week.data
        ? t('confirmedThisWeek', { n: week.data.confirmed ?? 0 })
        : undefined,
    },
    contentRole && {
      key: 'trips',
      label: t('tripsOnWebsite'),
      value: trips.data ? publishedTrips.length : undefined,
      href:
        '/trips?status=published' +
        (publishedMissingPrice.length ? '&missing=price' : ''),
      note: trips.data
        ? publishedMissingPrice.length
          ? t('tripsMissingPrice', { n: publishedMissingPrice.length })
          : t('allHavePrice')
        : undefined,
    },
    can(role, 'advanced') && {
      key: 'translations',
      label: t('statTranslate'),
      value: toTranslate ?? undefined,
      href: '/translations',
      note: undefined,
    },
  ].filter((stat) => stat !== false);
  return (
    <div className="page overview-page">
      <header className="page-header">
        <div className="page-header-text">
          <p className="muted">
            {new Intl.DateTimeFormat(locale, {
              weekday: 'long',
              month: 'long',
              day: 'numeric',
              timeZone: TZ,
            }).format(now)}
          </p>
          <h1>{greeting}</h1>
        </div>
        <a
          className="btn"
          href={webOrigin + '/' + locale}
          target="_blank"
          rel="noopener noreferrer"
        >
          {t('openWebsite')} <ArrowUpRight size={16} aria-hidden />
        </a>
      </header>
      {!!stats.length && (
        <ul className="stat-grid overview-stats">
          {stats.map((stat) => (
            <li
              key={stat.key}
              className={stat.key === 'new' ? 'overview-stat-new' : undefined}
            >
              <AppLink href={stat.href} className="stat-card">
                <span className="stat-value">
                  {stat.value === undefined ? (
                    <span
                      className="skeleton inline"
                      aria-label={t('loading')}
                    />
                  ) : (
                    new Intl.NumberFormat(locale).format(stat.value)
                  )}
                </span>
                <span className="stat-label">{stat.label}</span>
                {stat.note && <span className="stat-note">{stat.note}</span>}
              </AppLink>
            </li>
          ))}
        </ul>
      )}
      <div className="overview-grid">
        {sales && (
          <section className="panel" aria-labelledby="latest-h">
            <div className="panel-head">
              <h2 id="latest-h">{t('replyToThese')}</h2>
              <AppLink
                href="/requests?status=all"
                className="text-link overview-all"
              >
                {t('allRequests')}
              </AppLink>
            </div>
            {latest.isPending ? (
              <Skeleton rows={5} />
            ) : latest.isError ? (
              <LoadError retry={() => void latest.refetch()} />
            ) : !latest.data?.length ? (
              <EmptyState title={t('noNewRequests')} />
            ) : (
              <ul className="simple-list">
                {latest.data.slice(0, 5).map((row) => {
                  const items = rows(row.tripItems);
                  const first = items[0];
                  const age = relative(String(row.createdAt), locale);
                  const waitingLong =
                    now.getTime() - Date.parse(String(row.createdAt)) >
                    3 * oneDay;
                  const summary = [
                    first && content(first.title, locale),
                    items.length > 1 && tp('tripsCount', items.length),
                    tp(
                      'guestsCount',
                      Number(row.adults ?? 0) + Number(row.children ?? 0),
                    ),
                    money(
                      row.estimateEur as string | null,
                      locale,
                      String(row.currency ?? 'EUR'),
                      row.displayRate as string | null | undefined,
                    ),
                  ]
                    .filter(Boolean)
                    .join(' · ');
                  const { href } = requestWhatsApp(row, items);
                  return (
                    <li key={row.id} className="overview-request">
                      <div className="simple-main">
                        <span className="strong">{String(row.name)}</span>
                        <span
                          className={waitingLong ? 'waiting-long' : 'muted'}
                        >
                          {waitingLong ? t('waitingLong', { age }) : age}
                        </span>
                        <span className="muted">{summary}</span>
                      </div>
                      <div className="overview-request-actions">
                        {href && (
                          <a
                            href={href}
                            className="btn overview-whatsapp"
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            <WhatsAppIcon size={18} />
                            {t('whatsapp')}
                          </a>
                        )}
                        <AppLink className="btn" href={'/requests/' + row.id}>
                          {t('open')}
                        </AppLink>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        )}
        {contentRole && (
          <section className="panel" aria-labelledby="attn-h">
            <div className="panel-head">
              <h2 id="attn-h">{t('finishOnWebsite')}</h2>
            </div>
            {trips.isPending || packages.isPending ? (
              <Skeleton rows={4} />
            ) : !attention.length ? (
              <EmptyState title={t('allGood')} body={t('allGoodBody')} />
            ) : (
              <ul className="simple-list">
                {attention.slice(0, 5).map((item) => (
                  <li key={item.key}>
                    <AppLink href={item.href} className="simple-row">
                      <AlertCircle
                        size={18}
                        aria-hidden
                        className="attn-icon"
                      />
                      <span className="simple-main">{item.text}</span>
                      <ChevronRight size={18} aria-hidden />
                    </AppLink>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}
      </div>
    </div>
  );
}
