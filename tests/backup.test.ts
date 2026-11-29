import { countItems, eraseAllData, readAllData, replaceAllData } from '@/db/backupRepo';
import { createCategory } from '@/db/categoriesRepo';
import { createItem, findItemByBarcode, listItems } from '@/db/itemsRepo';
import { setSetting } from '@/db/settingsRepo';
import type { SqlDatabase } from '@/db/sql';
import { backupFileName, buildBackup, parseBackup, type BackupData } from '@/logic/backup';

import { createTestDb, itemInput } from './helpers/testDb';

/** A database with some real-looking data in it. */
async function databaseWithData(): Promise<SqlDatabase> {
  const db = await createTestDb();
  const dairy = await createCategory(db, 'Dairy');
  const pantry = await createCategory(db, 'Pantry');
  if (dairy.kind !== 'created' || pantry.kind !== 'created') throw new Error('setup failed');
  await createItem(db, itemInput({ name: 'Milk', quantity: 3, minimumLevel: 2, categoryId: dairy.category.id, barcodes: ['111', '222'], photoPath: 'photos/milk.jpg' }));
  await createItem(db, itemInput({ name: 'Rice', quantity: 0, unit: 'bags', categoryId: pantry.category.id, barcodes: ['333'] }));
  await createItem(db, itemInput({ name: 'Apples', quantity: 6, unit: 'trays' }));
  await setSetting(db, 'stock.sort', 'quantity');
  return db;
}

const PHOTOS = { 'photos/milk.jpg': 'aGVsbG8=' }; // pretend photo ("hello" in base64)

async function exportToText(db: SqlDatabase): Promise<string> {
  return JSON.stringify(buildBackup({ ...(await readAllData(db)), photos: PHOTOS }, '2026-11-29T10:00:00.000Z'));
}

function parseOk(text: string): BackupData {
  const result = parseBackup(text);
  if (!result.ok) throw new Error(`Expected a valid backup, got ${result.reason}: ${result.detail}`);
  return result.backup;
}

describe('backup round trip', () => {
  it('export, then import into another phone, gives identical data', async () => {
    const original = await databaseWithData();
    const text = await exportToText(original);

    // A different database that already has other data in it.
    const other = await createTestDb();
    await createItem(other, itemInput({ name: 'Old item', barcodes: ['111'] }));
    await replaceAllData(other, parseOk(text));

    expect(await readAllData(other)).toEqual(await readAllData(original));
  });

  it('after restoring, barcodes, categories and settings all work as before', async () => {
    const original = await databaseWithData();
    const restored = await createTestDb();
    await replaceAllData(restored, parseOk(await exportToText(original)));

    expect((await findItemByBarcode(restored, '222'))?.name).toBe('Milk');
    expect((await listItems(restored)).map((i) => i.categoryName).sort()).toEqual(['Dairy', 'Pantry', 'Uncategorized']);
    expect(await restored.getFirst('SELECT value FROM settings WHERE key = ?', ['stock.sort'])).toEqual({
      value: 'quantity',
    });
    // New items continue after the restored ids, instead of clashing with them.
    const added = await createItem(restored, itemInput({ name: 'Tea' }));
    expect(added.kind).toBe('saved');
  });

  it('the summary tells her what is in the file', async () => {
    const result = parseBackup(await exportToText(await databaseWithData()));
    expect(result).toMatchObject({
      ok: true,
      summary: { exportedAt: '2026-11-29T10:00:00.000Z', itemCount: 3, categoryCount: 2, photoCount: 1 },
    });
  });

  it('a backup of an empty app restores to an empty app', async () => {
    const empty = await createTestDb();
    const text = JSON.stringify(buildBackup({ ...(await readAllData(empty)), photos: {} }, '2026-11-29T10:00:00.000Z'));

    const full = await databaseWithData();
    await replaceAllData(full, parseOk(text));

    expect(await countItems(full)).toBe(0);
    expect(await readAllData(full)).toEqual(await readAllData(empty));
  });
});

describe('checking a file before restoring', () => {
  async function validBackup(): Promise<BackupData> {
    return parseOk(await exportToText(await databaseWithData()));
  }

  it('refuses text that is not JSON', () => {
    expect(parseBackup('this is not a backup')).toMatchObject({ ok: false, reason: 'notBackup' });
  });

  it('refuses JSON from something else', () => {
    expect(parseBackup('{"hello": "world"}')).toMatchObject({ ok: false, reason: 'notBackup' });
    expect(parseBackup('[1, 2, 3]')).toMatchObject({ ok: false, reason: 'notBackup' });
  });

  it('refuses a backup from a newer version of the app', async () => {
    const backup = { ...(await validBackup()), formatVersion: 99 };
    expect(parseBackup(JSON.stringify(backup))).toMatchObject({ ok: false, reason: 'newerVersion' });
  });

  it('refuses a cut-off (incomplete) file', async () => {
    const text = JSON.stringify(await validBackup());
    expect(parseBackup(text.slice(0, text.length / 2))).toMatchObject({ ok: false, reason: 'notBackup' });
  });

  it.each([
    ['a negative quantity', (b: BackupData) => { b.items[0].quantity = -1; }],
    ['a fractional quantity', (b: BackupData) => { b.items[0].quantity = 1.5; }],
    ['an empty item name', (b: BackupData) => { b.items[0].name = '  '; }],
    ['an unknown category', (b: BackupData) => { b.items[0].categoryId = 999; }],
    ['the same barcode on two items', (b: BackupData) => { b.items[1].barcodes = ['111']; }],
    ['a missing photo', (b: BackupData) => { b.photos = {}; }],
    ['a photo path outside the photos folder', (b: BackupData) => { b.items[0].photoPath = '../../evil.jpg'; }],
    ['photo data that is not base64', (b: BackupData) => { b.photos['photos/milk.jpg'] = '<script>'; }],
    ['no "Uncategorized" category', (b: BackupData) => { b.categories = b.categories.filter((c) => !c.isSystem); }],
    ['two categories with the same name', (b: BackupData) => { b.categories[2].name = 'dairy'; }],
    ['a missing list', (b: BackupData) => { delete (b as Partial<BackupData>).items; }],
  ])('refuses a damaged file with %s', async (_name, damage) => {
    const backup = await validBackup();
    damage(backup);
    expect(parseBackup(JSON.stringify(backup))).toMatchObject({ ok: false, reason: 'damaged' });
  });

  it('a refused file changes nothing (it never gets as far as the database)', async () => {
    const db = await databaseWithData();
    const before = await readAllData(db);

    const result = parseBackup('{"app": "nanas-stock", "formatVersion": 1, "items": "oops"}');

    expect(result.ok).toBe(false);
    expect(await readAllData(db)).toEqual(before);
  });

  it('if restoring fails halfway, the old data is still all there', async () => {
    const db = await databaseWithData();
    const before = await readAllData(db);
    // Sneak a backup past the checks that will fail inside the database
    // (an item pointing at a category that won't exist).
    const backup = await validBackup();
    backup.items[0].categoryId = 999;

    await expect(replaceAllData(db, backup)).rejects.toThrow();

    expect(await readAllData(db)).toEqual(before);
  });
});

describe('other backup helpers', () => {
  it('names the file after the date', () => {
    expect(backupFileName(new Date('2026-11-29T22:00:00.000Z'))).toBe('Nanas-Stock-backup-2026-11-29.json');
  });

  it('erase all data leaves an empty app with only "Uncategorized"', async () => {
    const db = await databaseWithData();
    await eraseAllData(db);
    const data = await readAllData(db);
    expect(data.items).toEqual([]);
    expect(data.settings).toEqual([]);
    expect(data.categories.map((c) => c.name)).toEqual(['Uncategorized']);
  });
});
