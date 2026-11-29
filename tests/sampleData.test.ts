import { listCategories } from '@/db/categoriesRepo';
import { countRunningLow, findItemByBarcode, listItems } from '@/db/itemsRepo';
import { loadSampleData } from '@/dev/sampleData';

import { createTestDb } from './helpers/testDb';

describe('sample data (developer only)', () => {
  it('a fresh database starts empty: sample data never appears by itself', async () => {
    const db = await createTestDb();
    expect(await listItems(db)).toEqual([]);
    expect((await listCategories(db)).map((c) => c.name)).toEqual(['Uncategorized']);
  });

  it('adds categories and items, some of them running low', async () => {
    const db = await createTestDb();

    const added = await loadSampleData(db);

    expect(added).toBe(11);
    expect((await listCategories(db)).length).toBe(5);
    expect(await countRunningLow(db)).toBeGreaterThan(0);
    expect((await findItemByBarcode(db, '2000000000060'))?.name).toBe('Pasta'); // second barcode
  });

  it('is safe to load twice (nothing is duplicated)', async () => {
    const db = await createTestDb();
    await loadSampleData(db);

    expect(await loadSampleData(db)).toBe(0);
    expect(await listItems(db)).toHaveLength(11);
  });
});
