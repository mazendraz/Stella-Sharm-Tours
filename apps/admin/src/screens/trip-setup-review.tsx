'use client';
import { locales } from '@stella/shared';
import { useAdmin } from '../lib/admin-context';
import { usePriceText } from '../lib/catalog';
import { languageName, weekday } from '../lib/format';
import { localeSummary } from '../lib/loc';
import type { TripState } from './trip-editor';
import type { SetupProblem, SetupStep } from './trip-workflow';

export function TripSetupReview({
  values,
  category,
  canPrices,
  canPublish,
  problems,
  onFix,
}: {
  values: TripState;
  category: string;
  canPrices: boolean;
  canPublish: boolean;
  problems: SetupProblem[];
  onFix: (step: SetupStep) => void;
}) {
  const { t, locale } = useAdmin();
  const priceText = usePriceText();
  const fields = localeSummary(values);
  const price = values.prices.rows.find((row) => row.isPrimary);
  const format = { group: 'fmtGroup', private: 'fmtPrivate', both: 'fmtBoth' }[
    values.format.format
  ];
  const days = [...values.schedule.runDays]
    .sort((a, b) => a - b)
    .map((day) => weekday(day, locale, 'long'));
  return (
    <>
      <dl className="trip-review-facts">
        <div>
          <dt>{t('title')}</dt>
          <dd>
            <bdi>{values.basics.title.raw.en}</bdi>
          </dd>
        </div>
        <div>
          <dt>{t('catalogCategory')}</dt>
          <dd>{category || t('tripWizardChooseCategory')}</dd>
        </div>
        <div>
          <dt>{t('format')}</dt>
          <dd>{format ? t(format) : '—'}</dd>
        </div>
        {canPrices && (
          <div>
            <dt>{t('prices')}</dt>
            <dd>
              {price
                ? priceText(
                    { amountEur: price.amount, unit: price.unit },
                    price.onRequest || values.schedule.onRequest,
                  )
                : t('onRequest')}
            </dd>
          </div>
        )}
        <div>
          <dt>{t('schedule')}</dt>
          <dd>
            {values.schedule.onRequest
              ? t('onRequest')
              : days.length
                ? new Intl.ListFormat(locale).format(days)
                : t('tripWizardNotAdded')}
          </dd>
        </div>
        <div>
          <dt>{t('coverImage')}</dt>
          <dd>{values.media.cover ? t('ready') : t('tripWizardNotAdded')}</dd>
        </div>
      </dl>
      {problems.length > 0 && (
        <ul className="trip-review-problems" aria-label={t('fixErrors')}>
          {problems.map(({ step, message }) => (
            <li key={message}>
              {step !== 'prices' || canPrices ? (
                <button
                  type="button"
                  className="btn"
                  onClick={() => onFix(step)}
                >
                  {t(message)}
                </button>
              ) : (
                t(message)
              )}
            </li>
          ))}
        </ul>
      )}
      <h3>{t('translations')}</h3>
      <ul className="trip-review-languages" role="list">
        {locales.map((code) => {
          const state = fields[code];
          const problems = [
            state.missing && t('nMissing', { n: state.missing }),
            state.stale && t('nStale', { n: state.stale }),
            state.machine && t('nMachine', { n: state.machine }),
          ].filter(Boolean);
          return (
            <li key={code}>
              <strong>{languageName(code, locale)}</strong>
              <span>
                {code === 'en'
                  ? t('tripPrimaryLanguage')
                  : problems.length
                    ? new Intl.ListFormat(locale).format(problems as string[])
                    : t('ready')}
              </span>
            </li>
          );
        })}
      </ul>
      {!canPublish && (
        <p className="muted">{t('tripWizardManagerPublishes')}</p>
      )}
    </>
  );
}
