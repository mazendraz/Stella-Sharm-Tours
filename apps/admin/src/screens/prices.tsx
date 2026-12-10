'use client';
import { useState } from 'react';
import { Pencil, Sliders } from 'lucide-react';
import { useAdmin, useData } from '../lib/admin-context';
import { content, type Row } from '../lib/content';
import { dayLabel } from '../lib/format';
import { primaryPrice, usePriceText } from '../lib/catalog';
import { PageHeader } from '../components/ui/page-header';
import { DataTable, SearchBox, type Column } from '../components/ui/data-table';
import { FilterBar } from '../components/ui/filter-bar';
import { BulkPriceDialog } from './bulk-price-dialog';
import { QuickPriceDialog } from './quick-price-dialog';

export function Prices() {
  const { t, tp, locale } = useAdmin(),
    priceText = usePriceText(),
    list = useData<Row[]>('/v1/admin/price-list'),
    collections = useData<Row[]>('/v1/admin/collections'),
    [q, setQ] = useState(''),
    [bulk, setBulk] = useState(false),
    [kind, setKind] = useState(''),
    [editing, setEditing] = useState<Row | null>(null);
  const needle = q.trim().toLocaleLowerCase(locale);
  const visible = (list.data ?? []).filter(
    (row) =>
      (!kind || row.kind === kind) &&
      (!needle ||
        content(row.title, locale).toLocaleLowerCase(locale).includes(needle)),
  );
  // Stable order: collection order, then trip order (as on the Trips page); packages last.
  const cols = (collections.data ?? []).filter(
    (c) => c.kind !== 'private_virtual',
  );
  const groups = cols
    .map((c) => ({
      key: c.id,
      label: content(c.name, locale),
      rows: visible.filter((r) => r.collectionId === c.id),
    }))
    .concat([
      {
        key: 'other',
        label: t('otherCollections'),
        rows: visible.filter((r) => !cols.some((c) => c.id === r.collectionId)),
      },
    ]);
  const primary = (row: Row) => primaryPrice(row.rows);
  const unpriced = (row: Row) =>
    t(
      row.kind === 'package' && !primary(row)
        ? 'sumOfTrips'
        : primary(row)
          ? 'onRequest'
          : 'noPriceYet',
    );
  const columns: Column<Row>[] = [
    {
      key: 'title',
      header: t('tripOrPackage'),
      cell: (row) => (
        <span className="strong">{content(row.title, locale)}</span>
      ),
    },
    {
      key: 'kind',
      header: t('type'),
      className: 'hide-md',
      cell: (row) => (
        <span className="chip">
          {t(row.kind === 'package' ? 'package' : 'trip')}
        </span>
      ),
    },
    {
      key: 'main',
      header: t('mainPrice'),
      cell: (row) =>
        primary(row)?.amountEur == null
          ? unpriced(row)
          : priceText(primary(row)),
    },
    {
      key: 'private',
      header: t('privatePrice'),
      className: 'hide-md',
      cell: (row) =>
        row.format === 'group'
          ? '—'
          : row.format === 'private'
            ? t('fmtPrivate')
            : row.privateSurchargePct != null && !row.privateOnRequest
              ? '+' + Number(row.privateSurchargePct) + '%'
              : t('onRequest'),
    },
    {
      key: 'per',
      header: t('per'),
      cell: (row) =>
        primary(row) ? t('unitName_' + String(primary(row)!.unit)) : '—',
    },
    {
      key: 'valid',
      header: t('validDates'),
      className: 'hide-lg',
      cell: (row) => {
        const main = primary(row);
        if (!main || (!main.validFrom && !main.validTo))
          return <span className="muted">{t('always')}</span>;
        return [main.validFrom, main.validTo]
          .map((d) => (d ? dayLabel(String(d), locale) : '…'))
          .join(' → ');
      },
    },
    { key: 'actions', header: t('actions'), cell: editButton },
  ];
  function editButton(row: Row) {
    if (row.kind === 'package' && !primary(row)) return null;
    return (
      <button
        type="button"
        className="btn"
        data-guide="trip-quick-price"
        aria-label={t('editPriceFor', {
          name: content(row.title, locale) || t('untitled'),
        })}
        onClick={() => setEditing(row)}
      >
        <Pencil size={16} aria-hidden />
        {t('catalogEditPrice')}
      </button>
    );
  }
  return (
    <div className="page">
      <PageHeader
        title={t('prices')}
        description={t('pricesDesc')}
        secondary={
          <button
            type="button"
            className="btn btn-primary"
            data-guide="trip-bulk-open"
            disabled={!list.data}
            onClick={() => setBulk(true)}
          >
            <Sliders size={18} aria-hidden />
            {t('bulk')}
          </button>
        }
      />
      <DataTable
        caption={t('prices')}
        columns={columns}
        groups={groups}
        getKey={(row) => row.id}
        href={(row) =>
          (row.kind === 'package' ? '/packages/' : '/trips/') +
          row.id +
          '#section-' +
          (row.kind === 'package' ? 'price' : 'prices')
        }
        mobile={{
          title: (row) => content(row.title, locale),
          meta: (row) => {
            const main = primary(row);
            return main?.amountEur == null ? unpriced(row) : priceText(main);
          },
          actions: editButton,
        }}
        loading={list.isPending || collections.isPending}
        error={list.isError}
        onRetry={() => void list.refetch()}
        empty={{ title: t('noTripsYet') }}
        filtered={{
          active: !!needle || !!kind,
          title: t('noTripsMatch', { q }),
          onClear: () => {
            setQ('');
            setKind('');
          },
        }}
        count={tp('itemsCount', visible.length)}
        toolbar={
          <FilterBar
            search={
              <SearchBox
                value={q}
                onChange={setQ}
                placeholder={t('searchTrips')}
              />
            }
            active={kind ? 1 : 0}
          >
            <select
              aria-label={t('type')}
              value={kind}
              onChange={(e) => setKind(e.target.value)}
            >
              <option value="">{t('tripsAndPackages')}</option>
              <option value="trip">{t('trips')}</option>
              <option value="package">{t('packages')}</option>
            </select>
          </FilterBar>
        }
      />
      {bulk && (
        <BulkPriceDialog
          onClose={() => setBulk(false)}
          collections={cols}
          trips={list.data ?? []}
        />
      )}
      {editing && (
        <QuickPriceDialog row={editing} onClose={() => setEditing(null)} />
      )}
    </div>
  );
}
