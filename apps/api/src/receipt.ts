import { z } from 'zod';
import { staffBookingCopy } from '@stella/shared/i18n/booking-messages';
import { bookingGuests } from '@stella/shared/i18n/guests';
import { bundledCoreText } from '@stella/shared/i18n/core-content';
const copy = {
  en: [
    'We received your booking request',
    'Your booking is pending. Our team will contact you to confirm availability.',
  ],
  it: [
    'Abbiamo ricevuto la tua richiesta di prenotazione',
    'La prenotazione è in attesa di conferma. Ti contatteremo per confermare la disponibilità.',
  ],
  es: [
    'Hemos recibido tu solicitud de reserva',
    'Tu reserva está pendiente de confirmación. Te contactaremos para confirmar la disponibilidad.',
  ],
  fr: [
    'Nous avons reçu votre demande de réservation',
    'Votre réservation est en attente. Nous vous contacterons pour confirmer la disponibilité.',
  ],
  de: [
    'Ihre Buchungsanfrage ist eingegangen',
    'Ihre Buchung ist noch offen. Wir melden uns, um die Verfügbarkeit zu bestätigen.',
  ],
  ru: [
    'Мы получили вашу заявку на бронирование',
    'Бронирование пока не подтверждено. Мы свяжемся с вами, чтобы подтвердить наличие мест.',
  ],
  tr: [
    'Rezervasyon talebinizi aldık',
    'Rezervasyonunuz henüz onaylanmadı. Müsaitlik durumunu bildirmek için sizinle iletişime geçeceğiz.',
  ],
} as const;
export function receiptMessage(
  from: string,
  language: string,
  r: {
    id: string;
    ref: string;
    email: string | null;
    start_date: string;
    adults: number;
    children: number;
  },
  titles: ReadonlyArray<
    { en: string } & Partial<Record<keyof typeof copy, string | undefined>>
  >,
) {
  if (!z.email().max(254).safeParse(r.email).success || !r.email) return;
  const base = language.split('-')[0]!;
  const locale = Object.hasOwn(copy, base) ? (base as keyof typeof copy) : 'en';
  const [heading, pending] = copy[locale];
  const labels = staffBookingCopy(locale);
  return {
    from: 'Stella Sharm Tours <' + from + '>',
    to: r.email,
    messageId: '<receipt-' + r.id + '@' + from.split('@')[1] + '>',
    subject: heading + ' · ' + r.ref,
    text: [
      heading,
      '',
      pending,
      '',
      r.ref,
      labels.date + ': ' + r.start_date,
      labels.guests + ': ' + bookingGuests(r.adults, r.children, locale),
      ...titles.map(
        (t) => '• ' + (t[locale] || bundledCoreText(t.en, locale) || t.en),
      ),
      '',
      'Stella Sharm Tours',
    ].join('\n'),
  };
}
