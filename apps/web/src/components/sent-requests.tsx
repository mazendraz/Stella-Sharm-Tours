'use client';
import { useCallback, useEffect, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { CalendarDays, RefreshCw, Users, X } from 'lucide-react';
import { WhatsAppIcon } from './whatsapp-icon';
import { useApiOrigin } from './runtime-config';
import {
  forgetSentRequest,
  loadSentRequests,
  requestStatusSchema,
  type RequestStatus,
  type SentRequest,
} from '@/lib/sent-requests';

type Live = RequestStatus | 'loading' | 'unknown';

const statusKey: Record<RequestStatus, string> = {
  received: 'requestStatusReceived',
  in_progress: 'requestStatusInProgress',
  confirmed: 'requestStatusConfirmed',
  completed: 'requestStatusCompleted',
  cancelled: 'requestStatusCancelled',
};

/**
 * "Your requests" in My trip (owner, 2026-11-29): every request this device
 * sent, what it holds and its live status from the team. The status is asked
 * for with the request's own status key, never with guest details.
 */
export function SentRequests() {
  const t = useTranslations();
  const locale = useLocale();
  const apiOrigin = useApiOrigin();
  const [requests, setRequests] = useState<SentRequest[] | null>(null);
  const [live, setLive] = useState<Record<string, Live>>({});

  const refresh = useCallback(
    async (list: SentRequest[]) => {
      setLive(Object.fromEntries(list.map((r) => [r.ref, 'loading'])));
      await Promise.all(
        list.map(async (r) => {
          let next: Live = 'unknown';
          try {
            const response = await fetch(
              new URL('/v1/requests/status', apiOrigin),
              {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ ref: r.ref, token: r.token }),
                cache: 'no-store',
              },
            );
            if (response.ok) {
              const parsed = requestStatusSchema.safeParse(
                await response.json(),
              );
              if (parsed.success) next = parsed.data.status;
            }
          } catch {
            /* Offline: the request still shows, without a status. */
          }
          setLive((s) => ({ ...s, [r.ref]: next }));
        }),
      );
    },
    [apiOrigin],
  );

  useEffect(() => {
    const list = loadSentRequests();
    setRequests(list);
    if (list.length) void refresh(list);
  }, [refresh]);

  if (!requests?.length) return null;

  const day = new Intl.DateTimeFormat(locale, {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  });
  const sentOn = new Intl.DateTimeFormat(locale, {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
  const range = (start: string, end: string) => {
    const a = new Date(start + 'T00:00:00Z'),
      b = new Date(end + 'T00:00:00Z');
    return start === end ? day.format(a) : day.formatRange(a, b);
  };

  return (
    <section
      className="sent-requests"
      id="requests"
      aria-labelledby="sent-requests-heading"
    >
      <div className="sent-requests-head">
        <h2 id="sent-requests-heading">{t('myRequests')}</h2>
        <button
          type="button"
          className="icon-button"
          aria-label={t('requestStatusRefresh')}
          onClick={() => void refresh(requests)}
        >
          <RefreshCw size={18} aria-hidden="true" />
        </button>
      </div>
      <ul className="sent-request-list">
        {requests.map((r) => {
          const status = live[r.ref] ?? 'loading';
          return (
            <li key={r.ref}>
              <article className="sent-request">
                <header>
                  <div>
                    <p className="sent-request-ref">
                      <bdi dir="ltr">{r.ref}</bdi>
                    </p>
                    <p className="sent-request-date">
                      {t('requestSentOn', {
                        date: sentOn.format(new Date(r.at)),
                      })}
                    </p>
                  </div>
                  <span
                    className={'request-status status-' + status}
                    role="status"
                  >
                    {status === 'loading'
                      ? t('requestStatusLoading')
                      : status === 'unknown'
                        ? t('requestStatusUnknown')
                        : t(statusKey[status])}
                  </span>
                </header>
                {status !== 'loading' && status !== 'unknown' && (
                  <p className="sent-request-note">
                    {t(statusKey[status] + 'Text')}
                  </p>
                )}
                <ul className="sent-request-items">
                  {r.summary.items.map((item, i) => (
                    <li key={i}>
                      <bdi>{item.title}</bdi>
                      <span>{range(item.start, item.end)}</span>
                    </li>
                  ))}
                </ul>
                <p className="sent-request-meta">
                  <span>
                    <CalendarDays size={16} aria-hidden="true" />
                    {range(r.summary.start, r.summary.end)}
                  </span>
                  <span>
                    <Users size={16} aria-hidden="true" />
                    {t('requestGuests', {
                      adults: r.summary.adults,
                      children: r.summary.children,
                    })}
                  </span>
                </p>
                <div className="sent-request-actions">
                  <a className="button wa" href={r.whatsapp_url}>
                    <WhatsAppIcon size={19} />
                    {t('openWhatsapp')}
                  </a>
                  <button
                    type="button"
                    className="text-link sent-request-forget"
                    onClick={() => {
                      forgetSentRequest(r.ref);
                      setRequests(loadSentRequests());
                    }}
                  >
                    <X size={15} aria-hidden="true" />
                    {t('requestForget')}
                  </button>
                </div>
              </article>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
