/**
 * Search, filter and sort for the Stock list, as pure functions.
 *
 * This runs on the phone over the list already loaded from the database. A
 * home kitchen has at most a few hundred items, so that's instant, and it
 * keeps the rules in one place that the tests can check.
 */
import type { Item } from '@/types';

import { stockStatus } from './stock';

export const STOCK_SORTS = ['name', 'quantity', 'category', 'updated'] as const;
export type StockSort = (typeof STOCK_SORTS)[number];

export function isStockSort(value: unknown): value is StockSort {
  return typeof value === 'string' && (STOCK_SORTS as readonly string[]).includes(value);
}

/**
 * Which items the Stock list shows:
 *   inStock → everything she still has (the default; items at 0 would clog the list)
 *   low     → running low, but not out yet
 *   out     → only the items she's out of
 *   all     → everything
 */
export const STOCK_SHOWS = ['inStock', 'low', 'out', 'all'] as const;
export type StockShow = (typeof STOCK_SHOWS)[number];

export type ItemQuery = {
  /** What she typed in the search bar. */
  search: string;
  /** Only items in this category, or null for all. */
  categoryId: number | null;
  show: StockShow;
  sort: StockSort;
};

export const DEFAULT_QUERY: ItemQuery = { search: '', categoryId: null, show: 'inStock', sort: 'name' };

function matchesShow(item: Item, query: ItemQuery): boolean {
  const status = stockStatus(item.quantity, item.minimumLevel);
  switch (query.show) {
    case 'inStock':
      // While searching, also find items she's out of: searching "milk" when
      // the milk is finished should show it, not "nothing found".
      return status !== 'out' || query.search.trim() !== '';
    case 'low':
      return status === 'low';
    case 'out':
      return status === 'out';
    case 'all':
      return true;
  }
}

/**
 * Lowercase and without accents, so "creme" finds "Crème fraîche" and
 * "MELK" finds "melk".
 */
export function simplifyForSearch(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim();
}

/**
 * Two names count as "the same" when they only differ in upper/lower case,
 * accents or spaces: "melk ", "Melk" and "MÉLK" are the same; "Halfvolle
 * melk" is not.
 */
export function isSameName(a: string, b: string): boolean {
  const simplify = (name: string) => simplifyForSearch(name).replace(/\s+/g, ' ');
  return simplify(a) !== '' && simplify(a) === simplify(b);
}

/**
 * @param categoryLabel the category name as shown on screen (so a search for
 *   "geen categorie" finds Uncategorized items on a Dutch phone)
 */
export function matchesSearch(item: Item, search: string, categoryLabel: string): boolean {
  const words = simplifyForSearch(search).split(/\s+/).filter(Boolean);
  if (words.length === 0) {
    return true;
  }
  const haystack = simplifyForSearch(`${item.name} ${categoryLabel} ${item.barcodes.join(' ')}`);
  // Every word must appear somewhere: "melk zuivel" finds Milk in Dairy.
  return words.every((word) => haystack.includes(word));
}

function compareText(a: string, b: string): number {
  // 'base' ignores upper/lower case and accents when sorting.
  return a.localeCompare(b, undefined, { sensitivity: 'base', numeric: true });
}

export function queryItems(items: Item[], query: ItemQuery, categoryLabel: (item: Item) => string): Item[] {
  const filtered = items.filter(
    (item) =>
      (query.categoryId === null || item.categoryId === query.categoryId) &&
      matchesShow(item, query) &&
      matchesSearch(item, query.search, categoryLabel(item)),
  );

  const byName = (a: Item, b: Item) => compareText(a.name, b.name) || a.id - b.id;

  const comparators: Record<StockSort, (a: Item, b: Item) => number> = {
    name: byName,
    // Lowest stock first: what needs buying comes to the top.
    quantity: (a, b) => a.quantity - b.quantity || byName(a, b),
    category: (a, b) => compareText(categoryLabel(a), categoryLabel(b)) || byName(a, b),
    // Newest first. ISO timestamps sort correctly as text.
    updated: (a, b) => (a.updatedAt < b.updatedAt ? 1 : a.updatedAt > b.updatedAt ? -1 : byName(a, b)),
  };

  return [...filtered].sort(comparators[query.sort]);
}

/** True when a filter other than the default (not search or sort) is on. */
export function hasActiveFilters(query: ItemQuery): boolean {
  return query.categoryId !== null || query.show !== DEFAULT_QUERY.show;
}
