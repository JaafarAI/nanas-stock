import { DEFAULT_QUERY, matchesSearch, queryItems, simplifyForSearch, type ItemQuery } from '@/logic/itemQuery';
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

  it('an empty search shows everything', () => {
    expect(queryItems(all, query({ search: '   ' }), label)).toHaveLength(4);
  });
});

describe('filters', () => {
  it('by category', () => {
    expect(names(queryItems(all, query({ categoryId: 2 }), label))).toEqual(['Crème fraîche', 'Melk']);
  });

  it('only running low (at or below minimum; minimum 0 means only at 0)', () => {
    expect(names(queryItems(all, query({ onlyLow: true }), label))).toEqual(['appels', 'Melk']);
  });

  it('combine with each other and with search', () => {
    expect(names(queryItems(all, query({ categoryId: 2, onlyLow: true }), label))).toEqual(['Melk']);
    expect(names(queryItems(all, query({ categoryId: 2, search: 'creme' }), label))).toEqual(['Crème fraîche']);
  });
});

describe('sorting', () => {
  it('by name, A–Z, ignoring case', () => {
    expect(names(queryItems(all, query({ sort: 'name' }), label))).toEqual(['appels', 'Crème fraîche', 'Melk', 'Rijst']);
  });

  it('by quantity, lowest first', () => {
    expect(names(queryItems(all, query({ sort: 'quantity' }), label))).toEqual(['appels', 'Melk', 'Crème fraîche', 'Rijst']);
  });

  it('by category, then name', () => {
    expect(names(queryItems(all, query({ sort: 'category' }), label))).toEqual(['appels', 'Rijst', 'Crème fraîche', 'Melk']);
  });

  it('by recently changed, newest first', () => {
    expect(names(queryItems(all, query({ sort: 'updated' }), label))).toEqual(['Rijst', 'Melk', 'appels', 'Crème fraîche']);
  });

  it('does not change the original list', () => {
    const copy = [...all];
    queryItems(all, query({ sort: 'quantity' }), label);
    expect(all).toEqual(copy);
  });
});
