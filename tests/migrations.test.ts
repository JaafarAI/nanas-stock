import { getSchemaVersion, LATEST_VERSION, migrate, MIGRATIONS, type Migration } from '@/db/migrations';

import { createEmptyTestDb, createTestDb } from './helpers/testDb';

describe('migrations', () => {
  it('brings an empty database to the latest version', async () => {
    const db = await createEmptyTestDb();
    expect(await getSchemaVersion(db)).toBe(0);

    const before = await migrate(db);

    expect(before).toBe(0);
    expect(await getSchemaVersion(db)).toBe(LATEST_VERSION);
  });

  it('creates "Uncategorized" as a system category', async () => {
    const db = await createTestDb();
    const rows = await db.getAll<{ id: number; name: string; is_system: number }>('SELECT * FROM categories');
    expect(rows).toEqual([expect.objectContaining({ id: 1, name: 'Uncategorized', is_system: 1 })]);
  });

  it('running again changes nothing and keeps the data', async () => {
    const db = await createTestDb();
    await db.run("INSERT INTO items (name) VALUES ('Milk')");

    await migrate(db);

    expect(await getSchemaVersion(db)).toBe(LATEST_VERSION);
    expect(await db.getAll('SELECT name FROM items')).toEqual([{ name: 'Milk' }]);
  });

  it('version 2 moves barcodes into their own table and keeps all data', async () => {
    // A database as it was at version 1, with an item that has a barcode.
    const db = await createEmptyTestDb();
    await migrate(db, MIGRATIONS.slice(0, 1));
    await db.exec(`
      INSERT INTO categories (id, name) VALUES (2, 'Dairy');
      INSERT INTO items (id, name, barcode, quantity, unit, category_id, minimum_level, photo_path, created_at, updated_at)
        VALUES (7, 'Milk', '8711200123456', 3, 'packs', 2, 1, 'photos/milk.jpg', '2026-01-01T00:00:00.000Z', '2026-01-02T00:00:00.000Z');
      INSERT INTO items (id, name, quantity) VALUES (8, 'Apples', 5);
    `);

    await migrate(db);

    expect(await getSchemaVersion(db)).toBe(LATEST_VERSION);
    expect(await db.getAll('SELECT barcode, item_id FROM item_barcodes')).toEqual([
      { barcode: '8711200123456', item_id: 7 },
    ]);
    const milk = await db.getFirst<Record<string, unknown>>('SELECT * FROM items WHERE id = 7');
    expect(milk).toEqual({
      id: 7,
      name: 'Milk',
      quantity: 3,
      unit: 'packs',
      category_id: 2,
      minimum_level: 1,
      photo_path: 'photos/milk.jpg',
      created_at: '2026-01-01T00:00:00.000Z',
      updated_at: '2026-01-02T00:00:00.000Z',
    });
    // The barcode table points at the renamed "items" table, so deleting an
    // item still deletes its barcodes.
    await db.run('DELETE FROM items WHERE id = 7');
    expect(await db.getAll('SELECT * FROM item_barcodes')).toEqual([]);
    // And the category rule still works on the rebuilt table.
    await db.run('DELETE FROM categories WHERE id = 2');
    expect(await db.getFirst('SELECT category_id FROM items WHERE id = 8')).toEqual({ category_id: 1 });
  });

  it('version 3 removes barcodes left behind by deleted items, and keeps the rest', async () => {
    const db = await createEmptyTestDb({ foreignKeys: false });
    await migrate(db, MIGRATIONS.slice(0, 2));
    await db.exec(`
      INSERT INTO items (id, name) VALUES (1, 'Milk');
      INSERT INTO item_barcodes (barcode, item_id) VALUES ('111', 1);
      INSERT INTO item_barcodes (barcode, item_id) VALUES ('222', 42); -- item 42 was deleted
    `);

    await migrate(db);

    expect(await db.getAll('SELECT barcode, item_id FROM item_barcodes')).toEqual([{ barcode: '111', item_id: 1 }]);
  });

  it('refuses a database written by a newer app version', async () => {
    const db = await createTestDb();
    await db.exec(`PRAGMA user_version = ${LATEST_VERSION + 1}`);
    await expect(migrate(db)).rejects.toThrow(/newer/);
  });

  it('a failing migration leaves the database as it was', async () => {
    const db = await createTestDb();
    await db.run("INSERT INTO items (name) VALUES ('Milk')");
    const broken: Migration = {
      version: LATEST_VERSION + 1,
      up: async (tx) => {
        await tx.exec('ALTER TABLE items ADD COLUMN notes TEXT');
        throw new Error('Something went wrong halfway');
      },
    };

    await expect(migrate(db, [...MIGRATIONS, broken])).rejects.toThrow('halfway');

    expect(await getSchemaVersion(db)).toBe(LATEST_VERSION);
    const columns = await db.getAll<{ name: string }>('PRAGMA table_info(items)');
    expect(columns.map((c) => c.name)).not.toContain('notes');
    expect(await db.getAll('SELECT name FROM items')).toEqual([{ name: 'Milk' }]);
  });
});
