/**
 * Which WhatsApp line a visitor is sent to, by site language:
 * - Italian → the Italian line (`contacts.whatsapp_italian`, owner 2026-11-29);
 *   if it is empty, the second line, then the main line.
 * - Russian and Turkish → the second line (`contacts.whatsapp_secondary`,
 *   owner 2026-11-26); if it is empty, the main line.
 * - English, French, Spanish, German and every other language → the main line
 *   (`whatsapp_primary`).
 * The numbers themselves stay in the database; only the routing lives here.
 */
const secondaryLineLocales: ReadonlySet<string> = new Set(['it', 'ru', 'tr']);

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
