/**
 * The app's language: follow the iPhone ("system"), or always English /
 * always Dutch. Saved in the database settings (so it's in backups too) and
 * applied when the app starts.
 *
 * Note: the iOS permission pop-ups (camera, photos) are drawn by iOS itself
 * and always use the iPhone's language.
 */
import { useSyncExternalStore } from 'react';

import { getSetting, setSetting } from '@/db/settingsRepo';
import type { SqlDatabase } from '@/db/sql';
import i18n, { getSystemLanguage, isSupported, type Language } from '@/i18n';

export type LanguagePreference = 'system' | Language;

const LANGUAGE_SETTING = 'language';

let preference: LanguagePreference = 'system';
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useLanguagePreference(): LanguagePreference {
  return useSyncExternalStore(subscribe, () => preference);
}

function apply(next: LanguagePreference): void {
  preference = next;
  void i18n.changeLanguage(next === 'system' ? getSystemLanguage() : next);
  for (const listener of listeners) listener();
}

/** Reads the saved choice and switches to it (at startup and after a restore). */
export async function loadLanguagePreference(db: SqlDatabase): Promise<void> {
  const saved = await getSetting(db, LANGUAGE_SETTING);
  apply(saved !== null && isSupported(saved) ? saved : 'system');
}

export async function setLanguagePreference(db: SqlDatabase, next: LanguagePreference): Promise<void> {
  apply(next);
  await setSetting(db, LANGUAGE_SETTING, next);
}
