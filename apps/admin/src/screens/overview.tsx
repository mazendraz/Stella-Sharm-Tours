'use client';
import {
  ArrowUpRight,
  CalendarCheck,
  CirclePlus,
  Eye,
  Images,
  Inbox,
  PackagePlus,
  Tags,
} from 'lucide-react';
import { can } from '@stella/shared/admin';
import { useAdmin, useData } from '../lib/admin-context';
import { content, rows, type Row } from '../lib/content';
import { dayLabel, relative, TZ } from '../lib/format';
import { usePageTitle } from '../components/ui/editor';
import { WhatsAppIcon } from '../components/ui/whatsapp-icon';
import { requestWhatsApp } from '../lib/request-contact';
import { AppLink } from '../components/ui/link';
import { StatusBadge } from '../components/ui/status';
import { EmptyState, LoadError, Skeleton } from '../components/ui/states';

interface RequestsOverview {
  receivedThisWeek: number;
  waiting: number;
  confirmedThisWeek: number;
  upcoming: number;
  attention: Row[];
}

export function Overview() {
  const { t, tp, me, locale, uiLocale, webOrigin } = useAdmin();
  const role = me!.role;
  const sales = can(role, 'requests');
  const contentRole = can(role, 'content');
  const now = new Date();
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(now);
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

  const inbox = useData<RequestsOverview>('/v1/admin/requests/overview', sales);
  const trips = useData<Row[]>('/v1/admin/trips', contentRole);
  const packages = useData<Row[]>('/v1/admin/packages', contentRole);
  const published = trips.data?.filter(
    (row) => row.kind === 'trip' && row.status === 'published',
  );
  const critical = published?.filter(
    (row) => row.primaryUnit == null && !row.onRequest,
  );
  const stats = [
    ...(sales
      ? [
          {
            label: 'waitingForReply',
            value: inbox.data?.waiting,
            href: '/requests?status=new',
          },
          {
            label: 'statWeek',
            value: inbox.data?.receivedThisWeek,
            href: null,
          },
          {
            label: 'weeklyConfirmations',
            value: inbox.data?.confirmedThisWeek,
            href: null,
          },
          {
            label: 'upcomingConfirmed',
            value: inbox.data?.upcoming,
            href: '/requests?status=confirmed&tripFrom=' + today,
          },
        ]
      : []),
    ...(contentRole
      ? [
          {
            label: 'tripsOnWebsite',
            value: published?.length,
            href: '/trips?status=published',
          },
          {
            label: 'availablePackages',
            value: packages.data?.filter((row) => row.status === 'published')
              .length,
            href: '/trips?tab=packages&status=published',
          },
        ]
      : []),
  ];
  const actions = [
    ...(sales
      ? [{ label: 'allRequests', href: '/requests', icon: Inbox }]
      : []),
    ...(contentRole
      ? [
          { label: 'newTrip', href: '/trips?action=new', icon: CirclePlus },
          {
            label: 'newPackage',
            href: '/trips?tab=packages&action=new',
            icon: PackagePlus,
          },
          {
            label: 'changeTripPhotos',
            href: '/trips?action=photos',
            icon: Images,
          },
        ]
      : []),
    ...(can(role, 'prices')
      ? [
          {
            label: 'changeTripPrices',
            href: '/trips?action=prices',
            icon: Tags,
          },
        ]
      : []),
    ...(can(role, 'publish')
      ? [
          {
            label: 'changeTripVisibility',
            href: '/trips?action=visibility',
            icon: Eye,
          },
        ]
      : []),
  ];
  return (
    <div className="page overview-page">
      <header className="page-header">
        <div className="page-header-text">
          <p className="muted">
            {new Intl.DateTimeFormat(uiLocale, {
              weekday: 'long',
              month: 'long',
              day: 'numeric',
              timeZone: TZ,
            }).format(now)}
          </p>
          <h1>{greeting}</h1>
        </div>
      </header>
      {!!stats.length && (
        <ul className="stat-grid overview-stats">
          {stats.map(({ label, value, href }) => {
            const detail = (
              <>
                <span className="stat-value">
                  {value == null
                    ? '—'
                    : new Intl.NumberFormat(uiLocale).format(value)}
                </span>
                <span className="stat-label">{t(label)}</span>
              </>
            );
            return (
              <li
                key={label}
                className={
                  label === 'waitingForReply' ? 'overview-stat-new' : undefined
                }
              >
                {href ? (
                  <AppLink
                    href={href}
                    className="stat-card"
                    data-guide={
                      label === 'waitingForReply'
                        ? 'overview-new-requests'
                        : undefined
                    }
                  >
                    {detail}
                  </AppLink>
                ) : (
                  <div className="stat-card">{detail}</div>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {(inbox.isError || trips.isError || packages.isError) && (
        <LoadError
          retry={() =>
            void Promise.all([
              ...(sales ? [inbox.refetch()] : []),
              ...(contentRole ? [trips.refetch(), packages.refetch()] : []),
            ])
          }
        />
      )}
      {!!critical?.length && (
        <p className="overview-alert">
          <AppLink
            className="text-link"
            href="/trips?status=published&missing=price"
          >
            {t('tripsMissingPrice', { n: critical.length })}
          </AppLink>
        </p>
      )}
      <section className="panel" aria-labelledby="quick-actions">
        <div className="panel-head">
          <h2 id="quick-actions">{t('dailyActions')}</h2>
        </div>
        <ul className="overview-actions">
          {actions.map(({ label, href, icon: Icon }) => (
            <li key={label}>
              <AppLink className="btn" href={href}>
                <Icon size={18} aria-hidden />
                {t(label)}
              </AppLink>
            </li>
          ))}
          <li>
            <a
              className="btn"
              href={webOrigin + '/' + locale}
              data-guide="overview-live-website"
              target="_blank"
              rel="noopener noreferrer"
            >
              <ArrowUpRight size={18} aria-hidden /> {t('openWebsite')}
            </a>
          </li>
        </ul>
      </section>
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
          {inbox.isPending ? (
            <Skeleton rows={3} />
          ) : inbox.isError ? (
            <LoadError retry={() => void inbox.refetch()} />
          ) : !inbox.data?.attention.length ? (
            <EmptyState title={t('noNewRequests')} />
          ) : (
            <ul className="simple-list">
              {inbox.data.attention.map((row) => {
                const items = rows(row.tripItems);
                const age = relative(String(row.createdAt), uiLocale);
                const past = String(row.startDate) < today;
                const waitingLong =
                  now.getTime() - Date.parse(String(row.createdAt)) >
                  3 * 86400000;
                const { href } = requestWhatsApp(row, items);
                return (
                  <li key={row.id} className="overview-request">
                    <div className="simple-main">
                      <div className="overview-request-title">
                        <span className="strong">{String(row.name)}</span>
                        <StatusBadge
                          status={String(row.status)}
                          kind="request"
                        />
                      </div>
                      <span className="muted">
                        {items.length > 1
                          ? tp('tripsCount', items.length)
                          : content(items[0]?.title, locale)}
                      </span>
                      <span className={past ? 'waiting-long' : 'muted'}>
                        <CalendarCheck size={16} aria-hidden />{' '}
                        {dayLabel(String(row.startDate), uiLocale)}
                        {past && <> · {t('pastTravelDate')}</>}
                      </span>
                      <span className={waitingLong ? 'waiting-long' : 'muted'}>
                        {waitingLong ? t('waitingLong', { age }) : age}
                      </span>
                    </div>
                    <div className="overview-request-actions">
                      {href && (
                        <a
                          href={href}
                          className="btn overview-whatsapp"
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          <WhatsAppIcon size={18} /> {t('whatsapp')}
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
    </div>
  );
}
