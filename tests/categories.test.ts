import { createCategory, deleteCategory, listCategories, renameCategory } from '@/db/categoriesRepo';
import { createItem, getItem } from '@/db/itemsRepo';
import type { SqlDatabase } from '@/db/sql';
import type { Category } from '@/types';

import { createTestDb, itemInput } from './helpers/testDb';

let db: SqlDatabase;

beforeEach(async () => {
  db = await createTestDb();
});

async function create(name: string): Promise<Category> {
  const result = await createCategory(db, name);
  if (result.kind !== 'created') throw new Error(`Expected created, got ${result.kind}`);
  return result.category;
}

describe('categories', () => {
  it('lists "Uncategorized" first, then A–Z, with item counts', async () => {
    const fruit = await create('Fruit');
    await create('Drinks');
    await createItem(db, itemInput({ categoryId: fruit.id }));

    const list = await listCategories(db);

    expect(list.map((c) => [c.name, c.itemCount])).toEqual([
      ['Uncategorized', 0],
      ['Drinks', 0],
      ['Fruit', 1],
    ]);
  });

  it('refuses empty and duplicate names (ignoring upper/lower case)', async () => {
    await create('Drinks');
    expect(await createCategory(db, '   ')).toEqual({ kind: 'invalidName' });
    expect(await createCategory(db, 'drinks')).toEqual({ kind: 'duplicate' });
  });

  it('renames a category', async () => {
    const drinks = await create('Drinks');
    expect(await renameCategory(db, drinks.id, ' Beverages ')).toEqual({ kind: 'renamed' });
    expect((await listCategories(db)).map((c) => c.name)).toContain('Beverages');
  });

  it('refuses to rename to a name that is taken', async () => {
    await create('Drinks');
    const fruit = await create('Fruit');
    expect(await renameCategory(db, fruit.id, 'DRINKS')).toEqual({ kind: 'duplicate' });
  });

  it('cannot rename "Uncategorized"', async () => {
    expect(await renameCategory(db, 1, 'Other')).toEqual({ kind: 'isSystem' });
  });
});

describe('deleting a category', () => {
  it('moves its items to "Uncategorized"', async () => {
    const drinks = await create('Drinks');
    const juice = await createItem(db, itemInput({ name: 'Juice', categoryId: drinks.id }));
    const cola = await createItem(db, itemInput({ name: 'Cola', categoryId: drinks.id }));
    if (juice.kind !== 'saved' || cola.kind !== 'saved') throw new Error('setup failed');

    expect(await deleteCategory(db, drinks.id)).toEqual({ kind: 'deleted', movedItemCount: 2 });

    expect(await getItem(db, juice.item.id)).toMatchObject({ categoryId: 1, categoryName: 'Uncategorized' });
    expect(await getItem(db, cola.item.id)).toMatchObject({ categoryId: 1 });
    expect((await listCategories(db)).map((c) => c.name)).toEqual(['Uncategorized']);
  });

  it('leaves items in other categories alone', async () => {
    const drinks = await create('Drinks');
    const fruit = await create('Fruit');
    const apple = await createItem(db, itemInput({ name: 'Apple', categoryId: fruit.id }));
    if (apple.kind !== 'saved') throw new Error('setup failed');

    await deleteCategory(db, drinks.id);

    expect(await getItem(db, apple.item.id)).toMatchObject({ categoryName: 'Fruit' });
  });

  it('cannot delete "Uncategorized"', async () => {
    expect(await deleteCategory(db, 1)).toEqual({ kind: 'isSystem' });
  });

  it('the database itself also protects "Uncategorized"', async () => {
    await expect(db.run('DELETE FROM categories WHERE id = 1')).rejects.toThrow(/cannot be deleted/);
  });

  it('reports a category that does not exist', async () => {
    expect(await deleteCategory(db, 999)).toEqual({ kind: 'notFound' });
  });
});
