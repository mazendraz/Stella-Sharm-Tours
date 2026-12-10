'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  ArrowLeft,
  AlertTriangle,
  CalendarDays,
  Check,
  Copy,
  Filter,
  Mail,
  Phone,
  ChevronDown,
  Users,
} from 'lucide-react';
import { can } from '@stella/shared/admin';
import {
  scheduleNotice,
  storedScheduleNotice,
} from '@stella/shared/i18n/booking-messages';
import { bookingArea } from '@stella/shared/i18n/guests';
import { useAdmin, useData } from '../lib/admin-context';
import { content, obj, rows, type Row } from '../lib/content';
import { dateTime, languageName, money } from '../lib/format';
import { usePriceText, formatLabelKey } from '../lib/catalog';
import { useDirtySource } from '../lib/guard';
import { AppLink } from '../components/ui/link';
import { SearchBox, Pagination } from '../components/ui/data-table';
import { StatusBadge } from '../components/ui/status';
import { Menu, type MenuItem } from '../components/ui/menu';
import { useConfirm } from '../components/ui/dialog';
import { WhatsAppIcon } from '../components/ui/whatsapp-icon';
import { EmptyState, LoadError, Skeleton } from '../components/ui/states';
import { FormField, AutoTextarea } from '../components/ui/field';
import {
  requestContacts,
  requestDateLabel,
  requestTravel,
  tripDate,
} from '../lib/request-contact';
import { usePageTitle } from '../components/ui/editor';
import './requests.css';

const tabs = [
  'new',
  'contacted',
  'confirmed',
  'completed',
  'cancelled',
  'spam',
  'all',
] as const;
const progress = ['new', 'contacted', 'confirmed', 'completed'] as const;
const nextStatus = {
  new: { status: 'contacted', label: 'requestMarkContacted' },
  contacted: { status: 'confirmed', label: 'requestConfirm' },
  confirmed: { status: 'completed', label: 'requestMarkCompleted' },
} as const;

function TravelWarning({ past, overdue }: { past: boolean; overdue: boolean }) {
  const { t } = useAdmin();
  return past ? (
    <span className="warn-chip">
      <AlertTriangle size={14} aria-hidden />
      {t(overdue ? 'requestOverdue' : 'requestPastTravel')}
    </span>
  ) : null;
}

function ContactActions({
  row,
  items,
  compact = false,
}: {
  row: Row;
  items: Row[];
  compact?: boolean;
}) {
  const { t } = useAdmin();
  const { whatsapp, call, email } = requestContacts(row, items);
  if (!whatsapp && !call && !email) return null;
  return (
    <div
      className={compact ? 'request-quick-contacts' : 'request-contact-actions'}
    >
      {whatsapp && (
        <a
          className={
            compact
              ? 'btn request-contact-icon request-contact-whatsapp'
              : 'btn btn-whatsapp'
          }
          href={whatsapp}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={
            compact
              ? t('requestWhatsappTo', { name: String(row.name) })
              : undefined
          }
          data-guide={compact ? undefined : 'request-whatsapp'}
        >
          <WhatsAppIcon size={19} />
          {!compact && t('whatsapp')}
        </a>
      )}
      {call && (
        <a
          className={compact ? 'btn request-contact-icon' : 'btn'}
          href={call}
          aria-label={
            compact ? t('requestCallTo', { name: String(row.name) }) : undefined
          }
          data-guide={compact ? undefined : 'request-call'}
        >
          <Phone size={18} aria-hidden />
          {!compact && t('requestCallCustomer')}
        </a>
      )}
      {email && (
        <a
          className={compact ? 'btn request-contact-icon' : 'btn'}
          href={email}
          aria-label={
            compact
              ? t('requestEmailTo', { name: String(row.name) })
              : undefined
          }
          data-guide={compact ? undefined : 'request-email'}
        >
          <Mail size={18} aria-hidden />
          {!compact && t('requestSendEmail')}
        </a>
      )}
    </div>
  );
}

export function Requests({ id }: { id?: string }) {
  const { t, tp, locale, uiLocale, me, request, report, notify } = useAdmin(),
    params = useSearchParams(),
    router = useRouter(),
    status = (tabs as readonly string[]).includes(params.get('status') ?? '')
      ? (params.get('status') as string)
      : 'new',
    [q, setQ] = useState(''),
    [page, setPage] = useState(1),
    [showFilters, setShowFilters] = useState(false),
    [filters, setFilters] = useState({
      from: params.get('from') ?? '',
      to: params.get('to') ?? '',
      tripFrom: params.get('tripFrom') ?? '',
      tripTo: params.get('tripTo') ?? '',
      assigned: params.get('assigned') ?? '',
    });
  usePageTitle(t('requests'));
  const filterQuery = [
    q && 'q=' + encodeURIComponent(q),
    ...Object.entries(filters)
      .filter(([, v]) => v)
      .map(([k, v]) => k + '=' + encodeURIComponent(v)),
  ]
    .filter(Boolean)
    .join('&');
  const visibleQuery = [status === 'all' ? '' : 'status=' + status, filterQuery]
    .filter(Boolean)
    .join('&');
  const list = useData<Row[]>(
      `/v1/admin/requests?page=${page}${visibleQuery ? '&' + visibleQuery : ''}`,
    ),
    counts = useData<Record<string, number>>(
      '/v1/admin/requests/counts' + (filterQuery ? '?' + filterQuery : ''),
    ),
    assignees = useData<Row[]>('/v1/admin/request-assignees');
  const activeFilters = Object.values(filters).filter(Boolean).length;
  useEffect(() => setPage(1), [status, filterQuery]);
  const setStatus = (value: string) => {
    const search = new URLSearchParams(params.toString());
    search.set('status', value);
    router.replace(
      (id ? '/requests/' + id : '/requests') + '?' + search.toString(),
    );
  };
  const exportCsv = async (scope: 'all' | 'filtered') => {
    try {
      const file = await request<Blob>(
        '/v1/admin/requests/export.csv?scope=' +
          scope +
          (scope === 'filtered' && visibleQuery ? '&' + visibleQuery : ''),
      );
      const url = URL.createObjectURL(file),
        link = document.createElement('a');
      link.href = url;
      link.download = 'requests-' + scope + '.csv';
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      notify(t('requestsCsvDownloaded'));
    } catch (error) {
      report(error);
    }
  };
  const query = params.toString() ? '?' + params.toString() : '';
  return (
    <div className={'inbox requests-workspace' + (id ? ' has-detail' : '')}>
      <div className="inbox-list">
        <header className="page-header inbox-header">
          <div className="page-header-text">
            <h1>{t('requests')}</h1>
          </div>
          {can(me!.role, 'export') && (
            <Menu
              items={[
                {
                  label: t('exportFilteredCsv'),
                  onSelect: () => void exportCsv('filtered'),
                },
                {
                  label: t('exportAllCsv'),
                  onSelect: () => void exportCsv('all'),
                },
              ]}
            />
          )}
        </header>
        <div
          className="request-status-chips"
          role="group"
          aria-label={t('requestStatus')}
          data-guide="request-filters"
        >
          {tabs.map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={status === value}
              className="btn"
              data-guide={'request-filter-' + value}
              onClick={() => setStatus(value)}
            >
              {t(value === 'all' ? 'all' : 'req_' + value)}
              <span className="tab-count">
                {counts.data
                  ? new Intl.NumberFormat(uiLocale).format(
                      counts.data[value] ?? 0,
                    )
                  : ''}
              </span>
            </button>
          ))}
        </div>
        <div className="inbox-tools" data-guide="request-search">
          <SearchBox
            value={q}
            onChange={setQ}
            placeholder={t('searchRequests')}
          />
          <button
            type="button"
            className="btn"
            aria-expanded={showFilters}
            onClick={() => setShowFilters((v) => !v)}
          >
            <Filter size={16} aria-hidden />
            {t('filters')}
            {activeFilters > 0 && (
              <span className="pill-count">{activeFilters}</span>
            )}
          </button>
        </div>
        {showFilters && (
          <div className="filter-panel">
            <FormField label={t('createdFrom')}>
              {(p) => (
                <input
                  {...p}
                  type="date"
                  value={filters.from}
                  onChange={(e) =>
                    setFilters({ ...filters, from: e.target.value })
                  }
                />
              )}
            </FormField>
            <FormField label={t('createdTo')}>
              {(p) => (
                <input
                  {...p}
                  type="date"
                  value={filters.to}
                  onChange={(e) =>
                    setFilters({ ...filters, to: e.target.value })
                  }
                />
              )}
            </FormField>
            <FormField label={t('tripFrom')}>
              {(p) => (
                <input
                  {...p}
                  type="date"
                  value={filters.tripFrom}
                  onChange={(e) =>
                    setFilters({ ...filters, tripFrom: e.target.value })
                  }
                />
              )}
            </FormField>
            <FormField label={t('tripTo')}>
              {(p) => (
                <input
                  {...p}
                  type="date"
                  value={filters.tripTo}
                  onChange={(e) =>
                    setFilters({ ...filters, tripTo: e.target.value })
                  }
                />
              )}
            </FormField>
            <FormField label={t('assignedTo')}>
              {(p) => (
                <select
                  {...p}
                  value={filters.assigned}
                  onChange={(e) =>
                    setFilters({ ...filters, assigned: e.target.value })
                  }
                >
                  <option value="">{t('anyone')}</option>
                  <option value="none">{t('unassigned')}</option>
                  {assignees.data?.map((user) => (
                    <option key={user.id} value={user.id}>
                      {String(user.name)}
                    </option>
                  ))}
                </select>
              )}
            </FormField>
            {activeFilters > 0 && (
              <button
                type="button"
                className="btn btn-sm"
                onClick={() =>
                  setFilters({
                    from: '',
                    to: '',
                    tripFrom: '',
                    tripTo: '',
                    assigned: '',
                  })
                }
              >
                {t('clearFilters')}
              </button>
            )}
          </div>
        )}
        {list.isPending ? (
          <div role="status">
            <span className="sr-only">{t('loading')}</span>
            <Skeleton rows={6} />
          </div>
        ) : list.isError ? (
          <LoadError retry={() => void list.refetch()} />
        ) : !list.data?.length ? (
          q || activeFilters ? (
            <EmptyState
              variant="filtered"
              title={q ? t('noRequestsMatch', { q }) : t('noRequestsFiltered')}
              action={
                <button
                  type="button"
                  className="btn"
                  onClick={() => {
                    setQ('');
                    setFilters({
                      from: '',
                      to: '',
                      tripFrom: '',
                      tripTo: '',
                      assigned: '',
                    });
                  }}
                >
                  {t('clearFilters')}
                </button>
              }
            />
          ) : (
            <EmptyState
              title={t('noRequestsIn', {
                status: t(status === 'all' ? 'all' : 'req_' + status),
              })}
              body={status === 'new' ? t('noNewBody') : undefined}
            />
          )
        ) : (
          <>
            <ul
              className="request-list"
              aria-label={t('requests')}
              data-guide="request-list"
            >
              {list.data.map((row) => {
                const items = rows(row.tripItems),
                  titles = items
                    .map((item) => content(item.title, locale))
                    .filter(Boolean),
                  guests = Number(row.adults ?? 0) + Number(row.children ?? 0),
                  travel = requestTravel(row, items),
                  firstDate = travel.dates[0],
                  lastDate = travel.dates.at(-1);
                return (
                  <li
                    key={row.id}
                    className={
                      'request-list-item' + (row.id === id ? ' selected' : '')
                    }
                  >
                    <AppLink
                      href={'/requests/' + row.id + query}
                      className="request-list-card"
                      aria-current={row.id === id ? 'true' : undefined}
                      data-guide="request-open"
                    >
                      <span className="request-card-heading">
                        <bdi className="strong">{String(row.name)}</bdi>
                        <StatusBadge
                          kind="request"
                          status={String(row.status)}
                        />
                      </span>
                      <span className="request-card-trips">
                        {titles.length
                          ? titles.map((title, index) => (
                              <bdi key={index}>
                                {index > 0 && ' · '}
                                {title}
                              </bdi>
                            ))
                          : t('noTripsInRequest')}
                      </span>
                      <span className="request-card-facts muted">
                        <span>
                          <Users size={15} aria-hidden />
                          {tp('guestsCount', guests)}
                        </span>
                        <span>
                          <CalendarDays size={15} aria-hidden />
                          {firstDate ? (
                            <span>
                              <time dateTime={firstDate}>
                                {requestDateLabel(firstDate, uiLocale)}
                              </time>
                              {lastDate && lastDate !== firstDate && (
                                <>
                                  {' – '}
                                  <time dateTime={lastDate}>
                                    {requestDateLabel(lastDate, uiLocale)}
                                  </time>
                                </>
                              )}
                            </span>
                          ) : (
                            t('requestDateMissing')
                          )}
                        </span>
                      </span>
                      <TravelWarning {...travel} />
                    </AppLink>
                    <div className="request-card-footer">
                      <div className="request-card-submission muted">
                        <bdi>{String(row.ref)}</bdi>
                        <time dateTime={String(row.createdAt)}>
                          {t('requestReceivedOn', {
                            when: dateTime(String(row.createdAt), uiLocale),
                          })}
                        </time>
                      </div>
                      <ContactActions row={row} items={items} compact />
                    </div>
                  </li>
                );
              })}
            </ul>
            <Pagination
              page={page}
              pageSize={50}
              shown={list.data.length}
              total={counts.data?.[status]}
              hasNext={list.data.length === 50}
              onPage={setPage}
            />
          </>
        )}
      </div>
      <div className="inbox-detail">
        {/* The list (and its h1) is hidden beside a detail below 1220px. */}
        {id && (
          <h1 className="sr-only request-detail-page-title">{t('requests')}</h1>
        )}
        {id ? (
          <RequestDetail
            key={id}
            id={id}
            backHref={'/requests' + query}
            onMoved={(next) => {
              // Follow the request to its new tab so it doesn't vanish.
              if (status !== 'all' && next !== status) setStatus(next);
            }}
          />
        ) : (
          <EmptyState title={t('pickRequest')} body={t('pickRequestBody')} />
        )}
      </div>
    </div>
  );
}

function useRequestStatus(row: Row, onMoved?: (status: string) => void) {
  const { t, save, report, online } = useAdmin(),
    confirm = useConfirm(),
    pending = useRef(false),
    [busy, setBusy] = useState(false),
    ref = String(row.ref);
  const change = async (next: string) => {
    if (!online || pending.current || next === row.status || row.anonymizedAt)
      return;
    pending.current = true;
    try {
      if (next === 'cancelled') {
        const ok = await confirm({
          title: t('cancelRequestTitle', { ref }),
          body: t('cancelRequestBody'),
          confirmLabel: t('markCancelled'),
          cancelLabel: t('keepRequest'),
          tone: 'danger',
          guide: 'request-cancel-confirm',
        });
        if (!ok) return;
      }
      if (next === 'spam') {
        const ok = await confirm({
          title: t('spamTitle', { ref }),
          body: t('spamBody'),
          confirmLabel: t('markSpam'),
          tone: 'danger',
          guide: 'request-spam-confirm',
        });
        if (!ok) return;
      }
      setBusy(true);
      await save(
        '/v1/admin/requests/' + row.id,
        'PATCH',
        { status: next },
        {
          success: t('requestMarked', {
            status: t('req_' + next).toLocaleLowerCase(),
          }),
        },
      );
      onMoved?.(next);
    } catch (error) {
      report(error);
    } finally {
      pending.current = false;
      setBusy(false);
    }
  };
  return { change, busy };
}

function RequestDetail({
  id,
  backHref,
  onMoved,
}: {
  id: string;
  backHref: string;
  onMoved?: (status: string) => void;
}) {
  const { t, tp, locale, uiLocale, me, save, report, online, notify } =
      useAdmin(),
    query = useData<Row>('/v1/admin/requests/' + id),
    assignees = useData<Row[]>('/v1/admin/request-assignees'),
    history = useData<Row[]>(
      '/v1/admin/audit?entity=request&entityId=' + id,
      can(me!.role, 'audit'),
    ),
    users = useData<Row[]>('/v1/admin/audit-actors', can(me!.role, 'audit')),
    priceText = usePriceText(),
    [note, setNote] = useState<string | null>(null),
    [busy, setBusy] = useState(false);
  const row = query.data;
  const { change: setStatus, busy: changingStatus } = useRequestStatus(
    row ?? { id },
    onMoved,
  );
  const originalNote =
    row?.internalNote === storedScheduleNotice
      ? scheduleNotice[locale]
      : String(row?.internalNote ?? '');
  const noteDirty =
    note !== null && note !== originalNote && !row?.anonymizedAt;
  useDirtySource('request-note-' + id, noteDirty ? [t('internalNote')] : []);
  const items = useMemo(
    () =>
      rows(row?.items).sort(
        (a, b) => Number(a.dayIndex ?? 0) - Number(b.dayIndex ?? 0),
      ),
    [row?.items],
  );
  if (query.isPending)
    return (
      <div role="status">
        <span className="sr-only">{t('loading')}</span>
        <Skeleton variant="editor" rows={4} />
      </div>
    );
  if (!row) return <LoadError retry={() => void query.refetch()} />;
  const dates = items.map((item) => tripDate(row.startDate, item.dayIndex));
  const dupes = new Set(dates.filter((d, i) => d && dates.indexOf(d) !== i));
  const travel = requestTravel(row, items);
  const estimate = money(
    row.estimateEur as string | null,
    uiLocale,
    row.currency as string | undefined,
    row.displayRate as string | null | undefined,
  );
  const anonymized = !!row.anonymizedAt;
  const status = String(row.status);
  const forward = nextStatus[status as keyof typeof nextStatus];
  const statusDisabled = !online || changingStatus;
  const statusItems: MenuItem[] = [
    ...progress.map((value) => ({
      label: t('req_' + value),
      checked: status === value,
      disabled: statusDisabled || status === value,
      onSelect: () => void setStatus(value),
      guide: 'request-status-' + value,
    })),
    'separator',
    {
      label: t('cancelRequestAction'),
      tone: 'danger',
      checked: status === 'cancelled',
      disabled: statusDisabled || status === 'cancelled',
      onSelect: () => void setStatus('cancelled'),
      guide: 'request-cancel',
    },
    {
      label: t('markSpamAction'),
      tone: 'danger',
      checked: status === 'spam',
      disabled: statusDisabled || status === 'spam',
      onSelect: () => void setStatus('spam'),
      guide: 'request-spam',
    },
  ];
  const userName = (uid: unknown) =>
    String(
      assignees.data?.find((u) => u.id === uid)?.name ??
        users.data?.find((u) => u.id === uid)?.name ??
        t('someone'),
    );
  const guests = [
    tp('adultsCount', Number(row.adults ?? 0)),
    Number(row.children) ? tp('childrenCount', Number(row.children)) : '',
  ]
    .filter(Boolean)
    .join(' · ');
  const noteValue = note ?? originalNote;
  return (
    <article
      className="request-detail"
      aria-labelledby="request-name"
      data-guide="request-detail"
    >
      <AppLink className="back-link mobile-only" href={backHref}>
        <ArrowLeft size={18} aria-hidden />
        {t('requests')}
      </AppLink>
      <header className="detail-head">
        <div>
          <h2 id="request-name" className="detail-title">
            <bdi>{String(row.name)}</bdi>
          </h2>
          <p className="detail-meta">
            <bdi className="mono">{String(row.ref)}</bdi>
            <button
              type="button"
              className="icon-btn request-copy"
              aria-label={t('copyRef')}
              onClick={() => {
                void navigator.clipboard
                  ?.writeText(String(row.ref))
                  .then(() => notify(t('refCopied')))
                  .catch(report);
              }}
            >
              <Copy size={14} aria-hidden />
            </button>
            <time className="muted" dateTime={String(row.createdAt)}>
              {t('requestReceivedOn', {
                when: dateTime(String(row.createdAt), uiLocale),
              })}
            </time>
          </p>
        </div>
        <StatusBadge kind="request" status={status} />
      </header>
      {anonymized && <p className="callout info">{t('anonymizedNote')}</p>}
      <section
        className="detail-section request-customer"
        aria-labelledby="customer-h"
      >
        <h3 id="customer-h">{t('customer')}</h3>
        <dl className="kv request-detail-facts">
          {!anonymized && Boolean(row.phone) && (
            <div>
              <dt>{t('phone')}</dt>
              <dd dir="ltr" className="request-phone">
                {String(row.phone)}
              </dd>
            </div>
          )}
          {!anonymized && Boolean(row.email) && (
            <div>
              <dt>{t('email')}</dt>
              <dd>
                <bdi>{String(row.email)}</bdi>
              </dd>
            </div>
          )}
          {!anonymized && Boolean(row.locale) && (
            <div>
              <dt>{t('requestPreferredLanguage')}</dt>
              <dd>
                <bdi>{languageName(String(row.locale), uiLocale)}</bdi>
              </dd>
            </div>
          )}
          <div>
            <dt>{t('guests')}</dt>
            <dd>{guests}</dd>
          </div>
        </dl>
        {!anonymized && <ContactActions row={row} items={items} />}
      </section>
      <section className="detail-section" aria-labelledby="request-summary-h">
        <h3 id="request-summary-h">{t('requestSummary')}</h3>
        <dl className="kv request-detail-facts">
          <div>
            <dt>{t('requestRequestedTrips')}</dt>
            <dd>{tp('tripsCount', items.length)}</dd>
          </div>
          <div>
            <dt>{t('requestTravelDates')}</dt>
            <dd>
              {travel.dates.length
                ? travel.dates.map((date, index) => (
                    <span key={date}>
                      {index > 0 && ' · '}
                      <time dateTime={date}>
                        {requestDateLabel(date, uiLocale)}
                      </time>
                    </span>
                  ))
                : t('requestDateMissing')}
            </dd>
          </div>
          <div>
            <dt>{t('guests')}</dt>
            <dd>{guests}</dd>
          </div>
          <div>
            <dt>{t('requestEstimatedTotal')}</dt>
            <dd>
              <strong>{estimate ?? t('onRequest')}</strong>
            </dd>
            {estimate && (
              <dd className="muted request-estimate-hint">
                {t('requestEstimateHint')}
              </dd>
            )}
          </div>
          {[
            ['hotel', row.hotel],
            ['pickup', bookingArea(String(row.pickupArea ?? ''), locale)],
            [
              'childAges',
              Array.isArray(row.childAges) ? row.childAges.join(', ') : '',
            ],
            ['notes', row.notes],
          ]
            .filter(
              ([, value]) =>
                value !== null && value !== undefined && value !== '',
            )
            .map(([label, value]) => (
              <div key={String(label)}>
                <dt>{t(String(label))}</dt>
                <dd>
                  <bdi className="pre-wrap">{String(value)}</bdi>
                </dd>
              </div>
            ))}
        </dl>
        <TravelWarning {...travel} />
      </section>
      <section className="detail-section" aria-labelledby="request-progress-h">
        <h3 id="request-progress-h">{t('requestProgress')}</h3>
        <ol className="request-progress" role="list">
          {progress.map((value, index) => (
            <li
              key={value}
              aria-current={status === value ? 'step' : undefined}
            >
              <span className="request-progress-number" aria-hidden="true">
                {status === value && value === 'completed' ? (
                  <Check size={16} />
                ) : (
                  new Intl.NumberFormat(uiLocale).format(index + 1)
                )}
              </span>
              {t('req_' + value)}
            </li>
          ))}
        </ol>
        {!anonymized && (
          <div className="request-progress-actions" aria-busy={changingStatus}>
            {forward && (
              <button
                type="button"
                className="btn btn-primary"
                disabled={statusDisabled}
                onClick={() => void setStatus(forward.status)}
                data-guide={'request-mark-' + forward.status}
              >
                {changingStatus && <span className="spinner" aria-hidden />}
                {t(forward.label)}
              </button>
            )}
            <Menu
              items={statusItems}
              label={t('changeStatus')}
              guide="request-status-menu"
              triggerClass="btn"
              trigger={
                <>
                  {t('changeStatus')}
                  <ChevronDown size={16} aria-hidden />
                </>
              }
            />
          </div>
        )}
      </section>
      <section className="detail-section" aria-labelledby="plan-h">
        <h3 id="plan-h">{t('tripPlan')}</h3>
        {!items.length ? (
          <p className="muted">{t('noTripsInRequest')}</p>
        ) : (
          <div className="request-itinerary">
            {items.map((item, index) => {
              const snapshot = obj(item.priceSnapshot),
                prices = rows(snapshot.prices),
                selected =
                  prices.find((p) => p.id === snapshot.selected_price_id) ??
                  prices.find((p) => p.is_primary ?? p.isPrimary) ??
                  prices[0];
              const priceRow = selected
                ? {
                    amountEur: selected.amount_eur ?? selected.amountEur,
                    unit: selected.unit,
                  }
                : null;
              const date = dates[index],
                title = content(item.title, locale);
              return (
                <details key={index}>
                  <summary>
                    <span>
                      <bdi className="strong">{title}</bdi>
                      <span className="muted">
                        {date ? (
                          <time dateTime={date}>
                            {requestDateLabel(date, uiLocale)}
                          </time>
                        ) : (
                          t('requestDateMissing')
                        )}
                      </span>
                    </span>
                    <ChevronDown size={18} aria-hidden />
                  </summary>
                  <div className="request-itinerary-content">
                    {date && dupes.has(date) && (
                      <span className="warn-chip">
                        <AlertTriangle size={14} aria-hidden />
                        {t('sameDay')}
                      </span>
                    )}
                    <dl className="kv request-detail-facts">
                      <div>
                        <dt>{t('format')}</dt>
                        <dd>
                          {t(formatLabelKey(snapshot.format ?? row.format))}
                        </dd>
                      </div>
                      <div>
                        <dt>{t('price')}</dt>
                        <dd>
                          {priceText(priceRow, snapshot.on_request === true)}
                        </dd>
                      </div>
                    </dl>
                    {can(me!.role, 'content') && (
                      <AppLink
                        href={'/trips/' + String(item.tripId)}
                        className="btn"
                      >
                        {t('requestOpenTrip', { name: title })}
                      </AppLink>
                    )}
                  </div>
                </details>
              );
            })}
          </div>
        )}
      </section>
      {!anonymized && (
        <section
          className="detail-section"
          aria-labelledby="internal-h"
          data-guide="request-internal"
        >
          <h3 id="internal-h">{t('internal')}</h3>
          <FormField label={t('assignedTo')}>
            {(p) => (
              <select
                {...p}
                value={String(row.assignedTo ?? '')}
                disabled={!online}
                onChange={async (event) => {
                  const value = event.target.value || null;
                  try {
                    await save(
                      '/v1/admin/requests/' + id,
                      'PATCH',
                      { assignedTo: value },
                      {
                        success: value
                          ? t('assignedToName', { name: userName(value) })
                          : t('unassignedToast'),
                      },
                    );
                  } catch (error) {
                    report(error);
                  }
                }}
              >
                <option value="">{t('unassigned')}</option>
                {assignees.data?.map((user) => (
                  <option key={user.id} value={user.id}>
                    {String(user.name)}
                  </option>
                ))}
              </select>
            )}
          </FormField>
          <FormField
            label={t('internalNote')}
            hint={
              row.updatedAt
                ? t('lastUpdated', {
                    when: dateTime(String(row.updatedAt), uiLocale),
                  })
                : undefined
            }
          >
            {(p) => (
              <AutoTextarea
                {...p}
                data-guide="request-note"
                value={noteValue}
                maxLength={2000}
                disabled={busy}
                onChange={(event) => setNote(event.target.value)}
              />
            )}
          </FormField>
          {noteDirty && (
            <div className="inline-actions">
              <button
                type="button"
                className="btn"
                disabled={busy}
                onClick={() => setNote(null)}
              >
                {t('discard')}
              </button>
              <button
                type="button"
                className="btn btn-primary"
                disabled={busy || !online}
                data-guide="request-note-save"
                onClick={async () => {
                  setBusy(true);
                  try {
                    await save(
                      '/v1/admin/requests/' + id,
                      'PATCH',
                      { internalNote: note || null },
                      { success: t('noteSaved') },
                    );
                    setNote(null);
                  } catch (error) {
                    report(error);
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                {busy && <span className="spinner" aria-hidden />}
                {t('saveNote')}
              </button>
            </div>
          )}
        </section>
      )}
      {can(me!.role, 'audit') && (
        <section className="detail-section" aria-labelledby="history-h">
          <h3 id="history-h">{t('history')}</h3>
          {history.isPending ? (
            <Skeleton rows={2} />
          ) : history.isError ? (
            <LoadError retry={() => void history.refetch()} />
          ) : !history.data?.length ? (
            <p className="muted">{t('noHistory')}</p>
          ) : (
            <ol className="timeline">
              {history.data.flatMap((entry) => {
                const before = obj(entry.before),
                  after = obj(entry.after),
                  who = String(entry.userName ?? t('system')),
                  when = dateTime(String(entry.at), uiLocale),
                  lines: string[] = [];
                if (
                  before.status &&
                  after.status &&
                  before.status !== after.status
                )
                  lines.push(
                    t('histStatus', {
                      who,
                      from: t('req_' + String(before.status)),
                      to: t('req_' + String(after.status)),
                    }),
                  );
                if ((before.assignedTo ?? null) !== (after.assignedTo ?? null))
                  lines.push(
                    after.assignedTo
                      ? t('histAssigned', {
                          who,
                          name: userName(after.assignedTo),
                        })
                      : t('histUnassigned', { who }),
                  );
                if (!lines.length && entry.action === 'restore')
                  lines.push(t('histRestored', { who }));
                return lines.map((line, i) => (
                  <li key={entry.id + '-' + i}>
                    <span>{line}</span>
                    <time className="muted">{when}</time>
                  </li>
                ));
              })}
            </ol>
          )}
        </section>
      )}
    </article>
  );
}
