'use client';
import { guestLimit } from '@stella/shared/price';
import { TelegramIcon } from './telegram-icon';
import { telegram } from '@/lib/telegram';
import { WhatsAppIcon } from '@/components/whatsapp-icon';
import { useEffect, useRef, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { Check } from 'lucide-react';
import type { FormEvent } from 'react';
import type { ShellSite } from '@stella/shared/card-trip';
import {
  bookingSchema,
  confirmationSchema,
  quoteChangedSchema,
  minBookingDate,
  maxBookingDate,
  quoteSchema,
  requiresPrivateRequest,
  stayDays,
  type Booking,
  type Confirmation,
  type Quote,
  type QuoteInput,
  submissionDetails,
} from '@stella/shared/booking';
import { lastPlannedDay, planDays } from '@stella/shared/days';
import { normalizeBookingPhone } from '@stella/shared/phone';
import { money, track, whatsapp } from '@/lib/links';
import { bookingSubmissionId, bookingTabSeed } from '@/lib/booking-submission';
import { tripTotals } from '@/lib/multi-trip';
import { Panel, Stepper } from './primitives';
import { useTripStore } from './store';
import { Content } from './text';
import { DateRange } from './date-range';
import { countries, popular } from './countries';
import { CountryPicker } from './country-picker';
import { useApiOrigin } from './runtime-config';
import { useCurrency } from './currency';
import { RequestSummaryCard } from './request-summary';
import type { RequestSummary } from '@/lib/request-summary';
import { rememberSentRequest, statusTokenSchema } from '@/lib/sent-requests';

/** The chat the guest picked; 'copy' copies the message instead. */
type Channel = 'whatsapp' | 'telegram' | 'copy';
const channels: readonly string[] = ['whatsapp', 'telegram', 'copy'];

export default function RequestSheet({
  site,
}: {
  site: Pick<
    ShellSite,
    'pickup_areas' | 'booking_min_days_ahead' | 'booking_mode'
  > | null;
}) {
  // Direct messaging (default, owner 2026-12): the guest's WhatsApp or
  // Telegram message is the booking; the request is also recorded as a
  // pending inquiry. Dashboard: the saved request and its reference lead.
  const mode = site?.booking_mode ?? 'direct';
  const currency = useCurrency();
  const apiOrigin = useApiOrigin();
  const t = useTranslations(),
    locale = useLocale(),
    router = useRouter(),
    number = useTripStore((s) => s.whatsappNumber);
  const state = useTripStore((s) => s.request),
    rest = useTripStore((s) => s.rest),
    form = useRef<HTMLFormElement>(null),
    dateField = useRef<HTMLFieldSetElement>(null);
  const limit = guestLimit(state?.trips ?? []);
  const [adults, setAdults] = useState(Math.min(limit, state?.adults ?? 1)),
    [children, setChildren] = useState(0),
    [ages, setAges] = useState<string[]>([]),
    [pickedFormat, setFormat] = useState<'group' | 'private'>(
      state?.format ?? 'group',
    ),
    [date, setDate] = useState(''),
    [end, setEnd] = useState(''),
    [country, setCountry] = useState(() => {
      // Visitor's region from the browser (en-GB → GB), else the site language.
      const region =
        typeof navigator !== 'undefined'
          ? navigator.language.split('-')[1]?.toUpperCase()
          : undefined;
      return countries.some(([c]) => c === region)
        ? region!
        : (popular[locale]?.[0] ?? '');
    }),
    [countryOpen, setCountryOpen] = useState(false),
    [phoneInput, setPhoneInput] = useState(''),
    [area, setArea] = useState(''),
    [errors, setErrors] = useState<Record<string, string>>({}),
    [copied, setCopied] = useState(false),
    [fallback, setFallback] = useState(''),
    [priceId, setPriceId] = useState(''),
    [hours, setHours] = useState(1),
    [busy, setBusy] = useState(false),
    [ready, setReady] = useState(false),
    [failure, setFailure] = useState<
      'requestError' | 'requestRateLimited' | null
    >(null);
  const [quoteAttempt, setQuoteAttempt] = useState(0);
  const [quoteResult, setQuoteResult] = useState<{
    key: string;
    date: string;
    value: Quote | null;
    revised?: boolean;
  } | null>(null);
  const [success, setSuccess] = useState<Confirmation | null>(null);
  const [summary, setSummary] = useState<RequestSummary | null>(null);
  // Direct mode: the message that was opened, and the saved reference once
  // the background save answers (it may never, which must not matter).
  const [direct, setDirect] = useState<{
    channel: Channel;
    url: string | null;
    message: string;
  } | null>(null);
  const [recorded, setRecorded] = useState<string | null>(null);
  const opened = useRef(Date.now()),
    tabSeed = useRef<string | null>(null),
    abort = useRef<AbortController | null>(null),
    quoteNotice = useRef<HTMLParagraphElement>(null),
    doneHeading = useRef<HTMLHeadingElement>(null),
    // Details already recorded from this sheet: sending them again (another
    // chat, a second tap) opens the chat but never saves a second request.
    recordedKey = useRef<string | null>(null);
  const privateRequired = requiresPrivateRequest(state?.trips ?? []);
  const format = privateRequired ? 'private' : pickedFormat;
  const agesReady = ages.length === children && !ages.includes('');
  const ageFields =
    children && agesReady ? { child_ages: ages.map(Number) } : {};
  const quoteInput: QuoteInput | null =
    state && date && agesReady
      ? {
          items: state.trips.map((trip) => ({
            trip_slug: trip.slug,
            ...(state.trips.length === 1 && priceId
              ? { price_id: priceId }
              : {}),
            ...(state.trips.length === 1 && hours > 1 ? { hours } : {}),
          })),
          start_date: date,
          rest_days: rest,
          ...(state.preserveOrder ? { preserve_order: true } : {}),
          adults,
          children,
          ...ageFields,
          format,
          locale,
        }
      : null;
  const quoteBody = quoteInput ? JSON.stringify(quoteInput) : '';
  const quoteKey = quoteBody + '/' + quoteAttempt;
  // Date, pickup and guest controls use buttons, so form change alone misses them.
  useEffect(() => {
    setFallback('');
    setCopied(false);
  }, [quoteKey, area, end, country, currency.currency, currency.rate]);
  const currentQuote = quoteResult?.key === quoteKey ? quoteResult : null;
  const quoteChanged = currentQuote?.revised === true;
  const quote = currentQuote?.value;
  const phone = normalizeBookingPhone(phoneInput, country);
  useEffect(() => {
    if (!quoteBody) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const response = await fetch(new URL('/v1/requests/quote', apiOrigin), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: quoteBody,
          credentials: 'same-origin',
          cache: 'no-store',
          signal: controller.signal,
        });
        if (!response.ok) throw new Error('quote');
        const value = quoteSchema.parse(await response.json());
        if (!controller.signal.aborted)
          setQuoteResult({ key: quoteKey, date, value });
      } catch {
        if (!controller.signal.aborted)
          setQuoteResult({ key: quoteKey, date, value: null });
      }
    }, 250);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [apiOrigin, date, quoteBody, quoteKey]);
  useEffect(() => {
    if (quoteChanged) quoteNotice.current?.focus();
  }, [quoteChanged, quote?.quote_id]);
  useEffect(() => () => abort.current?.abort(), []);
  useEffect(() => {
    if (direct) doneHeading.current?.focus();
  }, [direct]);
  useEffect(() => {
    if (!state) return;
    opened.current = Date.now();
    // The API refuses requests sent within 3 s of opening (bot guard).
    setReady(false);
    const timer = setTimeout(() => setReady(true), 3000);
    return () => clearTimeout(timer);
  }, [state]);
  if (!state) return null;
  const trips = state.trips,
    single = trips.length === 1,
    trip = trips[0];
  if (!trip) return null;
  const quotedItem =
    single && quoteResult?.date === date
      ? quoteResult.value?.items[0]
      : undefined;
  const activePriceId =
    priceId &&
    !quoteChanged &&
    quotedItem?.price_options.some((option) => option.id === priceId)
      ? priceId
      : (quotedItem?.selected_price_id ?? '');
  const dateLabel = new Intl.DateTimeFormat(locale, {
    dateStyle: 'medium',
    timeZone: 'UTC',
  });
  const serviceLabel = (start: string, end: string) => {
    const at = (day: string) => new Date(day + 'T12:00:00Z');
    return start === end
      ? dateLabel.format(at(start))
      : dateLabel.formatRange(at(start), at(end));
  };
  const finalService = quote?.items.at(-1);
  const needed = finalService
    ? stayDays(date, finalService.service_end_date)
    : lastPlannedDay(planDays(trips, rest, state.preserveOrder));
  function clearPhoneError() {
    setErrors((current) => {
      if (!current.phone) return current;
      const next = { ...current };
      delete next.phone;
      return next;
    });
  }
  const totals = tripTotals(
    trips.map((x) => x.slug),
    quote?.known_eur ?? 0,
    locale,
    currency,
  );
  async function post(booking: Booking, init: RequestInit = {}) {
    tabSeed.current ??= bookingTabSeed();
    const submissionId = await bookingSubmissionId(booking, tabSeed.current);
    return fetch(new URL('/v1/requests', apiOrigin), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...booking, submission_id: submissionId }),
      credentials: 'same-origin',
      cache: 'no-store',
      ...init,
    });
  }
  /** Keeps a saved request for the done page and My trip's status list. */
  function keep(body: unknown, sent: RequestSummary) {
    const confirmed = confirmationSchema.parse(body);
    const statusKey = statusTokenSchema.safeParse(body);
    try {
      sessionStorage.setItem(
        'stella.confirmation.' + confirmed.ref,
        JSON.stringify({
          ...confirmed,
          summary: sent,
          expires: Date.now() + 30 * 60 * 1000,
        }),
      );
    } catch {
      /* The confirmation remains displayed before navigation. */
    }
    // My trip lists the request with its live status (owner, 2026-11-29).
    if (statusKey.success)
      rememberSentRequest({
        ref: confirmed.ref,
        token: statusKey.data.status_token,
        at: Date.now(),
        whatsapp_url: confirmed.whatsapp_url,
        summary: sent,
      });
    useTripStore.getState().completeRequest(
      confirmed.ref,
      trips.map((trip) => trip.slug),
    );
    return confirmed;
  }
  /**
   * Direct mode: save the pending inquiry in the background. The chat is
   * already open, so a refused, failed or slow save is only reported to
   * analytics; the guest's message reaches the team either way.
   */
  async function record(booking: Booking, sent: RequestSummary) {
    try {
      // keepalive lets the save finish while the chat app takes over.
      let response = await post(booking, { keepalive: true });
      if (response.status === 409) {
        const revised = quoteChangedSchema.safeParse(
          await response.json().catch(() => null),
        );
        // Prices changed since the quote: record with the current one.
        if (revised.success)
          response = await post(
            { ...booking, quote_id: revised.data.quote.quote_id },
            { keepalive: true },
          );
      }
      if (!response.ok) throw new Error('request ' + response.status);
      const confirmed = keep(await response.json(), sent);
      setRecorded(confirmed.ref);
      track('request_submit_ok');
    } catch {
      track('request_submit_error');
    }
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (abort.current || !ready || adults + children > limit) return;

    const data = new FormData(event.currentTarget);
    const submittedPhone = normalizeBookingPhone(
      String(data.get('phone') ?? ''),
      country,
    );
    if (!agesReady) return;
    const parsed = bookingSchema.safeParse({
      ...quoteInput,
      mode: single ? 'single' : 'multi',
      items: (
        quoteInput?.items ?? trips.map((trip) => ({ trip_slug: trip.slug }))
      ).map(({ trip_slug, ...selection }) => ({
        trip_slug,
        ...selection,
        ...(single && priceId
          ? {
              price_id: quote?.items[0]?.price_options.some(
                (option) => option.id === priceId,
              )
                ? priceId
                : undefined,
            }
          : {}),
      })),
      start_date: date,
      quote_id: quote?.quote_id,
      ...(end ? { end_date: end } : {}),
      rest_days: rest,
      adults,
      children,
      ...ageFields,
      format,
      pickup_area: area,
      hotel: String(data.get('hotel') ?? ''),
      name: String(data.get('name') ?? ''),
      phone: submittedPhone,
      email: String(data.get('email') ?? ''),
      notes: String(data.get('notes') ?? ''),
      locale,
      currency: currency.currency,
      hp: String(data.get('website') ?? ''),
      t: opened.current,
    });
    if (!parsed.success) {
      const mapped = Object.fromEntries(
        parsed.error.issues.map((i) => [
          String(i.path[0]),
          t(i.path[0] === 'phone' ? 'phoneInvalid' : 'invalid'),
        ]),
      );
      setErrors(mapped);
      const first = Object.keys(mapped)[0];
      requestAnimationFrame(() => {
        if (first === 'start_date' || first === 'end_date') {
          const dates = dateField.current;
          const enabled = '.range-day:not(:disabled)';
          (
            dates?.querySelector<HTMLButtonElement>(
              enabled + '[aria-pressed=true]',
            ) ?? dates?.querySelector<HTMLButtonElement>(enabled)
          )?.focus();
          return;
        }
        if (first === 'pickup_area') {
          form.current
            ?.querySelector<HTMLElement>('#booking-pickup button')
            ?.focus();
          return;
        }
        const element = form.current?.querySelector<HTMLElement>(
          '[name="' + first + '"]',
        );
        element?.focus();
      });
      return;
    }
    if (!quote) return;
    const lastService = quote.items
      .map((item) => item.service_end_date)
      .sort()
      .at(-1);
    if (end && lastService && end < lastService) {
      setErrors({ end_date: t('planNeeds', { days: needed }) });
      requestAnimationFrame(() =>
        dateField.current
          ?.querySelector<HTMLButtonElement>('.range-day:not(:disabled)')
          ?.focus(),
      );
      return;
    }
    setErrors({});
    const b = parsed.data;
    const lines = quote.items.map((item, i) => {
      const title =
        trips.find((x) => x.slug === item.trip_slug)?.title.text ||
        item.trip_slug;
      const option = item.price_options.find(
        (x) => x.id === item.selected_price_id,
      );
      return [
        String(i + 1) + '. ' + title,
        serviceLabel(item.service_date, item.service_end_date),
        option?.label?.text,
        option?.unit === 'hour' ? t('hours') + ' ' + hours : null,
        item.amount_eur === null
          ? t('onRequest')
          : money(item.amount_eur, locale, currency),
      ]
        .filter(Boolean)
        .join(' · ');
    });
    const message = [
      '*Stella Sharm Tours — ' + t('request') + '*',
      ...lines,
      t('date') +
        ': ' +
        serviceLabel(b.start_date, b.end_date || lastService || b.start_date),
      t(b.format),
      t('requestGuests', { adults: b.adults, children: b.children }),
      b.child_ages?.length
        ? t('childAges') + ': ' + b.child_ages.join(', ')
        : null,
      t('area') + ': ' + b.pickup_area,
      b.hotel && t('hotel') + ': ' + b.hotel,
      t('name') + ': ' + b.name,
      t('phone') + ': ' + b.phone,
      b.email,
      locale,
      b.notes && t('yourNotes') + ': ' + b.notes,
      totals.saving &&
        totals.subtotal + ' · ' + t('multiOffer') + ' (−' + totals.saving + ')',
      quote.estimate_eur === null && quote.known_eur
        ? t('pricedTripsSubtotal') + ': ' + totals.total
        : null,
      t('estimate') +
        ': ' +
        (quote.estimate_eur === null ? t('onRequest') : totals.total),
      t('bestMessage'),
    ]
      .filter(Boolean)
      .join('\n');
    const titles = new Map(trips.map((trip) => [trip.slug, trip.title.text]));
    const sent: RequestSummary = {
      name: b.name,
      start: b.start_date,
      end: b.end_date ?? lastService ?? b.start_date,
      adults: b.adults,
      children: b.children,
      format: b.format,
      area: b.pickup_area,
      hotel: b.hotel ?? '',
      items: quote.items.map((item) => ({
        title: titles.get(item.trip_slug) ?? item.trip_slug,
        start: item.service_date,
        end: item.service_end_date,
        amount: item.amount_eur,
      })),
      known: quote.known_eur,
      estimate: quote.estimate_eur,
    };
    setSummary(sent);
    if (mode === 'dashboard') {
      await submitToDashboard(b, sent);
      return;
    }
    const submitter = (
      event.nativeEvent as SubmitEvent
    ).submitter?.getAttribute('value');
    const channel = (
      submitter && channels.includes(submitter) ? submitter : 'whatsapp'
    ) as Channel;
    const url =
      channel === 'telegram'
        ? telegram(locale, message)
        : channel === 'whatsapp'
          ? whatsapp(number, message)
          : null;
    // Open the chat first, inside the tap, so no pop-up blocker stops it and
    // no database or e-mail problem can delay it.
    if (url) window.open(url, '_blank', 'noopener,noreferrer');
    const key = JSON.stringify(submissionDetails(b));
    if (recordedKey.current !== key) {
      recordedKey.current = key;
      void record(b, sent);
    }
    if (!url) {
      setFallback(message);
      navigator.clipboard
        ?.writeText(message)
        .then(() => setCopied(true))
        .catch(() => setCopied(false));
      return;
    }
    setFallback('');
    setCopied(false);
    setDirect({ channel, url, message });
  }
  /** Dashboard mode: the saved request leads; WhatsApp follows if wanted. */
  async function submitToDashboard(booking: Booking, sent: RequestSummary) {
    setFailure(null);
    setBusy(true);
    const controller = new AbortController();
    abort.current = controller;
    try {
      const response = await post(booking, { signal: controller.signal });
      if (!response.ok) {
        const problem = await response.json().catch(() => null);
        const revised = quoteChangedSchema.safeParse(problem);
        if (revised.success) {
          setQuoteResult((current) =>
            current?.key === quoteKey
              ? { ...current, value: revised.data.quote, revised: true }
              : current,
          );
          return;
        }
        if (problem?.error?.code === 'PICKUP_AREA_INVALID') {
          setErrors({ pickup_area: t('invalid') });
          setArea('');
          router.refresh();
          form.current
            ?.querySelector<HTMLElement>('#booking-pickup button')
            ?.focus();
        } else {
          setFailure(
            response.status === 429 ? 'requestRateLimited' : 'requestError',
          );
        }
        track('request_submit_error');
        return;
      }
      const confirmed = keep(await response.json(), sent);
      track('request_submit_ok');
      setSuccess(confirmed);
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return;
      track('request_submit_error');
      setFailure('requestError');
    } finally {
      abort.current = null;
      setBusy(false);
    }
  }

  const field = (
    name: string,
    label: string,
    type = 'text',
    required = false,
  ) => (
    <div className="field">
      <label htmlFor={'booking-' + name}>{label}</label>
      <input
        id={'booking-' + name}
        name={name}
        type={type}
        required={required}
        maxLength={name === 'name' ? 80 : name === 'email' ? 254 : 150}
        autoComplete={
          name === 'name' ? 'name' : name === 'email' ? 'email' : 'off'
        }
        aria-invalid={!!errors[name]}
        aria-describedby={errors[name] ? 'error-' + name : undefined}
      />
      {errors[name] && (
        <p className="field-error" id={'error-' + name}>
          {errors[name]}
        </p>
      )}
    </div>
  );
  return (
    <Panel
      open
      onClose={() => useTripStore.getState().closeRequest()}
      title={t(success ? 'sent' : direct ? 'messageReady' : 'requestTrip')}
      returnTo={state.opener}
      onEscapeKeyDown={(event) => {
        if (!countryOpen) return;
        event.preventDefault();
        setCountryOpen(false);
      }}
    >
      <div className="request-body">
        {success ? (
          <div className="confirmation">
            <span className="confirmation-badge" aria-hidden="true">
              <Check size={26} strokeWidth={2.4} />
            </span>
            <h2>{t('sent')}</h2>
            <p>{t('sentSub')}</p>
            {summary ? (
              <RequestSummaryCard reference={success.ref} summary={summary} />
            ) : (
              <pre>{success.message}</pre>
            )}
            <div className="confirmation-actions">
              <a className="button wa" href={success.whatsapp_url}>
                <WhatsAppIcon size={19} />
                {t('openWhatsapp')}
              </a>
              <button
                className="button line"
                onClick={() => {
                  useTripStore.getState().closeRequest();
                  router.push('/' + locale + '/request/done/' + success.ref);
                }}
              >
                {t('close')}
              </button>
            </div>
          </div>
        ) : direct ? (
          <div className="confirmation">
            <span className="confirmation-badge" aria-hidden="true">
              <Check size={26} strokeWidth={2.4} />
            </span>
            <h2 ref={doneHeading} tabIndex={-1}>
              {t('messageReady')}
            </h2>
            <p>{t('messageReadySub')}</p>
            {recorded && summary ? (
              <RequestSummaryCard reference={recorded} summary={summary} />
            ) : (
              <pre className="message-preview">{direct.message}</pre>
            )}
            <div className="confirmation-actions">
              {direct.url && (
                <a
                  className={
                    'button ' + (direct.channel === 'telegram' ? 'tg' : 'wa')
                  }
                  href={direct.url}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {direct.channel === 'telegram' ? (
                    <TelegramIcon />
                  ) : (
                    <WhatsAppIcon size={19} />
                  )}
                  {t(
                    direct.channel === 'telegram'
                      ? 'openTelegram'
                      : 'openWhatsapp',
                  )}
                </a>
              )}
              <button
                className="button line"
                onClick={() => useTripStore.getState().closeRequest()}
              >
                {t('close')}
              </button>
            </div>
          </div>
        ) : (
          <>
            <p className="kicker">{t('request')}</p>
            <h2>{single ? <Content value={trip.title} /> : t('myTrip')}</h2>
            <p className="small-text">{t('noPayment')}</p>
            <p>{t('priceNote')}</p>
            <form
              onChange={() => {
                setFallback('');
                setCopied(false);
              }}
              ref={form}
              onSubmit={submit}
              noValidate
            >
              <fieldset>
                <legend>{t('format')}</legend>
                {privateRequired ? (
                  <div>
                    <strong>{t('private')}</strong>
                    <p className="small-text">{t('privateRequired')}</p>
                  </div>
                ) : (
                  <div className="segmented">
                    {(['group', 'private'] as const).map((m) => (
                      <button
                        type="button"
                        key={m}
                        aria-pressed={format === m}
                        className={m === format ? 'active' : ''}
                        onClick={() => setFormat(m)}
                      >
                        {t(m)}
                      </button>
                    ))}
                  </div>
                )}
              </fieldset>
              <DateRange
                ref={dateField}
                start={date}
                end={end}
                min={minBookingDate(undefined, site?.booking_min_days_ahead)}
                max={maxBookingDate()}
                needed={needed}
                error={errors.start_date ?? errors.end_date}
                onChange={(a, b) => {
                  if (a !== date) setPriceId('');
                  setDate(a);
                  setEnd(b);
                  if (errors.start_date || errors.end_date) {
                    setErrors(
                      ({ start_date: _start, end_date: _end, ...rest }) => rest,
                    );
                  }
                }}
              />
              <Stepper
                label={t('adults')}
                value={adults}
                onChange={setAdults}
                max={Math.min(60, limit - children)}
                min={1}
              />
              <Stepper
                label={t('children')}
                value={children}
                onChange={(n) => {
                  setChildren(n);
                  setAges((old) =>
                    Array.from({ length: n }, (_, i) => old[i] ?? ''),
                  );
                }}
                max={Math.min(40, limit - adults)}
              />
              {ages.map((age, i) => (
                <label className="field" key={i}>
                  {t('childAges')} {i + 1}
                  <select
                    required
                    value={age}
                    onChange={(e) => {
                      const value = e.target.value;
                      setAges((old) =>
                        old.map((a, j) => (i === j ? value : a)),
                      );
                    }}
                  >
                    <option value="">—</option>
                    {Array.from({ length: 18 }, (_, n) => (
                      <option key={n} value={n}>
                        {n}
                      </option>
                    ))}
                  </select>
                </label>
              ))}
              {quotedItem && quotedItem.price_options.length > 1 && (
                <fieldset className="price-options">
                  <legend>{t('priceOption')}</legend>
                  <div className="price-option-list">
                    {quotedItem.price_options.map((p) => {
                      const active = p.id === activePriceId;
                      return (
                        <button
                          type="button"
                          key={p.id}
                          className={'price-option' + (active ? ' active' : '')}
                          data-price-id={p.id}
                          aria-pressed={active}
                          onClick={() => setPriceId(p.id)}
                        >
                          <span
                            className="price-option-mark"
                            aria-hidden="true"
                          />
                          <span className="price-option-label">
                            {p.label?.text ??
                              t(p.unit === 'group' ? 'groupUnit' : p.unit)}
                          </span>
                          <strong>
                            {p.amount_eur === null ? (
                              t('onRequest')
                            ) : (
                              <bdi>{money(p.amount_eur, locale, currency)}</bdi>
                            )}
                          </strong>
                        </button>
                      );
                    })}
                  </div>
                </fieldset>
              )}
              {quotedItem?.price_options.some(
                (p) => p.id === activePriceId && p.unit === 'hour',
              ) && (
                <Stepper
                  label={t('hours')}
                  min={1}
                  max={24}
                  value={hours}
                  onChange={setHours}
                />
              )}
              <fieldset
                id="booking-pickup"
                aria-describedby={
                  errors.pickup_area ? 'pickup-error' : undefined
                }
              >
                <legend>{t('area')}</legend>
                <div className="pickup-chips">
                  {(site?.pickup_areas ?? []).map((a) => (
                    <button
                      type="button"
                      className={'chip ' + (area === a ? 'active' : '')}
                      aria-pressed={area === a}
                      key={a}
                      onClick={() => {
                        setArea(a);
                        setErrors((current) => ({
                          ...current,
                          pickup_area: '',
                        }));
                      }}
                    >
                      {a === 'Other' ? t('other') : a}
                    </button>
                  ))}
                </div>
                {!site?.pickup_areas.length && <p>{t('unavailableSub')}</p>}
                {errors.pickup_area && (
                  <p className="field-error" id="pickup-error">
                    {errors.pickup_area}
                  </p>
                )}
              </fieldset>
              {field('hotel', t('hotel'))}
              {field('name', t('name'), 'text', true)}
              <CountryPicker
                country={country}
                open={countryOpen}
                onOpenChange={setCountryOpen}
                onSelect={(code) => {
                  setCountry(code);
                  setCountryOpen(false);
                  clearPhoneError();
                }}
              />
              <div className="field">
                <label htmlFor="booking-phone">{t('phone')}</label>
                <input
                  id="booking-phone"
                  name="phone"
                  type="tel"
                  autoComplete="tel"
                  dir="ltr"
                  maxLength={48}
                  required
                  value={phoneInput}
                  onChange={(event) => {
                    setPhoneInput(event.target.value);
                    clearPhoneError();
                  }}
                  aria-invalid={!!errors.phone}
                  aria-describedby={
                    errors.phone
                      ? 'error-phone booking-phone-hint'
                      : 'booking-phone-hint'
                  }
                />
                <p
                  className="small-text"
                  id="booking-phone-hint"
                  aria-live="polite"
                >
                  {phone ? (
                    <>
                      {t('phonePreview')}{' '}
                      <strong>
                        <bdi dir="ltr">{phone}</bdi>
                      </strong>
                    </>
                  ) : (
                    t('phoneHint')
                  )}
                </p>
                {errors.phone && (
                  <p className="field-error" id="error-phone">
                    {errors.phone}
                  </p>
                )}
              </div>
              {field('email', t('email'), 'email')}
              <div className="field">
                <label htmlFor="booking-notes">{t('yourNotes')}</label>
                <textarea id="booking-notes" name="notes" maxLength={1000} />
              </div>
              <div className="honeypot" aria-hidden="true">
                <label htmlFor="website">Website</label>
                <input
                  id="website"
                  name="website"
                  tabIndex={-1}
                  autoComplete="off"
                />
              </div>
              {quote && (
                <ul className="quote-items">
                  {quote.items.map((item) => (
                    <li key={item.trip_slug}>
                      <span>
                        <Content
                          value={
                            trips.find((trip) => trip.slug === item.trip_slug)
                              ?.title ?? null
                          }
                        />
                        <small>
                          <bdi>
                            {serviceLabel(
                              item.service_date,
                              item.service_end_date,
                            )}
                          </bdi>
                        </small>
                      </span>
                      <bdi>
                        {item.amount_eur === null
                          ? t('onRequest')
                          : money(item.amount_eur, locale, currency)}
                      </bdi>
                    </li>
                  ))}
                </ul>
              )}
              <div
                className="estimate-summary"
                aria-live="polite"
                aria-atomic="true"
              >
                {totals.saving && (
                  <div className="estimate-subtotal">
                    <del>{totals.subtotal}</del>
                    <strong>
                      {t('multiOffer')} (−{totals.saving})
                    </strong>
                  </div>
                )}
                {quote?.estimate_eur === null && quote.known_eur > 0 && (
                  <div className="estimate-subtotal">
                    <span>{t('pricedTripsSubtotal')}</span>
                    <bdi>{totals.total}</bdi>
                  </div>
                )}
                <div className="estimate">
                  <span>{t('estimate')}</span>
                  {quote ? (
                    <strong>
                      {quote.estimate_eur === null ? (
                        t('onRequest')
                      ) : (
                        <bdi>{totals.total}</bdi>
                      )}
                    </strong>
                  ) : (
                    <span>
                      {t(
                        !date
                          ? 'quoteChooseDate'
                          : !agesReady
                            ? 'childAges'
                            : currentQuote
                              ? 'quoteUnavailable'
                              : 'quoteLoading',
                      )}
                    </span>
                  )}
                </div>
              </div>
              {date && currentQuote?.value === null && (
                <button
                  type="button"
                  className="button line"
                  onClick={() => setQuoteAttempt((n) => n + 1)}
                >
                  {t('retry')}
                </button>
              )}
              {quoteChanged && (
                <p ref={quoteNotice} tabIndex={-1} role="alert">
                  {t('quoteChanged')}
                </p>
              )}
              {failure && (
                <p role="alert" className="field-error">
                  {t(failure)}
                </p>
              )}
              {mode === 'dashboard' ? (
                <button
                  className="button ink wide"
                  disabled={busy || !ready || !agesReady || (!!date && !quote)}
                >
                  {t(busy ? 'sending' : 'submitRequest')}
                </button>
              ) : (
                <>
                  <p>{t('sendHint')}</p>
                  <button
                    className="button wa wide"
                    value="whatsapp"
                    disabled={
                      !number || !ready || !agesReady || (!!date && !quote)
                    }
                  >
                    <WhatsAppIcon size={19} />
                    {t('sendRequest')}
                  </button>
                  {telegram(locale) && (
                    <button
                      type="submit"
                      value="telegram"
                      className="button tg wide"
                      disabled={!ready || !agesReady || (!!date && !quote)}
                    >
                      <TelegramIcon />
                      {t('sendTelegram')}
                    </button>
                  )}
                  <button
                    className="button line wide"
                    value="copy"
                    disabled={!ready || !agesReady || (!!date && !quote)}
                  >
                    {t(copied && fallback ? 'copiedDetails' : 'copyDetails')}
                  </button>
                  {fallback && (
                    <textarea
                      readOnly
                      aria-label={t('copyDetails')}
                      value={fallback}
                      onFocus={(e) => e.target.select()}
                    />
                  )}
                </>
              )}
            </form>
          </>
        )}
      </div>
    </Panel>
  );
}
