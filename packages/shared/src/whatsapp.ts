/**
 * Which WhatsApp line a visitor is sent to, by site language:
 * - English, Russian and Turkish → the second line
 *   (`contacts.whatsapp_secondary`, owner 2026-12-29); if it is empty, the
 *   main line.
 * - French, German, Spanish, Italian and every other language → the main line
 *   (`whatsapp_primary`).
 * - An optional Italian line (`contacts.whatsapp_italian`), empty by default,
 *   replaces the main line for Italian when staff fill it in the admin.
 * The numbers themselves stay in the database; only the routing lives here.
 */
const secondaryLineLocales: ReadonlySet<string> = new Set(['en', 'ru', 'tr']);

export type WhatsAppContacts = {
  whatsapp_primary?: string | null | undefined;
  whatsapp_secondary?: string | null | undefined;
  whatsapp_italian?: string | null | undefined;
};

export function whatsappNumberFor(
  locale: string,
  contacts: WhatsAppContacts | null | undefined,
): string | null {
  const base = locale.toLowerCase().split('-')[0] ?? '';
  const italian = contacts?.whatsapp_italian || null;
  const secondary = contacts?.whatsapp_secondary || null;
  const primary = contacts?.whatsapp_primary || null;
  if (base === 'it' && italian) return italian;
  return secondaryLineLocales.has(base) && secondary ? secondary : primary;
}
