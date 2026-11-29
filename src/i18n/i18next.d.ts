/**
 * Tells TypeScript which translation keys exist. Thanks to this,
 * t('home.titel') (a typo) is a compile error instead of a blank label.
 */
import 'i18next';

import type { Translations } from './en';

declare module 'i18next' {
  interface CustomTypeOptions {
    defaultNS: 'translation';
    resources: { translation: Translations };
  }
}
