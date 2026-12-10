import { isCoreLocale, locales, type Locale } from '@stella/shared';

export type AdminLocale = Locale | 'ar';
export const adminLocales: readonly AdminLocale[] = [
  'en',
  'ar',
  ...locales.filter((code) => code !== 'en'),
];
export const adminLocale = (value: string | undefined): AdminLocale =>
  value === 'ar' || (value && isCoreLocale(value)) ? value : 'en';
export const adminDirection = (locale: AdminLocale) =>
  locale === 'ar' ? 'rtl' : 'ltr';
export const editingContentLocale = (locale: AdminLocale): Locale =>
  locale === 'ar' ? 'en' : locale;
export const adminLanguageNames: Record<AdminLocale, string> = {
  en: 'English',
  ar: 'العربية',
  it: 'Italiano',
  es: 'Español',
  fr: 'Français',
  de: 'Deutsch',
  ru: 'Русский',
  tr: 'Türkçe',
};
