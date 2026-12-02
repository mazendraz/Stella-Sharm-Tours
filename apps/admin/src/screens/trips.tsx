'use client';
import { useEffect, useMemo, useState } from 'react';
import { useUrlState } from '../lib/url-state';
import { can } from '@stella/shared/admin';
import { useAdmin, useData } from '../lib/admin-context';
import { content, obj, type Row } from '../lib/content';
import { translationProgress, usePriceText, usePreview } from '../lib/catalog';
import { useTripActions, useDebouncedReorder } from '../lib/trip-actions';
import { useGuard } from '../lib/guard';
import { useMediaMap } from '../lib/catalog';
import { PageHeader } from '../components/ui/page-header';
import { DataTable, SearchBox, type Column } from '../components/ui/data-table';
import { BulkDialog, InlinePrice, useInlinePrice } from './prices';
import { type ReactNode } from 'react';
import { StatusBadge, contentStatus } from '../components/ui/status';
import { MediaThumb } from '../components/ui/media-picker';
import { Toggle } from '../components/ui/field';
import { useConfirm } from '../components/ui/dialog';
import type { MenuItem } from '../components/ui/menu';
import { CreateDialog } from '../components/create-dialog';

/** Reviewed (green) · AI draft (amber) · missing (grey) across the 7 languages. */
export function TranslationMeter({ row }: { row: Row }) {
  const { t } = useAdmin();
  const reviewed = translationProgress(row),
    machine = Math.min(
      7 - reviewed,
      Array.isArray(row.machineLocales) ? row.machineLocales.length : 0,
    ),
    missing = Math.max(0, 7 - reviewed - machine);
  const tip = t('langSummary', { reviewed, machine, missing });
  return (
    <span className="meter" title={tip}>
      <span className="meter-bar" aria-hidden>
        <span
          className="seg ok"
          style={{ width: (reviewed / 7) * 100 + '%' }}
        />
        <span className="seg ai" style={{ width: (machine / 7) * 100 + '%' }} />
      </span>
      <span className="meter-text">{reviewed}/7</span>
      <span className="sr-only">{tip}</span>
    </span>
  );
}

export function TripsList({ tabs }: { tabs?: ReactNode }) {
  const { t, tp, locale, me, save } = useAdmin(),
    [filters, setFilters] = useUrlState({
      q: '',
      collection: '',
      status: '',
      format: '',
      missing: '',
    }),
    { q, collection, status, format, missing } = filters,
    grouped = !collection,
    setQ = (v: string) => setFilters({ q: v }),
    setCollection = (v: string) => setFilters({ collection: v }),
    [bulk, setBulk] = useState(false),
    [publishing, setPublishing] = useState<string | null>(null),
    [creating, setCreating] = useState(false),
    [localOrder, setLocalOrder] = useState<string[] | null>(null),
    archivedView = status === 'archived',
    trips = useData<Row[]>(
      '/v1/admin/trips' + (archivedView ? '?archived=1' : ''),
    ),
    collections = useData<Row[]>('/v1/admin/collections'),
    homepage = useData<Row>('/v1/admin/homepage'),
    media = useMediaMap(),
    priceText = usePriceText(),
    canPrice = can(me!.role, 'prices'),
    priceList = useData<Row[]>(
      '/v1/admin/price-list',
      canPrice && (bulk || !archivedView),
    ),
    editor = useInlinePrice('trips-inline-price', async () =>
      Promise.all([priceList.refetch(), trips.refetch()]),
    ),
    preview = usePreview(),
    actions = useTripActions('trip'),
    confirm = useConfirm(),
    { navigate } = useGuard(),
    reorder = useDebouncedReorder('/v1/admin/trips/reorder'),
    canPublish = can(me!.role, 'publish');
  useEffect(() => setLocalOrder(null), [trips.data]);
  const privateSlugs = useMemo(() => {
    const value = obj(homepage.data?.draft ?? homepage.data);
    const slugs = obj(value.home).private_trip_slugs;
    return new Set(Array.isArray(slugs) ? (slugs as string[]) : []);
  }, [homepage.data]);
  const normal = (collections.data ?? []).filter((c) => c.kind === 'normal');
  const all = useMemo(() => {
    const list = (trips.data ?? []).filter((row) => row.kind === 'trip');
    if (!localOrder) return list;
    const byId = new Map(list.map((row) => [row.id, row]));
    return localOrder.map((id) => byId.get(id)!).filter(Boolean);
  }, [trips.data, localOrder]);
  const needle = q.trim().toLocaleLowerCase(locale);
  const filtered = all.filter(
    (row) =>
      (!needle ||
        content(row.title, locale).toLocaleLowerCase(locale).includes(needle) ||
        String(row.slug).includes(needle)) &&
      (!collection ||
        (collection === 'private-home'
          ? privateSlugs.has(String(row.slug))
          : row.collectionId === collection)) &&
      (!status || archivedView || contentStatus(row) === status) &&
      (!format || row.format === format) &&
      (!missing ||
        (missing === 'price' && row.primaryUnit == null && !row.onRequest) ||
        (missing === 'cover' && !row.coverMediaId)),
  );
  const filtering = !!(
    needle ||
    collection ||
    (status && !archivedView) ||
    format ||
    missing
  );
  const canReorder = grouped && !filtering && !archivedView;
  const collectionName = (id: unknown) =>
    content(collections.data?.find((c) => c.id === id)?.name, locale);
  const groups = grouped
    ? normal
        .map((c) => {
          const groupRows = filtered.filter((row) => row.collectionId === c.id);
          return {
            key: c.id,
            label: (
              <>
                {content(c.name, locale)}
                <span className="group-count"> · {groupRows.length}</span>
              </>
            ),
            rows: groupRows,
          };
        })
        .concat([
          {
            key: 'other',
            label: <>{t('otherCollections')}</>,
            rows: filtered.filter(
              (row) => !normal.some((c) => c.id === row.collectionId),
            ),
          },
        ])
    : undefined;
  const subtitle = (row: Row) =>
    [
      collectionName(row.collectionId),
      t(
        row.format === 'private'
          ? 'privateOnly'
          : row.format === 'group'
            ? 'fmtGroup'
            : 'groupOrPrivate',
      ),
    ]
      .filter(Boolean)
      .join(' · ');
  const priceCell = (row: Row, mobile = false) => {
    const fallback = priceText(
      row.primaryUnit
        ? { amountEur: row.primaryAmountEur, unit: row.primaryUnit }
        : null,
      !!row.onRequest,
    );
    const priced = priceList.data?.find((item) => item.id === row.id);
    return canPrice && !archivedView && priced ? (
      <InlinePrice
        row={priced}
        fallback={fallback}
        editor={editor}
        mobile={mobile}
      />
    ) : (
      fallback
    );
  };
  const changeVisibility = async (row: Row) => {
    if (publishing) return;
    setPublishing(row.id);
    try {
      if (row.status === 'published') {
        if (
          await confirm({
            title: t('unpublishTitle', { name: content(row.title, locale) }),
            body: t('unpublishBody'),
            confirmLabel: t('unpublish'),
          })
        )
          await actions.unpublish(row.id);
      } else await actions.publish(row.id);
    } catch {
      // The shared action reports the error.
    } finally {
      setPublishing(null);
    }
  };
  const visibility = (row: Row) =>
    canPublish && !archivedView ? (
      <Toggle
        checked={row.status === 'published'}
        disabled={!!publishing}
        onChange={() => void changeVisibility(row)}
        label={t('shownOnWebsite')}
      />
    ) : (
      <StatusBadge status={contentStatus(row)} />
    );
  const columns: Column<Row>[] = [
    {
      key: 'title',
      header: t('title'),
      cell: (row) => (
        <span className="cell-title">
          <span className="strong">
            {content(row.title, locale) || t('untitled')}
          </span>
          <span className="muted small">{subtitle(row)}</span>
        </span>
      ),
    },
    { key: 'price', header: t('mainPrice'), cell: (row) => priceCell(row) },
    { key: 'status', header: t('status'), cell: visibility },
  ];
  const menu = (row: Row): MenuItem[] => {
    const name = content(row.title, locale);
    const items: MenuItem[] = [
      { label: t('open'), onSelect: () => void navigate('/trips/' + row.id) },
      {
        label: t('preview'),
        onSelect: () => void preview('t', String(row.slug)),
      },
    ];
    if (archivedView) {
      if (canPublish)
        items.push({
          label: t('unarchive'),
          onSelect: () => void actions.unarchive(row.id),
        });
      return items;
    }
    items.push({
      label: t('duplicate'),
      onSelect: () => void actions.duplicate(row.id),
    });
    if (canPublish)
      items.push(
        {
          label: t(row.status === 'published' ? 'unpublish' : 'publish'),
          onSelect: () => void changeVisibility(row),
        },
        'separator',
        {
          label: t('archive'),
          tone: 'danger',
          onSelect: async () => {
            if (
              await confirm({
                title: t('archiveTitle', { name }),
                body: t('archiveBody'),
                confirmLabel: t('archive'),
                tone: 'danger',
              })
            )
              await actions.archive(row.id).catch(() => {});
          },
        },
      );
    return items;
  };
  return (
    <div className="page">
      <PageHeader
        title={t('navTripsPrices')}
        secondary={
          canPrice && (
            <button type="button" className="btn" onClick={() => setBulk(true)}>
              {t('bulkTogether')}
            </button>
          )
        }
        primary={{ label: t('newTrip'), onClick: () => setCreating(true) }}
      />
      {tabs}
      <DataTable
        caption={t('trips')}
        columns={columns}
        groups={groups}
        rows={grouped ? undefined : filtered}
        getKey={(row) => row.id}
        href={(row) => '/trips/' + row.id}
        thumb={(row) => (
          <MediaThumb media={media.get(String(row.coverMediaId))} />
        )}
        mobile={{
          title: (row) => content(row.title, locale) || t('untitled'),
          meta: subtitle,
          actions: (row) => (
            <>
              {priceCell(row, true)}
              {visibility(row)}
            </>
          ),
        }}
        menu={menu}
        loading={trips.isPending || collections.isPending}
        error={trips.isError}
        onRetry={() => void trips.refetch()}
        empty={{
          title: archivedView ? t('noArchived') : t('noTripsYet'),
          body: archivedView ? undefined : t('noTripsYetBody'),
        }}
        filtered={{
          active: filtering,
          title: needle ? t('noTripsMatch', { q }) : t('noTripsFiltered'),
          onClear: () =>
            setFilters({
              q: '',
              collection: '',
              status: '',
              format: '',
              missing: '',
            }),
        }}
        count={tp('tripsCount', filtered.length)}
        reorder={{
          enabled: canReorder,
          itemName: (row) => content(row.title, locale),
          onReorder: (groupKey, ids) => {
            if (!groupKey || groupKey === 'other') return;
            // Rebuild the full order: only this collection's slots change.
            let index = 0;
            const next = all.map((row) =>
              row.collectionId === groupKey ? ids[index++]! : row.id,
            );
            setLocalOrder(next);
            reorder(next);
          },
        }}
        toolbar={
          <div className="catalog-filters">
            <SearchBox
              value={q}
              onChange={setQ}
              placeholder={t('searchTrips')}
            />
            <div className="catalog-chips">
              {[
                { id: '', label: t('all'), count: all.length },
                {
                  id: 'private-home',
                  label: t('onHomePrivate'),
                  count: all.filter((row) => privateSlugs.has(String(row.slug)))
                    .length,
                },
                ...normal.map((c) => ({
                  id: c.id,
                  label: content(c.name, locale),
                  count: all.filter((row) => row.collectionId === c.id).length,
                })),
              ].map(({ id, label, count }) => (
                <button
                  key={id}
                  type="button"
                  className="btn"
                  aria-pressed={collection === id}
                  onClick={() => setCollection(id)}
                >
                  {label} · {count}
                </button>
              ))}
            </div>
            <div className="catalog-chips">
              <button
                type="button"
                className="btn"
                aria-pressed={archivedView}
                onClick={() =>
                  setFilters({ status: archivedView ? '' : 'archived' })
                }
              >
                {t(archivedView ? 'showActive' : 'showArchived')}
              </button>
              {status === 'published' && (
                <button
                  type="button"
                  className="btn"
                  onClick={() => setFilters({ status: '' })}
                >
                  {t('published')} ×
                </button>
              )}
              {missing && (
                <button
                  type="button"
                  className="btn"
                  onClick={() => setFilters({ missing: '' })}
                >
                  {t(
                    missing === 'price'
                      ? 'filterMissingPrice'
                      : 'filterMissingCover',
                  )}{' '}
                  ×
                </button>
              )}
            </div>
          </div>
        }
      />
      {bulk && (
        <BulkDialog
          onClose={() => setBulk(false)}
          collections={normal}
          trips={priceList.data ?? all}
        />
      )}
      {creating && (
        <CreateDialog
          title={t('newTrip')}
          nameLabel={t('titleEn')}
          createLabel={t('createTrip')}
          slugPrefix={'…/en/t/'}
          collections={normal.map((c) => ({
            id: c.id,
            name: content(c.name, locale),
          }))}
          success={t('tripCreated')}
          onClose={() => setCreating(false)}
          hrefFor={(id) => '/trips/' + id}
          onCreate={async ({ name, slug, collectionId }) =>
            (
              await save<{ id: string }>(
                '/v1/admin/trips',
                'POST',
                { title: { en: name }, slug, collectionId },
                { success: false },
              )
            ).id
          }
        />
      )}
    </div>
  );
}
