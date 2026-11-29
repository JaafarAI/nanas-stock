/**
 * Example categories and items for testing. Only reachable from the
 * Developer section in Settings, which exists only while developing
 * (__DEV__), so this never appears in her real app.
 *
 * The barcodes start with 2: that range is reserved for in-store codes, so
 * they can't clash with real products she scans.
 */
import { createCategory, listCategories } from '@/db/categoriesRepo';
import { createItem, findItemWithSameName } from '@/db/itemsRepo';
import { UNCATEGORIZED_ID } from '@/db/migrations';
import type { SqlDatabase } from '@/db/sql';
import type { BuiltInUnit } from '@/logic/units';

type SampleItem = {
  name: string;
  category: string | null;
  quantity: number;
  unit: BuiltInUnit;
  minimumLevel: number;
  barcodes: string[];
};

const SAMPLE_CATEGORIES = ['Dairy', 'Pantry', 'Drinks', 'Fruit & Veg'];

const SAMPLE_ITEMS: SampleItem[] = [
  { name: 'Milk', category: 'Dairy', quantity: 2, unit: 'packs', minimumLevel: 2, barcodes: ['2000000000015'] },
  { name: 'Yoghurt', category: 'Dairy', quantity: 3, unit: 'packs', minimumLevel: 1, barcodes: ['2000000000022'] },
  { name: 'Butter', category: 'Dairy', quantity: 1, unit: 'pieces', minimumLevel: 1, barcodes: ['2000000000039'] },
  { name: 'Rice', category: 'Pantry', quantity: 4, unit: 'bags', minimumLevel: 1, barcodes: ['2000000000046'] },
  { name: 'Pasta', category: 'Pantry', quantity: 6, unit: 'packs', minimumLevel: 2, barcodes: ['2000000000053', '2000000000060'] },
  { name: 'Chopped tomatoes', category: 'Pantry', quantity: 0, unit: 'cans', minimumLevel: 2, barcodes: ['2000000000077'] },
  { name: 'Olive oil', category: 'Pantry', quantity: 1, unit: 'bottles', minimumLevel: 1, barcodes: [] },
  { name: 'Orange juice', category: 'Drinks', quantity: 5, unit: 'bottles', minimumLevel: 2, barcodes: ['2000000000084'] },
  { name: 'Coffee', category: 'Drinks', quantity: 1, unit: 'packs', minimumLevel: 1, barcodes: ['2000000000091'] },
  { name: 'Apples', category: 'Fruit & Veg', quantity: 8, unit: 'pieces', minimumLevel: 3, barcodes: [] },
  { name: 'Peanut butter', category: null, quantity: 2, unit: 'jars', minimumLevel: 0, barcodes: ['2000000000107'] },
];

/**
 * Adds the sample data. Safe to run twice: categories and items that
 * already exist (by name) are skipped. Returns how many items were added.
 */
export async function loadSampleData(db: SqlDatabase): Promise<number> {
  for (const name of SAMPLE_CATEGORIES) {
    await createCategory(db, name); // "duplicate" results are fine
  }
  const categoryIds = new Map((await listCategories(db)).map((c) => [c.name, c.id]));

  let added = 0;
  for (const sample of SAMPLE_ITEMS) {
    if (await findItemWithSameName(db, sample.name)) {
      continue;
    }
    const result = await createItem(db, {
      name: sample.name,
      barcodes: sample.barcodes,
      quantity: sample.quantity,
      unit: sample.unit,
      categoryId: (sample.category && categoryIds.get(sample.category)) || UNCATEGORIZED_ID,
      minimumLevel: sample.minimumLevel,
      photoPath: null,
    });
    if (result.kind === 'saved') {
      added++;
    }
  }
  return added;
}
