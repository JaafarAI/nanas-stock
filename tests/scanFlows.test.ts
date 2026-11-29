import { addStock, createItem, getItem } from '@/db/itemsRepo';
import { lookUpForScanAdd, scanRemove } from '@/db/scanActions';
import type { SqlDatabase } from '@/db/sql';
import type { Item } from '@/types';

import { createTestDb, itemInput } from './helpers/testDb';

let db: SqlDatabase;

beforeEach(async () => {
  db = await createTestDb();
});

async function create(overrides: Parameters<typeof itemInput>[0]): Promise<Item> {
  const result = await createItem(db, itemInput(overrides));
  if (result.kind !== 'saved') throw new Error(`Expected saved, got ${result.kind}`);
  return result.item;
}

describe('Scan to Add', () => {
  it('known barcode: finds the item and changes nothing until she taps Add', async () => {
    const milk = await create({ name: 'Milk', barcodes: ['8711200123456'], quantity: 3 });

    const decision = await lookUpForScanAdd(db, '8711200123456');

    expect(decision).toMatchObject({ kind: 'known', item: { id: milk.id, quantity: 3 } });
    expect((await getItem(db, milk.id))?.quantity).toBe(3);

    // She taps Add with the default amount of 1.
    expect(await addStock(db, milk.id, 1)).toMatchObject({ item: { quantity: 4 } });
  });

  it('unknown barcode: asks "What is this?" with the barcode filled in', async () => {
    expect(await lookUpForScanAdd(db, '5000000000001')).toEqual({ kind: 'unknown', barcode: '5000000000001' });
  });

  it('after saving the unknown item, the next scan recognizes it', async () => {
    const decision = await lookUpForScanAdd(db, '5000000000001');
    if (decision.kind !== 'unknown') throw new Error('expected unknown');

    await createItem(db, itemInput({ name: 'Rice', barcodes: [decision.barcode], quantity: 1 }));

    expect(await lookUpForScanAdd(db, '5000000000001')).toMatchObject({ kind: 'known', item: { name: 'Rice' } });
  });

  it('recognizes a UPC-A item whatever form the barcode arrives in', async () => {
    await create({ name: 'Peanut butter', barcodes: ['012345678905'] });
    expect(await lookUpForScanAdd(db, '0012345678905')).toMatchObject({ kind: 'known' });
  });
});

describe('Scan to Remove', () => {
  it('known barcode with stock: removes exactly 1 immediately', async () => {
    const milk = await create({ barcodes: ['111'], quantity: 4, minimumLevel: 1 });

    const result = await scanRemove(db, '111');

    expect(result).toMatchObject({ kind: 'removed', item: { quantity: 3 }, nowRunningLow: false });
    expect((await getItem(db, milk.id))?.quantity).toBe(3);
  });

  it('says when the item is now running low', async () => {
    await create({ barcodes: ['111'], quantity: 2, minimumLevel: 1 });
    expect(await scanRemove(db, '111')).toMatchObject({ kind: 'removed', item: { quantity: 1 }, nowRunningLow: true });
  });

  it('with minimum 0, running low only when it reaches 0', async () => {
    await create({ barcodes: ['111'], quantity: 2, minimumLevel: 0 });
    expect(await scanRemove(db, '111')).toMatchObject({ nowRunningLow: false });
    expect(await scanRemove(db, '111')).toMatchObject({ item: { quantity: 0 }, nowRunningLow: true });
  });

  it('known barcode at 0: changes nothing', async () => {
    const milk = await create({ name: 'Milk', barcodes: ['111'], quantity: 0 });

    expect(await scanRemove(db, '111')).toMatchObject({ kind: 'alreadyZero', item: { name: 'Milk' } });
    expect((await getItem(db, milk.id))?.quantity).toBe(0);
  });

  it('unknown barcode: not found, with the barcode so she can add it', async () => {
    expect(await scanRemove(db, '999')).toEqual({ kind: 'notFound', barcode: '999' });
  });

  it('two scans remove two (the scan gate is what stops accidental double scans)', async () => {
    await create({ barcodes: ['111'], quantity: 5 });
    await scanRemove(db, '111');
    expect(await scanRemove(db, '111')).toMatchObject({ item: { quantity: 3 } });
  });
});
