/**
 * Helpers that turn stored values into translated text for the screens.
 */
import type { TFunction } from 'i18next';

import { isBuiltInUnit } from '@/logic/units';

import i18n from './index';

/** "pack" / "packs" for built-in units; her own units exactly as typed. */
export function unitLabel(t: TFunction, unit: string, count: number): string {
  return isBuiltInUnit(unit) ? t(`units.${unit}`, { count }) : unit;
}

/** "4 packs", "1 pak". */
export function formatQuantity(t: TFunction, quantity: number, unit: string): string {
  return t('format.quantity', { count: quantity, unit: unitLabel(t, unit, quantity) });
}

/** "Uncategorized" is stored in English but shown in her language. */
export function categoryLabel(t: TFunction, category: { name: string; isSystem: boolean }): string {
  return category.isSystem ? t('categories.uncategorized') : category.name;
}

/** "29 November 2026" / "29 november 2026", in the app's current language. */
export function formatDate(isoTimestamp: string): string {
  return new Date(isoTimestamp).toLocaleDateString(i18n.language, {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

/** First letter in capitals, for lists like the unit picker ("Packs"). */
export function capitalize(text: string): string {
  return text.charAt(0).toLocaleUpperCase() + text.slice(1);
}
