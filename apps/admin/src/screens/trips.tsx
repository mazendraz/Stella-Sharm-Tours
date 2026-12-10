'use client';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  ExternalLink,
  Eye,
  EyeOff,
  Image,
  Pencil,
  Plus,
  Sliders,
} from 'lucide-react';
import { useUrlState } from '../lib/url-state';
import { can } from '@stella/shared/admin';
import { isCoreLocale } from '@stella/shared';
import { useAdmin, useData } from '../lib/admin-context';
import { content, obj, rows, type Row } from '../lib/content';
import {
  isDefaultChildPrice,
  translationProgress,
  usePriceText,
  usePreview,
} from '../lib/catalog';
import { useTripActions, useDebouncedReorder } from '../lib/trip-actions';
import { useMediaMap } from '../lib/catalog';
import { PageHeader } from '../components/ui/page-header';
import { DataTable, SearchBox, type Column } from '../components/ui/data-table';
import { BulkPriceDialog } from './bulk-price-dialog';
import { QuickPriceDialog } from './quick-price-dialog';
import { StatusBadge, contentStatus } from '../components/ui/status';
import { MediaThumb } from '../components/ui/media-picker';
import { FormField } from '../components/ui/field';
import { AppLink } from '../components/ui/link';
import { useConfirm } from '../components/ui/dialog';
import type { MenuItem } from '../components/ui/menu';
import { TripCreateWizard } from './trip-create-wizard';
import './catalog-workflows.css';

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
  const { t, tp, locale, me, webOrigin } = useAdmin(),
    [filters, setFilters] = useUrlState({
      q: '',
      collection: '',
      status: '',
      format: '',
      missing: '',
      action: '',
    }),
    { q, collection, status, format, missing, action } = filters,
    grouped = !collection,
    setQ = (v: string) => setFilters({ q: v }),
    setCollection = (v: string) => setFilters({ collection: v }),
    [bulk, setBulk] = useState(false),
    [publishing, setPublishing] = useState<string | null>(null),
    [creating, setCreating] = useState(false),
    [editing, setEditing] = useState<Row | null>(null),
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
    priceList = useData<Row[]>('/v1/admin/price-list', canPrice),
    search = useRef<HTMLDivElement>(null),
    preview = usePreview(),
    actions = useTripActions('trip'),
    confirm = useConfirm(),
    reorder = useDebouncedReorder('/v1/admin/trips/reorder'),
    canPublish = can(me!.role, 'publish');
  useEffect(() => setLocalOrder(null), [trips.data]);
  useEffect(() => {
    if (!action) return;
    if (action === 'new') setCreating(true);
    else search.current?.querySelector('input')?.focus();
  }, [action]);
  const workflow =
    action === 'photos'
      ? 'catalogChoosePhotos'
      : action === 'prices' && canPrice
        ? 'catalogChoosePrice'
        : action === 'visibility' && canPublish
          ? 'catalogChooseVisibility'
          : '';
  const websiteLocale = isCoreLocale(locale) ? locale : 'en';
  const websiteHref = (row: Row) =>
    `${webOrigin}/${websiteLocale}/t/${encodeURIComponent(String(row.slug))}`;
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
  const pricesById = new Map(priceList.data?.map((row) => [row.id, row]));
  const priceCell = (row: Row) => {
    const fallback = priceText(
      row.primaryUnit
        ? { amountEur: row.primaryAmountEur, unit: row.primaryUnit }
        : null,
      !!row.onRequest,
    );
    const priced = pricesById.get(row.id);
    const child = rows(priced?.rows).find(isDefaultChildPrice);
    return (
      <span className="catalog-row-price">
        <strong>{fallback}</strong>
        {priced && !archivedView && row.primaryUnit != null && (
          <span className="muted small">
            {t('childPrice')} ·{' '}
            {child?.amountEur == null ? t('sameAsAdult') : priceText(child)}
          </span>
        )}
      </span>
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
            confirmLabel: t('catalogHideTrip'),
            guide: 'trip-hide-confirm',
          })
        )
          await actions.unpublish(row.id);
      } else if (
        await confirm({
          title: t('publishTitle', { name: content(row.title, locale) }),
          body: t('publishBody'),
          confirmLabel: t('catalogPublishTrip'),
          guide: 'trip-publish-confirm',
        })
      ) {
        await actions.publish(row.id);
      }
    } catch {
      // The shared action reports the error.
    } finally {
      setPublishing(null);
    }
  };
  const visibility = (row: Row) => <StatusBadge status={contentStatus(row)} />;
  const availability = (row: Row) => content(row.daysLabel, locale);
  const rowActions = (row: Row) => {
    const published = row.status === 'published' && !archivedView;
    const name = content(row.title, locale) || t('untitled');
    const priced = pricesById.get(row.id);
    return (
      <div className="catalog-row-actions">
        {canPrice && !archivedView && (
          <button
            type="button"
            className="btn"
            data-guide="trip-quick-price"
            aria-label={t('editPriceFor', { name })}
            disabled={!priced}
            onClick={() => priced && setEditing(priced)}
          >
            <Pencil size={16} aria-hidden />
            {t('catalogEditPrice')}
          </button>
        )}
        <AppLink
          className="btn"
          href={'/trips/' + row.id}
          data-guide="trip-edit"
        >
          {t('catalogEditTrip')}
        </AppLink>
        {action === 'photos' && !archivedView && (
          <AppLink
            className="btn btn-primary"
            href={'/trips/' + row.id + '#section-media'}
            data-guide="trip-photos"
          >
            <Image size={16} aria-hidden />
            {t('catalogChangePhotos')}
          </AppLink>
        )}
        {published ? (
          <a
            className="btn"
            target="_blank"
            rel="noopener noreferrer"
            href={websiteHref(row)}
            data-guide="trip-website"
          >
            <ExternalLink size={16} aria-hidden />
            {t('catalogViewOnWebsite')}
          </a>
        ) : (
          <button
            className="btn"
            type="button"
            onClick={() => void preview('t', String(row.slug))}
          >
            <ExternalLink size={16} aria-hidden />
            {t('preview')}
          </button>
        )}
        {canPublish && !archivedView && (
          <button
            className="btn"
            type="button"
            disabled={!!publishing}
            data-guide={published ? 'trip-hide' : 'trip-publish'}
            onClick={() => void changeVisibility(row)}
          >
            {published ? (
              <EyeOff size={16} aria-hidden />
            ) : (
              <Eye size={16} aria-hidden />
            )}
            {t(published ? 'catalogHideTrip' : 'catalogPublishTrip')}
          </button>
        )}
      </div>
    );
  };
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
          {availability(row) && (
            <span className="muted small">{availability(row)}</span>
          )}
        </span>
      ),
    },
    { key: 'price', header: t('mainPrice'), cell: (row) => priceCell(row) },
    { key: 'status', header: t('status'), cell: visibility },
    { key: 'actions', header: t('actions'), cell: rowActions },
  ];
  const menu = (row: Row): MenuItem[] => {
    const name = content(row.title, locale);
    const items: MenuItem[] = [];
    if (archivedView) {
      if (canPublish)
        items.push({
          label: t('unarchive'),
          guide: 'trip-unarchive',
          onSelect: () => void actions.unarchive(row.id).catch(() => {}),
        });
      return items;
    }
    items.push({
      label: t('duplicate'),
      guide: 'trip-duplicate',
      onSelect: () => void actions.duplicate(row.id),
    });
    if (row.status === 'published')
      items.push({
        label: t('preview'),
        onSelect: () => void preview('t', String(row.slug)),
      });
    if (canPublish)
      items.push('separator', {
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
      });
    return items;
  };
  return (
    <div className="page catalog-workflows">
      <PageHeader
        title={t('navTripsPrices')}
        secondary={
          <>
            {canPrice && (
              <button
                type="button"
                className="btn"
                data-guide="trip-bulk-open"
                disabled={!priceList.data}
                onClick={() => setBulk(true)}
              >
                <Sliders size={18} aria-hidden />
                {t('bulkTogether')}
              </button>
            )}
            <button
              type="button"
              className="btn btn-primary page-primary"
              data-guide="trip-create"
              onClick={() => setCreating(true)}
            >
              <Plus size={18} aria-hidden />
              {t('newTrip')}
            </button>
          </>
        }
      />
      {tabs}
      {workflow && (
        <p role="status" className="catalog-workflow-intro">
          {t(workflow)}
        </p>
      )}
      {canPrice && priceList.isError && (
        <p role="alert" className="catalog-workflow-intro">
          {t('catalogPricesUnavailable')}{' '}
          <button
            type="button"
            className="btn"
            onClick={() => void priceList.refetch()}
          >
            {t('retry')}
          </button>
        </p>
      )}
      <DataTable
        caption={t('trips')}
        columns={columns}
        groups={groups}
        rows={grouped ? undefined : filtered}
        getKey={(row) => row.id}
        thumb={(row) => (
          <MediaThumb media={media.get(String(row.coverMediaId))} />
        )}
        mobile={{
          title: (row) => content(row.title, locale) || t('untitled'),
          meta: (row) =>
            [subtitle(row), availability(row)].filter(Boolean).join(' · '),
          actions: (row) => (
            <div className="catalog-mobile-row">
              <div className="catalog-mobile-meta">
                {priceCell(row)}
                {visibility(row)}
              </div>
              {rowActions(row)}
            </div>
          ),
        }}
        menu={menu}
        menuGuide="trip-row-menu"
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
          <div className="catalog-list-filters">
            <div ref={search} data-guide="trips-search">
              <SearchBox
                value={q}
                onChange={setQ}
                placeholder={t('searchTrips')}
              />
            </div>
            <FormField label={t('catalogCategory')}>
              {(props) => (
                <select
                  {...props}
                  value={collection}
                  onChange={(event) => setCollection(event.target.value)}
                >
                  <option value="">{t('catalogAllCategories')}</option>
                  <option value="private-home">{t('onHomePrivate')}</option>
                  {normal.map((category) => (
                    <option key={category.id} value={category.id}>
                      {content(category.name, locale)}
                    </option>
                  ))}
                </select>
              )}
            </FormField>
            <FormField label={t('status')}>
              {(props) => (
                <select
                  {...props}
                  value={status}
                  onChange={(event) =>
                    setFilters({ status: event.target.value })
                  }
                >
                  <option value="">{t('showActive')}</option>
                  <option value="published">{t('published')}</option>
                  <option value="draft">{t('draft')}</option>
                  <option value="archived">{t('archived')}</option>
                </select>
              )}
            </FormField>
            <details
              className="catalog-extra-filters"
              open={Boolean(format || missing) || undefined}
            >
              <summary>{t('filters')}</summary>
              <div>
                <FormField label={t('format')}>
                  {(props) => (
                    <select
                      {...props}
                      value={format}
                      onChange={(event) =>
                        setFilters({ format: event.target.value })
                      }
                    >
                      <option value="">{t('allFormats')}</option>
                      <option value="group">{t('fmtGroup')}</option>
                      <option value="private">{t('privateOnly')}</option>
                      <option value="both">{t('groupOrPrivate')}</option>
                    </select>
                  )}
                </FormField>
                <FormField label={t('catalogNeedsAttention')}>
                  {(props) => (
                    <select
                      {...props}
                      value={missing}
                      onChange={(event) =>
                        setFilters({ missing: event.target.value })
                      }
                    >
                      <option value="">{t('all')}</option>
                      <option value="price">{t('filterMissingPrice')}</option>
                      <option value="cover">{t('filterMissingCover')}</option>
                    </select>
                  )}
                </FormField>
              </div>
            </details>
          </div>
        }
      />
      {bulk && (
        <BulkPriceDialog
          onClose={() => setBulk(false)}
          collections={normal}
          trips={priceList.data?.filter((row) => row.kind === 'trip') ?? []}
        />
      )}
      {editing && (
        <QuickPriceDialog row={editing} onClose={() => setEditing(null)} />
      )}
      {creating && (
        <TripCreateWizard
          collections={normal}
          onClose={() => {
            setCreating(false);
            if (action === 'new') setFilters({ action: '' });
          }}
        />
      )}
    </div>
  );
}
