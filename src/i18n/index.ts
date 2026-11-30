/**
 * Sets up i18next (the translation library) once, when the app starts.
 * Import this file at the top of the root layout; after that, any component
 * can call `const { t } = useTranslation();` and use `t('home.title')`.
 */
// Must come first: correct singular/plural rules on the iPhone (see the file).
import './intlPolyfills';

import { createInstance } from 'i18next';
import { getLocales } from 'expo-localization';
import { initReactI18next } from 'react-i18next';

import { en } from './en';
import { nl } from './nl';

export const SUPPORTED_LANGUAGES = ['en', 'nl'] as const;
export type Language = (typeof SUPPORTED_LANGUAGES)[number];

export function isSupported(code: string): code is Language {
  return (SUPPORTED_LANGUAGES as readonly string[]).includes(code);
}

/**
 * The phone's preferred languages, in order. We take the first one we have
 * translations for, so a phone set to "Dutch, then English" gets Dutch.
 * Anything else (for example German) falls back to English.
 */
export function getSystemLanguage(): Language {
  for (const locale of getLocales()) {
    const code = locale.languageCode;
    if (code && isSupported(code)) {
      return code;
    }
  }
  return 'en';
}

/** Our own i18next instance. `initReactI18next` hands it to useTranslation(). */
const i18n = createInstance();

void i18n.use(initReactI18next).init({
  resources: {
    en: { translation: en },
    nl: { translation: nl },
  },
  lng: getSystemLanguage(),
  fallbackLng: 'en',
  // React already protects against HTML injection, so i18next doesn't need to.
  interpolation: { escapeValue: false },
});

export default i18n;
