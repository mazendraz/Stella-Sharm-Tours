import { isCoreLocale } from '@stella/shared';
import { bookingArea } from '@stella/shared/i18n/guests';
import { content, rows, type Row } from './content';
import { addDays, dayLabel, TZ } from './format';

const replies: Record<string, string> = {
  en: 'Hello {name}, this is Stella Sharm Tours about your request {ref}.\n{trips}\nPickup: {pickup}\nPickup time: [to confirm]',
  it: 'Ciao {name}, siamo Stella Sharm Tours e ti contattiamo per la richiesta {ref}.\n{trips}\nRitiro: {pickup}\nOrario di ritiro: [da confermare]',
  es: 'Hola {name}, somos Stella Sharm Tours y te escribimos sobre tu solicitud {ref}.\n{trips}\nRecogida: {pickup}\nHora de recogida: [por confirmar]',
  fr: 'Bonjour {name}, ici Stella Sharm Tours au sujet de votre demande {ref}.\n{trips}\nPrise en charge : {pickup}\nHeure de prise en charge : [à confirmer]',
  de: 'Hallo {name}, hier ist Stella Sharm Tours zu deiner Anfrage {ref}.\n{trips}\nAbholung: {pickup}\nAbholzeit: [noch zu bestätigen]',
  ru: 'Здравствуйте, {name}! Это Stella Sharm Tours по вашей заявке {ref}.\n{trips}\nМесто трансфера: {pickup}\nВремя трансфера: [уточняется]',
  tr: 'Merhaba {name}, {ref} talebiniz için Stella Sharm Tours olarak yazıyoruz.\n{trips}\nAlınış yeri: {pickup}\nAlınış saati: [teyit edilecek]',
  ar: 'مرحبًا {name}، معك Stella Sharm Tours بخصوص طلبك رقم {ref}.\n{trips}\nمكان الاستلام: {pickup}\nموعد الاستلام: [سيتم تأكيده]',
};
/** Trip date = request start date + (dayIndex − 1); dayIndex is 1-based. */
export const tripDate = (start: unknown, dayIndex: unknown) =>
  start ? addDays(String(start), Number(dayIndex ?? 1) - 1) : null;

const cairoDay = new Intl.DateTimeFormat('en-CA', {
  timeZone: TZ,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

export function requestTravel(row: Row, items: Row[], now = new Date()) {
  const dates = [
    ...new Set(
      (items.length ? items : [{ dayIndex: 1 }])
        .map((item) => tripDate(row.startDate, item.dayIndex))
        .filter((date): date is string => date !== null),
    ),
  ].sort();
  const past = dates[0] !== undefined && dates[0] < cairoDay.format(now);
  return {
    dates,
    past,
    overdue: past && (row.status === 'new' || row.status === 'contacted'),
  };
}

export const requestDateLabel = (date: string, locale: string) =>
  new Intl.DateTimeFormat(locale, {
    dateStyle: 'medium',
    timeZone: 'UTC',
  }).format(new Date(date + 'T12:00:00Z'));

export function requestWhatsApp(row: Row, items = rows(row.tripItems)) {
  const preferredLocale = String(row.locale ?? '')
    .split('-')[0]!
    .toLowerCase();
  const customerLocale = isCoreLocale(preferredLocale) ? preferredLocale : 'en';
  const replyLocale = preferredLocale === 'ar' ? 'ar' : customerLocale;
  const dates = items.map((item) => tripDate(row.startDate, item.dayIndex));
  const message = (replies[replyLocale] ?? replies.en!).replace(
    /\{(name|ref|trips|pickup)\}/g,
    (_, key: string) =>
      ({
        name: String(row.name),
        ref: String(row.ref),
        trips: items
          .map(
            (item, index) =>
              (dates[index]
                ? (replyLocale === 'ar'
                    ? requestDateLabel(dates[index]!, replyLocale)
                    : dayLabel(dates[index]!, customerLocale)) + ' — '
                : '') + content(item.title, customerLocale),
          )
          .join('\n'),
        pickup:
          replyLocale === 'ar' && row.pickupArea === 'Other'
            ? 'أخرى'
            : bookingArea(String(row.pickupArea ?? ''), customerLocale),
      })[key] ?? '',
  );
  const phone = String(row.phone ?? '');
  const validPhone = /^\+[1-9]\d{7,14}$/.test(phone);
  const href =
    validPhone && !row.anonymizedAt
      ? 'https://wa.me/' +
        phone.slice(1) +
        '?text=' +
        encodeURIComponent(message)
      : null;
  return { phone, validPhone, message, href, customerLocale };
}

export function requestContacts(row: Row, items = rows(row.tripItems)) {
  if (row.anonymizedAt) return { whatsapp: null, call: null, email: null };
  const { phone, validPhone, href } = requestWhatsApp(row, items);
  const email = String(row.email ?? '').trim();
  return {
    whatsapp: href,
    call: validPhone ? 'tel:' + phone : null,
    email: /^[^\s@]+@[^\s@]+$/.test(email)
      ? 'mailto:' + encodeURIComponent(email).replace('%40', '@')
      : null,
  };
}
