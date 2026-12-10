'use client';
import { useRef, useState } from 'react';
import { ApiError, useAdmin } from '../lib/admin-context';
import { priceUnits } from '../lib/catalog';
import { quickPriceRows, type PriceRow } from '../lib/catalog-pricing';
import { content, rows, type Row } from '../lib/content';
import { money } from '../lib/format';
import { SearchBox } from '../components/ui/data-table';
import { Modal, useConfirm } from '../components/ui/dialog';
import { FieldGroup, FormField, Segmented } from '../components/ui/field';
import { Callout } from '../components/ui/states';
import { usePriceRowText } from './quick-price-dialog';
import './catalog-workflows.css';

type PreviewPrice = {
  id: string;
  tripId: string;
  unit: PriceRow['unit'];
  before: number;
  after: number;
};
type Preview = {
  rows: PreviewPrice[];
  token: string;
  requires_confirmation: boolean;
};

export function BulkPriceDialog({
  onClose,
  collections,
  trips,
}: {
  onClose: () => void;
  collections: Row[];
  trips: Row[];
}) {
  const { t, tp, locale, request, save, errorText } = useAdmin();
  const confirm = useConfirm();
  const rowText = usePriceRowText();
  const [selected, setSelected] = useState<string[]>([]);
  const [units, setUnits] = useState<PriceRow['unit'][]>([]);
  const [search, setSearch] = useState('');
  const [mode, setMode] = useState<'percent' | 'amount'>('percent');
  const [direction, setDirection] = useState<'up' | 'down'>('up');
  const [value, setValue] = useState('');
  const [round, setRound] = useState('1');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState<Preview | null>(null);
  const inFlight = useRef(false);
  const reviewHeading = useRef<HTMLHeadingElement>(null);
  const eligible = trips.filter((trip) =>
    rows(trip.rows).some((row) => row.amountEur != null),
  );
  const eligibleById = new Map(eligible.map((trip) => [trip.id, trip]));
  const selectedRows = selected.flatMap((id) =>
    rows(eligibleById.get(id)?.rows),
  );
  const eligibleUnits = priceUnits.filter((unit) =>
    selectedRows.some((row) => row.unit === unit && row.amountEur != null),
  );
  const selectedUnits = units.filter((unit) => eligibleUnits.includes(unit));
  const changed = preview?.rows.filter((row) => row.before !== row.after) ?? [];
  const affected = new Set(changed.map(({ tripId }) => tripId)).size;
  const pricesById = new Map(
    eligible.flatMap((trip) =>
      quickPriceRows(trip.rows, false).map(({ key, price }) => [key, price]),
    ),
  );
  const needle = search.trim().toLocaleLowerCase(locale);
  const name = (trip: Row | undefined) =>
    content(trip?.title, locale) || t('untitled');
  const matching = eligible.filter(
    (trip) => !needle || name(trip).toLocaleLowerCase(locale).includes(needle),
  );
  const amount = Number(value);
  const signed = (direction === 'down' ? -1 : 1) * amount;
  const adjustment =
    mode === 'percent'
      ? new Intl.NumberFormat(locale, {
          style: 'percent',
          signDisplay: 'always',
          maximumFractionDigits: 2,
        }).format(signed / 100)
      : (signed > 0 ? '+' : '') + money(signed, locale);

  function toggleTrips(ids: string[]) {
    setSelected((current) =>
      ids.every((id) => current.includes(id))
        ? current.filter((id) => !ids.includes(id))
        : [...new Set([...current, ...ids])],
    );
  }

  async function previewChanges() {
    if (inFlight.current) return;
    if (!selected.length || !selectedUnits.length) {
      setError(t('catalogBulkSelectionRequired'));
      return;
    }
    if (selected.length > 200) {
      setError(t('bulkScopeLimit'));
      return;
    }
    if (!(amount > 0 && amount <= 10000)) {
      setError(t('catalogBulkInvalidAmount'));
      return;
    }
    inFlight.current = true;
    setBusy(true);
    setError('');
    try {
      setPreview(
        await request<Preview>('/v1/admin/prices/bulk/preview', 'POST', {
          mode,
          value: signed,
          round: Number(round),
          tripIds: selected,
          units: selectedUnits,
        }),
      );
      requestAnimationFrame(() => reviewHeading.current?.focus());
    } catch (failure) {
      setError(errorText(failure));
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  async function apply() {
    if (!preview || !changed.length || inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setError('');
    try {
      if (
        !(await confirm({
          title: tp('updateNPricesTitle', changed.length),
          body: t('bulkConfirmBody'),
          confirmLabel: tp('updateNPrices', changed.length),
          tone: 'danger',
        }))
      )
        return;
      await save(
        '/v1/admin/prices/bulk/apply',
        'POST',
        {
          token: preview.token,
          confirmLargeChange: preview.requires_confirmation,
        },
        { success: tp('pricesUpdated', changed.length) },
      );
      onClose();
    } catch (failure) {
      if (
        failure instanceof ApiError &&
        ['PREVIEW_STALE', 'PREVIEW_EXPIRED'].includes(failure.code)
      )
        setPreview(null);
      setError(errorText(failure));
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  return (
    <Modal
      title={t('bulk')}
      description={t('catalogPriceAllLanguages')}
      onClose={() => {
        if (!inFlight.current) onClose();
      }}
      size="lg"
    >
      {error && (
        <p className="section-error" role="alert">
          {error}
        </p>
      )}
      {preview ? (
        <section data-guide="trip-bulk-review">
          <h3 ref={reviewHeading} tabIndex={-1}>
            {t('catalogReviewPrices')}
          </h3>
          <p className="muted">
            {t('catalogBulkAffected', {
              count: new Intl.NumberFormat(locale).format(affected),
              change: adjustment,
            })}
          </p>
          <p className="muted">
            {changed.length
              ? tp('pricesWillChange', changed.length)
              : t('catalogNoPriceChanges')}
          </p>
          {preview.requires_confirmation && (
            <Callout tone="warning">{t('confirmLarge')}</Callout>
          )}
          <ul className="catalog-price-list">
            {changed.map((row) => {
              const { label, detail } = rowText({
                label: null,
                ...pricesById.get(row.id),
                unit: row.unit,
              });
              const delta = Number((row.after - row.before).toFixed(2));
              return (
                <li key={row.id} className="catalog-price-review-row">
                  <div>
                    <strong>{name(eligibleById.get(row.tripId))}</strong>
                    <p className="muted small">
                      {[label, detail].filter(Boolean).join(' · ')}
                    </p>
                  </div>
                  <dl className="catalog-price-comparison">
                    <div>
                      <dt>{t('before')}</dt>
                      <dd>{money(row.before, locale)}</dd>
                    </div>
                    <div>
                      <dt>{t('after')}</dt>
                      <dd>
                        <strong>{money(row.after, locale)}</strong>
                      </dd>
                    </div>
                    <div>
                      <dt>{t('catalogPriceDifference')}</dt>
                      <dd>
                        {delta > 0 ? '+' : ''}
                        {money(delta, locale)}
                      </dd>
                    </div>
                  </dl>
                </li>
              );
            })}
          </ul>
          <div className="dialog-actions">
            <button
              type="button"
              className="btn"
              disabled={busy}
              onClick={() => {
                setPreview(null);
                setError('');
              }}
            >
              {t('back')}
            </button>
            <button
              type="button"
              className="btn btn-primary"
              disabled={busy || !changed.length}
              data-guide="trip-bulk-apply"
              onClick={() => void apply()}
            >
              {busy
                ? t('catalogSavingPrices')
                : tp('updateNPrices', changed.length)}
            </button>
          </div>
        </section>
      ) : (
        <form
          data-guide="trip-bulk-select"
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            void previewChanges();
          }}
        >
          <fieldset className="catalog-bulk-fieldset" disabled={busy}>
            <legend>{t('catalogBulkSelectItems')}</legend>
            <p className="muted small">{t('catalogBulkEligible')}</p>
            <div className="catalog-selection-tools">
              <SearchBox
                value={search}
                onChange={setSearch}
                placeholder={t('searchTrips')}
              />
              <button
                className="btn"
                type="button"
                disabled={!matching.length}
                onClick={() => toggleTrips(matching.map((trip) => trip.id))}
              >
                {t(
                  matching.length &&
                    matching.every((trip) => selected.includes(trip.id))
                    ? 'catalogClearMatching'
                    : 'catalogSelectMatching',
                )}
              </button>
            </div>
            <details className="catalog-category-picker">
              <summary>{t('catalogCategories')}</summary>
              <div className="catalog-check-grid">
                {collections.map((collection) => {
                  const ids = eligible
                    .filter((trip) => trip.collectionId === collection.id)
                    .map((trip) => trip.id);
                  if (!ids.length) return null;
                  const count = ids.filter((id) =>
                    selected.includes(id),
                  ).length;
                  return (
                    <label key={collection.id} className="catalog-check">
                      <input
                        type="checkbox"
                        checked={count === ids.length}
                        ref={(input) => {
                          if (input)
                            input.indeterminate =
                              count > 0 && count < ids.length;
                        }}
                        onChange={() => toggleTrips(ids)}
                      />
                      <span>{content(collection.name, locale)}</span>
                    </label>
                  );
                })}
              </div>
            </details>
            <div className="catalog-check-grid catalog-check-scroll">
              {matching.map((trip) => (
                <label key={trip.id} className="catalog-check">
                  <input
                    type="checkbox"
                    checked={selected.includes(trip.id)}
                    onChange={() => toggleTrips([trip.id])}
                  />
                  <span>{name(trip)}</span>
                </label>
              ))}
              {!matching.length && (
                <p className="muted small">{t('catalogBulkNoEligible')}</p>
              )}
            </div>
            <div className="catalog-selection-tools">
              <span role="status" className="small">
                {tp('nSelected', selected.length)}
              </span>
              {!!selected.length && (
                <button
                  className="btn"
                  type="button"
                  onClick={() => {
                    setSelected([]);
                    setUnits([]);
                  }}
                >
                  {t('catalogClearSelection')}
                </button>
              )}
            </div>
          </fieldset>
          <fieldset className="catalog-bulk-fieldset" disabled={busy}>
            <legend>{t('catalogPricingOptions')}</legend>
            {eligibleUnits.length ? (
              <div className="catalog-check-grid">
                {eligibleUnits.map((unit) => (
                  <label key={unit} className="catalog-check">
                    <input
                      type="checkbox"
                      checked={units.includes(unit)}
                      onChange={() =>
                        setUnits((current) =>
                          current.includes(unit)
                            ? current.filter((item) => item !== unit)
                            : [...current, unit],
                        )
                      }
                    />
                    <span>{t('unitName_' + unit)}</span>
                  </label>
                ))}
              </div>
            ) : (
              <p className="muted small">{t('catalogPickTripsFirst')}</p>
            )}
          </fieldset>
          <div className="catalog-adjustment">
            <FieldGroup legend={t('direction')}>
              <Segmented
                label={t('direction')}
                value={direction}
                onChange={setDirection}
                options={[
                  { value: 'up', label: t('increase') },
                  { value: 'down', label: t('decrease') },
                ]}
              />
            </FieldGroup>
            <FieldGroup legend={t('changeBy')}>
              <Segmented
                label={t('changeBy')}
                value={mode}
                onChange={setMode}
                options={[
                  { value: 'percent', label: '%' },
                  { value: 'amount', label: 'EUR' },
                ]}
              />
            </FieldGroup>
            <FormField
              label={t(mode === 'percent' ? 'percentLabel' : 'amountLabel')}
            >
              {(props) => (
                <input
                  {...props}
                  type="number"
                  min="0.01"
                  max="10000"
                  step="0.01"
                  inputMode="decimal"
                  value={value}
                  disabled={busy}
                  onChange={(event) => setValue(event.target.value)}
                />
              )}
            </FormField>
            <FormField label={t('rounding')} hint={t('roundingHint')}>
              {(props) => (
                <select
                  {...props}
                  value={round}
                  disabled={busy}
                  onChange={(event) => setRound(event.target.value)}
                >
                  <option value="0">{t('noRounding')}</option>
                  <option value="1">{t('roundTo', { n: '€1' })}</option>
                  <option value="5">{t('roundTo', { n: '€5' })}</option>
                </select>
              )}
            </FormField>
          </div>
          <div className="dialog-actions">
            <button
              type="button"
              className="btn"
              disabled={busy}
              onClick={onClose}
            >
              {t('cancel')}
            </button>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={busy || !eligible.length}
            >
              {t(busy ? 'loading' : 'previewChanges')}
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
}
