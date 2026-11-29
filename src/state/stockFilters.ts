/**
 * The Stock list's filters and sort order, shared between the Stock screen
 * and the Filter & Sort sheet. The sort order is also saved in the database
 * settings, so the app remembers it after restarting.
 *
 * useSyncExternalStore is React's way to read a value that lives outside a
 * component and re-render when it changes.
 */
import { useSyncExternalStore } from 'react';

import { getSetting, setSetting } from '@/db/settingsRepo';
import type { SqlDatabase } from '@/db/sql';
import { isStockSort, type StockSort } from '@/logic/itemQuery';

export type StockFilters = {
  categoryId: number | null;
  onlyLow: boolean;
  sort: StockSort;
};

const SORT_SETTING = 'stock.sort';

let filters: StockFilters = { categoryId: null, onlyLow: false, sort: 'name' };
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useStockFilters(): StockFilters {
  return useSyncExternalStore(subscribe, () => filters);
}

export function updateStockFilters(changes: Partial<StockFilters>): void {
  filters = { ...filters, ...changes };
  for (const listener of listeners) listener();
}

export function clearStockFilters(): void {
  updateStockFilters({ categoryId: null, onlyLow: false });
}

/** Changes the sort order and remembers it. */
export async function setStockSort(db: SqlDatabase, sort: StockSort): Promise<void> {
  updateStockFilters({ sort });
  await setSetting(db, SORT_SETTING, sort);
}

/** Loads the remembered sort order (call once when the Stock screen opens). */
export async function loadStockSort(db: SqlDatabase): Promise<void> {
  const saved = await getSetting(db, SORT_SETTING);
  if (isStockSort(saved)) {
    updateStockFilters({ sort: saved });
  }
}
