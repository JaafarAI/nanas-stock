import {
  DEFAULT_QUERY,
  hasActiveFilters,
  matchesSearch,
  queryItems,
  simplifyForSearch,
  type ItemQuery,
} from '@/logic/itemQuery';
import type { Item } from '@/types';

let nextId = 1;
function item(overrides: Partial<Item>): Item {
  return {
    id: nextId++,
    name: 'Item',
    barcodes: [],
    quantity: 1,
    unit: 'pieces',
    categoryId: 1,
    categoryName: 'Uncategorized',
    categoryIsSystem: true,
    minimumLevel: 0,
    photoPath: null,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  };
}

const label = (i: Item) => (i.categoryIsSystem ? 'Geen categorie' : i.categoryName);
const names = (items: Item[]) => items.map((i) => i.name);
const query = (overrides: Partial<ItemQuery>): ItemQuery => ({ ...DEFAULT_QUERY, ...overrides });

const milk = item({ name: 'Melk', categoryId: 2, categoryName: 'Zuivel', categoryIsSystem: false, quantity: 1, minimumLevel: 2, barcodes: ['8711200123456'], updatedAt: '2026-01-03T00:00:00.000Z' });
const creme = item({ name: 'Crème fraîche', categoryId: 2, categoryName: 'Zuivel', categoryIsSystem: false, quantity: 4, updatedAt: '2026-01-01T00:00:00.000Z' });
const apples = item({ name: 'appels', categoryId: 3, categoryName: 'Fruit', categoryIsSystem: false, quantity: 0, updatedAt: '2026-01-02T00:00:00.000Z' });
const rice = item({ name: 'Rijst', quantity: 6, minimumLevel: 1, updatedAt: '2026-01-04T00:00:00.000Z' });
const all = [milk, creme, apples, rice];

describe('search', () => {
  it('ignores upper/lower case and accents', () => {
    expect(simplifyForSearch('  Crème FRAÎCHE ')).toBe('creme fraiche');
    expect(names(queryItems(all, query({ search: 'creme' }), label))).toEqual(['Crème fraîche']);
    expect(names(queryItems(all, query({ search: 'MELK' }), label))).toEqual(['Melk']);
  });

  it('finds items by category name, including the translated "Uncategorized"', () => {
    expect(names(queryItems(all, query({ search: 'zuivel' }), label))).toEqual(['Crème fraîche', 'Melk']);
    expect(names(queryItems(all, query({ search: 'geen categorie' }), label))).toEqual(['Rijst']);
  });

  it('finds items by (part of) the barcode', () => {
    expect(names(queryItems(all, query({ search: '123456' }), label))).toEqual(['Melk']);
  });

  it('needs every word to match', () => {
    expect(matchesSearch(milk, 'melk zuivel', 'Zuivel')).toBe(true);
    expect(matchesSearch(milk, 'melk fruit', 'Zuivel')).toBe(false);
  });

  it('an empty search shows the normal list', () => {
    expect(names(queryItems(all, query({ search: '   ' }), label))).toEqual(['Crème fraîche', 'Melk', 'Rijst']);
  });

  it('also finds items she is out of, which the normal list hides', () => {
    expect(names(queryItems(all, query({ search: 'appel' }), label))).toEqual(['appels']);
  });
});

describe('show: which items the list shows', () => {
  it('by default ("in stock"), items at 0 are hidden so they do not clog the list', () => {
    expect(names(queryItems(all, DEFAULT_QUERY, label))).toEqual(['Crème fraîche', 'Melk', 'Rijst']);
  });

  it('"running low" shows items at or below their minimum, but not the ones that are out', () => {
    expect(names(queryItems(all, query({ show: 'low' }), label))).toEqual(['Melk']);
  });

  it('"out of stock" shows only the items at 0', () => {
    expect(names(queryItems(all, query({ show: 'out' }), label))).toEqual(['appels']);
  });

  it('"all items" shows everything', () => {
    expect(queryItems(all, query({ show: 'all' }), label)).toHaveLength(4);
  });

  it('counts as a filter only when it is not the default', () => {
    expect(hasActiveFilters(DEFAULT_QUERY)).toBe(false);
    expect(hasActiveFilters(query({ show: 'out' }))).toBe(true);
    expect(hasActiveFilters(query({ categoryId: 2 }))).toBe(true);
  });
});

describe('filters', () => {
  it('by category', () => {
    expect(names(queryItems(all, query({ categoryId: 2 }), label))).toEqual(['Crème fraîche', 'Melk']);
  });

  it('combine with each other and with search', () => {
    expect(names(queryItems(all, query({ categoryId: 2, show: 'low' }), label))).toEqual(['Melk']);
    expect(names(queryItems(all, query({ categoryId: 3, show: 'out' }), label))).toEqual(['appels']);
    expect(names(queryItems(all, query({ categoryId: 2, search: 'creme' }), label))).toEqual(['Crème fraîche']);
  });
});

describe('sorting (showing all items)', () => {
  const sorted = (sort: ItemQuery['sort']) => names(queryItems(all, query({ show: 'all', sort }), label));

  it('by name, A–Z, ignoring case', () => {
    expect(sorted('name')).toEqual(['appels', 'Crème fraîche', 'Melk', 'Rijst']);
  });

  it('by quantity, lowest first', () => {
    expect(sorted('quantity')).toEqual(['appels', 'Melk', 'Crème fraîche', 'Rijst']);
  });

  it('by category, then name', () => {
    expect(sorted('category')).toEqual(['appels', 'Rijst', 'Crème fraîche', 'Melk']);
  });

  it('by recently changed, newest first', () => {
    expect(sorted('updated')).toEqual(['Rijst', 'Melk', 'appels', 'Crème fraîche']);
  });

  it('does not change the original list', () => {
    const copy = [...all];
    queryItems(all, query({ show: 'all', sort: 'quantity' }), label);
    expect(all).toEqual(copy);
  });
});
