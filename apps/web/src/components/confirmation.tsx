'use client';
import { WhatsAppIcon } from '@/components/whatsapp-icon';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import { Check } from 'lucide-react';
import {
  confirmationSchema,
  type Confirmation as ConfirmationType,
} from '@stella/shared/booking';
import {
  requestSummarySchema,
  type RequestSummary,
} from '@/lib/request-summary';
import { RequestSummaryCard } from './request-summary';
import { findSentRequest } from '@/lib/sent-requests';
export function Confirmation({ reference }: { reference: string }) {
  const t = useTranslations();
  const locale = useLocale();
  const [data, setData] = useState<ConfirmationType | null>(null);
  const [summary, setSummary] = useState<RequestSummary | null>(null);
  const [checked, setChecked] = useState(false);
  useEffect(() => {
    try {
      const raw = JSON.parse(
        sessionStorage.getItem('stella.confirmation.' + reference) ?? 'null',
      );
      if (raw?.expires > Date.now()) {
        const parsed = confirmationSchema.safeParse(raw);
        if (parsed.success) setData(parsed.data);
        const sent = requestSummarySchema.safeParse(raw.summary);
        if (sent.success) setSummary(sent.data);
        return;
      }
      sessionStorage.removeItem('stella.confirmation.' + reference);
    } catch {}
    // Later visits: the request this device saved for My trip.
    const saved = findSentRequest(reference);
    if (saved) {
      setData({
        ref: saved.ref,
        estimate_eur: saved.summary.estimate,
        whatsapp_url: saved.whatsapp_url,
        message: '',
      });
      setSummary(saved.summary);
    }
    setChecked(true);
  }, [reference]);
  return (
    <main className="wrap confirmation-page confirmation" id="main">
      {data ? (
        <span className="confirmation-badge" aria-hidden="true">
          <Check size={26} strokeWidth={2.4} />
        </span>
      ) : (
        <p className="kicker">
          <bdi>{reference}</bdi>
        </p>
      )}
      <h1>{t(data ? 'sent' : 'request')}</h1>
      {(data || checked) && (
        <p>{t(data ? 'sentSub' : 'confirmationMissing')}</p>
      )}
      {!data && checked && (
        // Sent from another device or cleared: My trip and WhatsApp still
        // help, instead of a dead end (owner, 2026-11-29).
        <div className="confirmation-actions">
          <Link className="button ink" href={'/' + locale + '/my-trip'}>
            {t('myRequests')}
          </Link>
          <Link className="button line" href={'/' + locale + '/contact'}>
            {t('contact')}
          </Link>
        </div>
      )}
      {data && (
        <>
          {summary ? (
            <RequestSummaryCard reference={reference} summary={summary} />
          ) : (
            <pre>{data.message}</pre>
          )}
          <div className="confirmation-actions">
            <a className="button wa" href={data.whatsapp_url}>
              <WhatsAppIcon size={19} />
              {t('openWhatsapp')}
            </a>
            <Link className="button line" href={'/' + locale}>
              {t('home')}
            </Link>
          </div>
        </>
      )}
    </main>
  );
}
