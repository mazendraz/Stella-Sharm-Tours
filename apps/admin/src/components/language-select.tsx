'use client';
import { useAdmin } from '../lib/admin-context';
import {
  adminLocale,
  adminLocales,
  adminLanguageNames,
} from '../lib/admin-locales';

/** Language picker for the sign-in screen (inside the app it lives in the account menu). */
export function LanguageSelect() {
  const { uiLocale, setLocale, t } = useAdmin();
  return (
    <label className="language-select">
      <span className="sr-only">{t('language')}</span>
      <select
        value={uiLocale}
        data-guide="interface-language"
        onChange={(event) => setLocale(adminLocale(event.target.value))}
      >
        {adminLocales.map((value) => (
          <option key={value} value={value}>
            {adminLanguageNames[value]}
          </option>
        ))}
      </select>
    </label>
  );
}
