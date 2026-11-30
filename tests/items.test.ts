import { createCategory } from '@/db/categoriesRepo';
import { clock } from '@/db/clock';
import {
  addStock,
  countRunningLow,
  addToExistingItem,
  createItem,
  deleteItem,
  findItemByBarcode,
  findItemWithSameName,
  getItem,
  listItems,
  listRecentlyChanged,
  listRunningLow,
  removeStock,
  setQuantity,
  updateItem,
} from '@/db/itemsRepo';
import type { SqlDatabase } from '@/db/sql';
import type { Item } from '@/types';

import { createTestDb, itemInput } from './helpers/testDb';

let db: SqlDatabase;

beforeEach(async () => {
  db = await createTestDb();
});

/** Creates an item and returns it, failing the test if saving didn't work. */
async function create(overrides: Parameters<typeof itemInput>[0] = {}): Promise<Item> {
  const result = await createItem(db, itemInput(overrides));
  if (result.kind !== 'saved') {
    throw new Error(`Expected the item to be saved, got ${result.kind}`);
  }
  return result.item;
}

describe('creating items', () => {
  it('saves all fields and puts the item in "Uncategorized" by default', async () => {
    const item = await create({ name: '  Milk  ', quantity: 3, unit: 'packs', minimumLevel: 1, barcodes: ['8711200123456'] });

    expect(item).toMatchObject({
      name: 'Milk', // trimmed
      quantity: 3,
      unit: 'packs',
      minimumLevel: 1,
      barcodes: ['8711200123456'],
      categoryId: 1,
      categoryName: 'Uncategorized',
      categoryIsSystem: true,
      photoPath: null,
    });
    expect(item.createdAt).toBe(item.updatedAt);
    expect(await listItems(db)).toHaveLength(1);
  });

  it('can be put in another category', async () => {
    const drinks = await createCategory(db, 'Drinks');
    if (drinks.kind !== 'created') throw new Error('setup failed');

    const item = await create({ categoryId: drinks.category.id });

    expect(item).toMatchObject({ categoryName: 'Drinks', categoryIsSystem: false });
  });

  it('refuses an empty name, negative numbers and fractions', async () => {
    const result = await createItem(db, itemInput({ name: '  ', quantity: -1, minimumLevel: 1.5 }));

    expect(result).toEqual({
      kind: 'invalid',
      errors: { name: 'required', quantity: 'notWholeNumber', minimumLevel: 'notWholeNumber' },
    });
    expect(await listItems(db)).toHaveLength(0);
  });

  it('refuses a category that does not exist', async () => {
    expect(await createItem(db, itemInput({ categoryId: 999 }))).toEqual({ kind: 'categoryNotFound' });
  });
});

describe('barcodes', () => {
  it('an item can have several barcodes, kept in the order they were added', async () => {
    const milk = await create({ name: 'Milk', barcodes: ['111', '222', '333'] });

    expect(milk.barcodes).toEqual(['111', '222', '333']);
    expect((await findItemByBarcode(db, '222'))?.id).toBe(milk.id);
    expect((await findItemByBarcode(db, '333'))?.id).toBe(milk.id);
  });

  it('cleans the list: removes empty entries and duplicates', async () => {
    const milk = await create({ barcodes: ['111', ' 111 ', '', '222'] });
    expect(milk.barcodes).toEqual(['111', '222']);
  });

  it('refuses a barcode that another item already has, and names that item and barcode', async () => {
    await create({ name: 'Milk', barcodes: ['8711200123456'] });

    const result = await createItem(db, itemInput({ name: 'Yoghurt', barcodes: ['999', '8711200123456'] }));

    expect(result).toEqual({ kind: 'barcodeInUse', barcode: '8711200123456', itemName: 'Milk' });
    expect(await listItems(db)).toHaveLength(1);
    expect(await findItemByBarcode(db, '999')).toBeNull(); // nothing was half-saved
  });

  it('treats a typed UPC-A and the scanned EAN-13 form as the same barcode', async () => {
    await create({ name: 'Peanut butter', barcodes: ['012345678905'] });

    expect(await createItem(db, itemInput({ barcodes: ['0012345678905'] }))).toMatchObject({
      kind: 'barcodeInUse',
      itemName: 'Peanut butter',
    });
    expect((await findItemByBarcode(db, '0012345678905'))?.name).toBe('Peanut butter');
  });

  it('allows any number of items without a barcode', async () => {
    await create({ name: 'Apples', barcodes: [] });
    await create({ name: 'Pears', barcodes: [''] }); // empty counts as no barcode

    const items = await listItems(db);
    expect(items.map((i) => i.barcodes)).toEqual([[], []]);
  });

  it('lets an item keep its own barcodes when edited, and add more', async () => {
    const milk = await create({ barcodes: ['111'] });

    const result = await updateItem(db, milk.id, itemInput({ name: 'Whole milk', barcodes: ['111', '222'] }));

    expect(result).toMatchObject({ kind: 'saved', item: { barcodes: ['111', '222'] } });
  });

  it('refuses to give an item a barcode that another item has', async () => {
    await create({ name: 'Milk', barcodes: ['111'] });
    const juice = await create({ name: 'Juice', barcodes: ['222'] });

    expect(await updateItem(db, juice.id, itemInput({ name: 'Juice', barcodes: ['222', '111'] }))).toEqual({
      kind: 'barcodeInUse',
      barcode: '111',
      itemName: 'Milk',
    });
    expect((await getItem(db, juice.id))?.barcodes).toEqual(['222']);
  });

  it('can remove one barcode, or all of them', async () => {
    const milk = await create({ barcodes: ['111', '222'] });

    await updateItem(db, milk.id, itemInput({ barcodes: ['222'] }));
    expect((await getItem(db, milk.id))?.barcodes).toEqual(['222']);
    expect(await findItemByBarcode(db, '111')).toBeNull();

    await updateItem(db, milk.id, itemInput({ barcodes: [] }));
    expect((await getItem(db, milk.id))?.barcodes).toEqual([]);
  });

  it('a removed barcode can then be given to another item', async () => {
    const milk = await create({ name: 'Milk', barcodes: ['111'] });
    await updateItem(db, milk.id, itemInput({ name: 'Milk', barcodes: [] }));

    expect((await createItem(db, itemInput({ name: 'Oat milk', barcodes: ['111'] }))).kind).toBe('saved');
  });

  it('deleting an item deletes its barcodes, so they are free again', async () => {
    const milk = await create({ barcodes: ['111', '222'] });

    await deleteItem(db, milk.id);

    expect(await db.getAll('SELECT * FROM item_barcodes')).toEqual([]);
    expect((await createItem(db, itemInput({ name: 'New', barcodes: ['111'] }))).kind).toBe('saved');
  });

  it('one barcode belonging to one item is also enforced by the database itself', async () => {
    const milk = await create({ barcodes: ['111'] });
    const juice = await create({ name: 'Juice' });
    await expect(
      db.run('INSERT INTO item_barcodes (barcode, item_id) VALUES (?, ?)', ['111', juice.id]),
    ).rejects.toThrow(/UNIQUE/);
    expect((await getItem(db, milk.id))?.barcodes).toEqual(['111']);
  });
});

describe('barcodes stay correct even when SQLite foreign-key rules are off', () => {
  // This is what happened on the phone: the rules were off for transactions,
  // so deleting an item left its barcodes behind and the barcode couldn't be
  // used again ("UNIQUE constraint failed: item_barcodes.barcode").
  let looseDb: SqlDatabase;

  beforeEach(async () => {
    looseDb = await createTestDb({ foreignKeys: false });
  });

  it('deleting an item still frees its barcodes', async () => {
    const milk = await createItem(looseDb, itemInput({ name: 'Milk', barcodes: ['111'] }));
    if (milk.kind !== 'saved') throw new Error('setup failed');

    await deleteItem(looseDb, milk.item.id);

    expect(await looseDb.getAll('SELECT * FROM item_barcodes')).toEqual([]);
    expect((await createItem(looseDb, itemInput({ name: 'Oat milk', barcodes: ['111'] }))).kind).toBe('saved');
  });

  it('a leftover barcode of a deleted item does not block it from being used again', async () => {
    // A leftover from before the fix: barcode 111 points at item 99, which doesn't exist.
    await looseDb.run("INSERT INTO item_barcodes (barcode, item_id) VALUES ('111', 99)");

    expect(await findItemByBarcode(looseDb, '111')).toBeNull();
    const result = await createItem(looseDb, itemInput({ name: 'Milk', barcodes: ['111'] }));

    expect(result).toMatchObject({ kind: 'saved', item: { barcodes: ['111'] } });
  });

  it('a leftover barcode can also be added to an existing item', async () => {
    await looseDb.run("INSERT INTO item_barcodes (barcode, item_id) VALUES ('111', 99)");
    const milk = await createItem(looseDb, itemInput({ name: 'Milk' }));
    if (milk.kind !== 'saved') throw new Error('setup failed');

    expect(await addToExistingItem(looseDb, milk.item.id, ['111'])).toMatchObject({
      kind: 'updated',
      item: { barcodes: ['111'] },
    });
  });
});

describe('adding a barcode to an item she already has', () => {
  it('adds the barcode, so the next scan finds the item', async () => {
    const milk = await create({ name: 'Milk', barcodes: ['111'], quantity: 2 });

    const result = await addToExistingItem(db, milk.id, ['222']);

    expect(result).toMatchObject({ kind: 'updated', item: { barcodes: ['111', '222'], quantity: 2 } });
    expect((await findItemByBarcode(db, '222'))?.name).toBe('Milk');
  });

  it('can add stock at the same time', async () => {
    const milk = await create({ quantity: 2 });
    expect(await addToExistingItem(db, milk.id, ['222'], 3)).toMatchObject({ item: { quantity: 5 } });
  });

  it('skips barcodes the item already has', async () => {
    const milk = await create({ barcodes: ['111'] });
    expect(await addToExistingItem(db, milk.id, ['111'])).toMatchObject({ item: { barcodes: ['111'] } });
  });

  it('refuses a barcode that belongs to another item and changes nothing', async () => {
    await create({ name: 'Juice', barcodes: ['999'] });
    const milk = await create({ name: 'Milk', quantity: 2 });

    expect(await addToExistingItem(db, milk.id, ['999'], 1)).toEqual({
      kind: 'barcodeInUse',
      barcode: '999',
      itemName: 'Juice',
    });
    expect(await getItem(db, milk.id)).toMatchObject({ quantity: 2, barcodes: [] });
  });

  it('reports an item that no longer exists', async () => {
    expect(await addToExistingItem(db, 999, ['111'])).toEqual({ kind: 'notFound' });
  });
});

describe('finding an item with the same name', () => {
  it('ignores upper/lower case, accents and extra spaces', async () => {
    const milk = await create({ name: 'Crème fraîche' });

    expect((await findItemWithSameName(db, '  creme   FRAICHE '))?.id).toBe(milk.id);
  });

  it('does not match a different name that only contains it', async () => {
    await create({ name: 'Melk' });
    expect(await findItemWithSameName(db, 'Halfvolle melk')).toBeNull();
  });

  it('finds nothing for an empty name', async () => {
    await create({ name: 'Melk' });
    expect(await findItemWithSameName(db, '   ')).toBeNull();
  });
});

describe('adding stock', () => {
  it('adds the amount and returns the new stock', async () => {
    const milk = await create({ quantity: 3 });

    const result = await addStock(db, milk.id, 2);

    expect(result).toMatchObject({ kind: 'added', item: { quantity: 5 } });
    expect((await getItem(db, milk.id))?.quantity).toBe(5);
  });

  it('reports an item that no longer exists', async () => {
    expect(await addStock(db, 999, 1)).toEqual({ kind: 'notFound' });
  });
});

describe('removing stock', () => {
  it('removes the amount', async () => {
    const milk = await create({ quantity: 5 });

    expect(await removeStock(db, milk.id, 2)).toMatchObject({ kind: 'removed', item: { quantity: 3 } });
  });

  it('changes nothing when asked to remove more than is in stock', async () => {
    const milk = await create({ quantity: 2 });

    expect(await removeStock(db, milk.id, 5)).toMatchObject({ kind: 'moreThanInStock', item: { quantity: 2 } });
    expect((await getItem(db, milk.id))?.quantity).toBe(2);
  });

  it('then "set to 0" works', async () => {
    const milk = await create({ quantity: 2 });

    expect(await setQuantity(db, milk.id, 0)).toMatchObject({ kind: 'updated', item: { quantity: 0 } });
  });

  it('never goes below 0', async () => {
    const milk = await create({ quantity: 0 });

    expect(await removeStock(db, milk.id, 1)).toMatchObject({ kind: 'alreadyZero', item: { quantity: 0 } });
    expect((await getItem(db, milk.id))?.quantity).toBe(0);
  });

  it('the database itself also refuses a negative quantity', async () => {
    const milk = await create({ quantity: 0 });
    await expect(db.run('UPDATE items SET quantity = -1 WHERE id = ?', [milk.id])).rejects.toThrow(/CHECK/);
  });

  it('setQuantity refuses negative numbers and fractions', async () => {
    const milk = await create({ quantity: 2 });
    expect(await setQuantity(db, milk.id, -1)).toEqual({ kind: 'invalid' });
    expect(await setQuantity(db, milk.id, 1.5)).toEqual({ kind: 'invalid' });
  });
});

describe('running low and recently changed', () => {
  it('lists items at or below their minimum, and counts them', async () => {
    await create({ name: 'Rice', quantity: 0, minimumLevel: 0 }); // 0 with minimum 0: low
    await create({ name: 'Milk', quantity: 2, minimumLevel: 2 }); // at minimum: low
    await create({ name: 'Eggs', quantity: 3, minimumLevel: 2 }); // above: fine
    await create({ name: 'Tea', quantity: 1, minimumLevel: 0 }); // above 0 with minimum 0: fine

    // Out of stock first (Rice at 0), then the rest A–Z.
    expect((await listRunningLow(db)).map((i) => i.name)).toEqual(['Rice', 'Milk']);
    expect(await countRunningLow(db)).toBe(2);
  });

  it('lists the most recently changed items first', async () => {
    const times = ['2026-01-01T10:00:00.000Z', '2026-01-01T11:00:00.000Z', '2026-01-01T12:00:00.000Z'];
    const originalNow = clock.now;
    let tick = 0;
    clock.now = () => new Date(times[tick++]);
    try {
      const milk = await create({ name: 'Milk' }); // 10:00
      await create({ name: 'Eggs' }); // 11:00
      await addStock(db, milk.id, 1); // 12:00, Milk changes again
    } finally {
      clock.now = originalNow;
    }

    expect((await listRecentlyChanged(db, 10)).map((i) => i.name)).toEqual(['Milk', 'Eggs']);
    expect(await listRecentlyChanged(db, 1)).toHaveLength(1);
  });
});

describe('editing and deleting', () => {
  it('updates all fields and the updated_at time', async () => {
    const milk = await create({ quantity: 1 });
    await new Promise((resolve) => setTimeout(resolve, 5)); // so the timestamp differs

    const result = await updateItem(db, milk.id, itemInput({ name: 'Oat milk', quantity: 4, unit: 'bottles', minimumLevel: 2 }));

    expect(result).toMatchObject({
      kind: 'saved',
      item: { name: 'Oat milk', quantity: 4, unit: 'bottles', minimumLevel: 2, createdAt: milk.createdAt },
    });
    if (result.kind === 'saved') {
      expect(result.item.updatedAt > milk.updatedAt).toBe(true);
    }
  });

  it('deletes an item and hands back its photo path so the file can be removed', async () => {
    const milk = await create({ photoPath: 'photos/milk.jpg' });

    expect(await deleteItem(db, milk.id)).toEqual({ kind: 'deleted', photoPath: 'photos/milk.jpg' });
    expect(await getItem(db, milk.id)).toBeNull();
    expect(await deleteItem(db, milk.id)).toEqual({ kind: 'notFound' });
  });
});
