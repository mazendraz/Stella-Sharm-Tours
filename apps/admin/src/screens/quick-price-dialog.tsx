'use client';
import { useRef, useState, type RefObject } from 'react';
import { useAdmin, ApiError } from '../lib/admin-context';
import { content, type Row } from '../lib/content';
import { dayLabel, money } from '../lib/format';
import { isDefaultChildPrice, priceUnits } from '../lib/catalog';
import {
  priceAmount,
  pricePayload,
  quickPriceRows,
  type PriceRow,
} from '../lib/catalog-pricing';
import { useDirtySource, useGuard } from '../lib/guard';
import { Modal, useConfirm } from '../components/ui/dialog';
import { FieldGroup, FormField, Segmented } from '../components/ui/field';
import { AppLink } from '../components/ui/link';
import './catalog-workflows.css';

export function usePriceRowText() {
  const { t, locale } = useAdmin();
  return (
    row: Pick<
      PriceRow,
      'unit' | 'label' | 'minQty' | 'maxQty' | 'validFrom' | 'validTo'
    >,
  ) => {
    const label = content(row.label, locale);
    const unit = t('unitName_' + row.unit);
    const dates =
      row.validFrom || row.validTo
        ? [row.validFrom, row.validTo]
            .map((date) => (date ? dayLabel(date, locale) : '…'))
            .join(' → ')
        : '';
    const capacity =
      row.minQty || row.maxQty
        ? [
            row.minQty && t('minQty') + ' ' + row.minQty,
            row.maxQty && t('maxQty') + ' ' + row.maxQty,
          ]
            .filter(Boolean)
            .join(' · ')
        : '';
    return {
      label: label && label !== unit ? `${label} · ${unit}` : unit,
      detail: [dates, capacity].filter(Boolean).join(' · '),
    };
  };
}

export function QuickPriceDialog({
  row,
  onClose,
}: {
  row: Row;
  onClose: () => void;
}) {
  const { t, locale, save, errorText } = useAdmin();
  const confirm = useConfirm();
  const { confirmLeave } = useGuard();
  const rowText = usePriceRowText();
  const [prices] = useState(() =>
    quickPriceRows(row.rows, row.kind !== 'package'),
  );
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [unit, setUnit] = useState<PriceRow['unit']>('person');
  const [review, setReview] = useState(false);
  const [mainSaved, setMainSaved] = useState(false);
  const [validated, setValidated] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const inFlight = useRef(false);
  const closing = useRef(false);
  const privateDirty = useRef(false);
  const privatePanel = useRef<HTMLDivElement>(null);
  const reviewHeading = useRef<HTMLHeadingElement>(null);
  const close = async () => {
    if (inFlight.current || closing.current) return;
    closing.current = true;
    try {
      if (await confirmLeave()) onClose();
    } finally {
      closing.current = false;
    }
  };
  const name = content(row.title, locale) || t('untitled');
  const published = row.status === 'published';
  const proposed = prices.map((entry) =>
    entry.key === 'main'
      ? { ...entry, price: { ...entry.price, unit } }
      : entry,
  );
  const changes = proposed.flatMap(({ key, price }) => {
    if (drafts[key] === undefined) return [];
    const amount = priceAmount(drafts[key]);
    return amount !== undefined && amount !== price.amountEur
      ? [{ key, price, amount }]
      : [];
  });
  const displayAmount = (amount: number | null, price: PriceRow) =>
    money(amount, locale) ??
    t(isDefaultChildPrice(price) ? 'sameAsAdult' : 'onRequest');
  const mainDirty =
    !mainSaved &&
    proposed.some(
      ({ key, price }) =>
        drafts[key] !== undefined &&
        priceAmount(drafts[key]) !== price.amountEur,
    );
  useDirtySource('quick-price', mainDirty ? [t('prices')] : []);

  async function savePrices() {
    if (inFlight.current || !review || !changes.length) return;
    inFlight.current = true;
    setBusy(true);
    setError('');
    const send = (confirmed = false) =>
      save(
        '/v1/admin/trips/' + row.id + '/prices',
        'PUT',
        {
          rows: pricePayload(proposed, drafts),
          ...(confirmed ? { confirmLargeChange: true } : {}),
        },
        { success: t('priceUpdated') },
      );
    try {
      try {
        await send();
      } catch (failure) {
        if (
          !(failure instanceof ApiError) ||
          failure.code !== 'PRICE_CONFIRMATION_REQUIRED'
        )
          throw failure;
        if (
          !(await confirm({
            title: t('largePriceTitle'),
            body: t('confirmLarge'),
            confirmLabel: t('savePrices'),
          }))
        )
          return;
        await send(true);
      }
      if (privateDirty.current) {
        setMainSaved(true);
        setReview(false);
        requestAnimationFrame(() =>
          privatePanel.current?.querySelector('summary')?.focus(),
        );
      } else onClose();
    } catch (failure) {
      setError(errorText(failure));
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  return (
    <Modal
      title={t('editPriceFor', { name })}
      description={t('catalogPriceAllLanguages')}
      onClose={() => void close()}
      size="lg"
    >
      <div data-guide="trip-price-dialog">
        {error && (
          <p className="section-error" role="alert">
            {error}
          </p>
        )}
        {mainSaved ? (
          <p role="status">{t('priceUpdated')}</p>
        ) : review ? (
          <section data-guide="trip-price-review">
            <h3 ref={reviewHeading} tabIndex={-1}>
              {t('catalogReviewPrices')}
            </h3>
            <p className="muted small">
              {t(published ? 'catalogPriceLive' : 'catalogPriceHidden')}
            </p>
            <ul className="catalog-price-list">
              {changes.map(({ key, price, amount }) => {
                const { label, detail } = rowText(price);
                const delta =
                  amount == null || price.amountEur == null
                    ? null
                    : Number((amount - price.amountEur).toFixed(2));
                return (
                  <li key={key} className="catalog-price-review-row">
                    <div>
                      <strong>{label}</strong>
                      {detail && <p className="muted small">{detail}</p>}
                    </div>
                    <dl className="catalog-price-comparison">
                      <div>
                        <dt>{t('before')}</dt>
                        <dd>{displayAmount(price.amountEur, price)}</dd>
                      </div>
                      <div>
                        <dt>{t('after')}</dt>
                        <dd>
                          <strong>{displayAmount(amount, price)}</strong>
                        </dd>
                      </div>
                      {delta != null && (
                        <div>
                          <dt>{t('catalogPriceDifference')}</dt>
                          <dd>
                            {delta > 0 ? '+' : ''}
                            {money(delta, locale)}
                          </dd>
                        </div>
                      )}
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
                onClick={() => setReview(false)}
              >
                {t('back')}
              </button>
              <button
                type="button"
                className="btn btn-primary"
                disabled={busy}
                data-guide="trip-price-save"
                onClick={() => void savePrices()}
              >
                {t(
                  busy
                    ? 'catalogSavingPrices'
                    : published
                      ? 'catalogUpdateLivePrice'
                      : 'savePrices',
                )}
              </button>
            </div>
          </section>
        ) : (
          <form
            noValidate
            onSubmit={(event) => {
              event.preventDefault();
              if (inFlight.current) return;
              setValidated(true);
              if (
                !changes.length ||
                Object.values(drafts).some(
                  (value) => priceAmount(value) === undefined,
                )
              )
                return;
              setReview(true);
              requestAnimationFrame(() => reviewHeading.current?.focus());
            }}
          >
            <ul className="catalog-price-list">
              {proposed.map(({ key, price }) => {
                const { label, detail } = rowText(price);
                const draft = drafts[key];
                return (
                  <li
                    key={key}
                    className="catalog-price-edit-row"
                    data-guide={
                      // The headline fare: a new 'main' row, or the trip's
                      // existing primary row (keyed by its id).
                      key === 'main' || price.isPrimary
                        ? 'trip-price-main'
                        : isDefaultChildPrice(price)
                          ? 'trip-price-child'
                          : undefined
                    }
                  >
                    <div>
                      <strong>{label}</strong>
                      {detail && <p className="muted small">{detail}</p>}
                      <p className="muted small">
                        {t('previousPrice', {
                          price: displayAmount(price.amountEur, price),
                        })}
                      </p>
                    </div>
                    {key === 'main' && (
                      <FormField label={t('unit')}>
                        {(props) => (
                          <select
                            {...props}
                            value={unit}
                            onChange={(event) =>
                              setUnit(event.target.value as PriceRow['unit'])
                            }
                          >
                            {priceUnits
                              .filter((option) => option !== 'child')
                              .map((option) => (
                                <option key={option} value={option}>
                                  {t('unitName_' + option)}
                                </option>
                              ))}
                          </select>
                        )}
                      </FormField>
                    )}
                    <FormField
                      label={t('catalogNewPrice')}
                      hint={
                        isDefaultChildPrice(price)
                          ? t('childPriceHint')
                          : undefined
                      }
                      error={
                        validated &&
                        draft !== undefined &&
                        priceAmount(draft) === undefined
                          ? t('pricesInvalidAmount')
                          : undefined
                      }
                    >
                      {(props) => (
                        <input
                          {...props}
                          type="number"
                          min={0}
                          max={99999999}
                          step="0.01"
                          inputMode="decimal"
                          aria-label={t('catalogNewPriceFor', { label })}
                          value={
                            draft === 'NaN'
                              ? ''
                              : (draft ?? price.amountEur ?? '')
                          }
                          onChange={(event) =>
                            setDrafts({
                              ...drafts,
                              [key]: event.target.validity.badInput
                                ? 'NaN'
                                : event.target.value,
                            })
                          }
                        />
                      )}
                    </FormField>
                  </li>
                );
              })}
            </ul>
            <div className="dialog-actions">
              <button
                type="button"
                className="btn"
                onClick={() => void close()}
              >
                {t('cancel')}
              </button>
              <button
                type="submit"
                className="btn btn-primary"
                data-guide="trip-price-review-action"
              >
                {t('catalogReviewPrices')}
              </button>
            </div>
            {validated &&
              !changes.length &&
              !Object.values(drafts).some(
                (value) => priceAmount(value) === undefined,
              ) && (
                <p className="muted small" role="status">
                  {t('catalogNoPriceChanges')}
                </p>
              )}
          </form>
        )}
        {row.format === 'both' && row.kind !== 'package' && (
          <div hidden={review} ref={privatePanel}>
            <PrivatePriceForm
              row={row}
              inFlight={inFlight}
              dirtyRef={privateDirty}
            />
          </div>
        )}
      </div>
    </Modal>
  );
}

function PrivatePriceForm({
  row,
  inFlight,
  dirtyRef,
}: {
  row: Row;
  inFlight: RefObject<boolean>;
  dirtyRef: RefObject<boolean>;
}) {
  const { t, uiLocale, save, errorText } = useAdmin();
  const confirm = useConfirm();
  const [current, setCurrent] = useState<number | null>(
    row.privateOnRequest || row.privateSurchargePct == null
      ? null
      : Number(row.privateSurchargePct),
  );
  const [mode, setMode] = useState<'request' | 'supplement'>(
    current === null ? 'request' : 'supplement',
  );
  const [input, setInput] = useState(current === null ? '' : String(current));
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const next = mode === 'request' ? null : priceAmount(input);
  const invalid = mode === 'supplement' && (next == null || next > 999);
  const formatRate = (rate: number | null) =>
    rate === null
      ? t('onRequest')
      : new Intl.NumberFormat(uiLocale, {
          style: 'percent',
          signDisplay: 'always',
          maximumFractionDigits: 2,
        }).format(rate / 100);
  const dirty = invalid ? mode === 'supplement' : next !== current;
  dirtyRef.current = dirty;
  useDirtySource('quick-private-price', dirty ? [t('privatePrice')] : []);
  return (
    <details
      className="catalog-private-price"
      data-guide="trip-quick-private-price"
    >
      <summary>
        {t('catalogEditPrivatePricing')} · {formatRate(current)}
      </summary>
      <form
        onSubmit={async (event) => {
          event.preventDefault();
          if (
            inFlight.current ||
            invalid ||
            next === undefined ||
            next === current
          )
            return;
          inFlight.current = true;
          setBusy(true);
          setError('');
          try {
            if (
              next != null &&
              current != null &&
              Math.abs(next - current) / (100 + current) > 0.4 &&
              !(await confirm({
                title: t('largePriceTitle'),
                body: t('confirmLarge'),
                confirmLabel: t('savePrices'),
              }))
            )
              return;
            await save(
              '/v1/admin/trips/' + row.id + '/basics',
              'PATCH',
              {
                privateOnRequest: mode === 'request',
                privateSurchargePct: next,
              },
              { success: t('priceUpdated') },
            );
            setCurrent(next);
          } catch (failure) {
            setError(errorText(failure));
          } finally {
            inFlight.current = false;
            setBusy(false);
          }
        }}
      >
        <FieldGroup
          legend={t('privatePrice')}
          hint={t('privateSupplementHint')}
        >
          <Segmented
            value={mode}
            label={t('privatePrice')}
            options={[
              { value: 'request', label: t('privateOnRequestOpt') },
              { value: 'supplement', label: t('privateSupplementOpt') },
            ]}
            onChange={setMode}
            disabled={busy}
          />
          {mode === 'supplement' && (
            <FormField label={t('privateSupplement')}>
              {(props) => (
                <input
                  {...props}
                  type="number"
                  min={0}
                  max={999}
                  step="0.01"
                  required
                  inputMode="decimal"
                  value={input}
                  disabled={busy}
                  onChange={(event) => setInput(event.target.value)}
                />
              )}
            </FormField>
          )}
        </FieldGroup>
        {error && (
          <p className="section-error" role="alert">
            {error}
          </p>
        )}
        <dl className="catalog-price-comparison">
          <div>
            <dt>{t('before')}</dt>
            <dd>{formatRate(current)}</dd>
          </div>
          <div>
            <dt>{t('after')}</dt>
            <dd>{invalid || next === undefined ? '—' : formatRate(next)}</dd>
          </div>
        </dl>
        <div className="dialog-actions">
          <AppLink
            href={'/trips/' + row.id + '#section-format'}
            className="btn"
          >
            {t('formatAudience')}
          </AppLink>
          <button
            type="submit"
            className="btn btn-primary"
            disabled={busy || invalid || !dirty}
            data-guide="trip-quick-private-save"
          >
            {t(busy ? 'catalogSavingPrices' : 'savePrices')}
          </button>
        </div>
      </form>
    </details>
  );
}
