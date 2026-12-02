import { isCoreLocale, type Locale } from '@stella/shared';
import { bookingArea } from '@stella/shared/i18n/guests';
import { content, rows, type Row } from './content';
import { addDays, dayLabel } from './format';

const replies: Record<string, string> = {
  en: 'Hello {name}, this is Stella Sharm Tours about your request {ref}.\n{trips}\nPickup: {pickup}\nPickup time: [to confirm]',
  it: 'Ciao {name}, siamo Stella Sharm Tours e ti contattiamo per la richiesta {ref}.\n{trips}\nRitiro: {pickup}\nOrario di ritiro: [da confermare]',
  es: 'Hola {name}, somos Stella Sharm Tours y te escribimos sobre tu solicitud {ref}.\n{trips}\nRecogida: {pickup}\nHora de recogida: [por confirmar]',
  fr: 'Bonjour {name}, ici Stella Sharm Tours au sujet de votre demande {ref}.\n{trips}\nPrise en charge : {pickup}\nHeure de prise en charge : [à confirmer]',
  de: 'Hallo {name}, hier ist Stella Sharm Tours zu deiner Anfrage {ref}.\n{trips}\nAbholung: {pickup}\nAbholzeit: [noch zu bestätigen]',
  ru: 'Здравствуйте, {name}! Это Stella Sharm Tours по вашей заявке {ref}.\n{trips}\nМесто трансфера: {pickup}\nВремя трансфера: [уточняется]',
  tr: 'Merhaba {name}, {ref} talebiniz için Stella Sharm Tours olarak yazıyoruz.\n{trips}\nAlınış yeri: {pickup}\nAlınış saati: [teyit edilecek]',
};
/** Trip date = request start date + (dayIndex − 1); dayIndex is 1-based. */
export const tripDate = (start: unknown, dayIndex: unknown) =>
  start ? addDays(String(start), Number(dayIndex ?? 1) - 1) : null;

export function requestWhatsApp(row: Row, items = rows(row.tripItems)) {
  const customerLocale: Locale = isCoreLocale(String(row.locale))
    ? (String(row.locale) as Locale)
    : 'en';
  const dates = items.map((item) => tripDate(row.startDate, item.dayIndex));
  const message = (replies[customerLocale] ?? replies.en!).replace(
    /\{(name|ref|trips|pickup)\}/g,
    (_, key: string) =>
      ({
        name: String(row.name),
        ref: String(row.ref),
        trips: items
          .map(
            (item, index) =>
              (dates[index]
                ? dayLabel(dates[index]!, customerLocale) + ' — '
                : '') + content(item.title, customerLocale),
          )
          .join('\n'),
        pickup: bookingArea(String(row.pickupArea ?? ''), customerLocale),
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
