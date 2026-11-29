/**
 * Reading all data for a backup, and replacing all data with a backup.
 * The photo files themselves are handled in src/services/backupFiles.ts.
 */
import type { BackupContents, BackupData } from '@/logic/backup';

import { notifyDataChanged } from './changes';
import { listItems } from './itemsRepo';
import { UNCATEGORIZED_ID } from './migrations';
import type { SqlDatabase } from './sql';

/** Everything in the database, in backup form. Photos are added by the caller. */
export async function readAllData(db: SqlDatabase): Promise<Omit<BackupContents, 'photos'>> {
  const categories = await db.getAll<{
    id: number;
    name: string;
    is_system: number;
    created_at: string;
    updated_at: string;
  }>('SELECT * FROM categories ORDER BY id');
  const items = await listItems(db);
  const settings = await db.getAll<{ key: string; value: string }>('SELECT key, value FROM settings ORDER BY key');

  return {
    categories: categories.map((row) => ({
      id: row.id,
      name: row.name,
      isSystem: row.is_system === 1,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    })),
    items: [...items]
      .sort((a, b) => a.id - b.id)
      .map((item) => ({
        id: item.id,
        name: item.name,
        quantity: item.quantity,
        unit: item.unit,
        categoryId: item.categoryId,
        minimumLevel: item.minimumLevel,
        photoPath: item.photoPath,
        barcodes: item.barcodes,
        createdAt: item.createdAt,
        updatedAt: item.updatedAt,
      })),
    settings,
  };
}

/** Deletes all items, barcodes, settings and categories (except "Uncategorized"). */
async function deleteEverything(tx: SqlDatabase): Promise<void> {
  await tx.run('DELETE FROM item_barcodes');
  await tx.run('DELETE FROM items');
  // "Uncategorized" is protected (and must always exist), so it stays.
  await tx.run('DELETE FROM categories WHERE is_system = 0');
  await tx.run('DELETE FROM settings');
}

/**
 * Replaces ALL data with the backup's, keeping every id and timestamp, in
 * one transaction: if anything goes wrong, nothing at all changes.
 * Only call this with a backup that passed parseBackup.
 */
export async function replaceAllData(db: SqlDatabase, backup: BackupData): Promise<void> {
  await db.transaction(async (tx) => {
    await deleteEverything(tx);

    for (const category of backup.categories) {
      if (category.isSystem) {
        await tx.run('UPDATE categories SET name = ?, created_at = ?, updated_at = ? WHERE id = ?', [
          category.name,
          category.createdAt,
          category.updatedAt,
          UNCATEGORIZED_ID,
        ]);
      } else {
        await tx.run('INSERT INTO categories (id, name, is_system, created_at, updated_at) VALUES (?, ?, 0, ?, ?)', [
          category.id,
          category.name,
          category.createdAt,
          category.updatedAt,
        ]);
      }
    }

    for (const item of backup.items) {
      await tx.run(
        `INSERT INTO items (id, name, quantity, unit, category_id, minimum_level, photo_path, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          item.id,
          item.name,
          item.quantity,
          item.unit,
          item.categoryId,
          item.minimumLevel,
          item.photoPath,
          item.createdAt,
          item.updatedAt,
        ],
      );
      for (const barcode of item.barcodes) {
        await tx.run('INSERT INTO item_barcodes (barcode, item_id, created_at) VALUES (?, ?, ?)', [
          barcode,
          item.id,
          item.updatedAt,
        ]);
      }
    }

    for (const setting of backup.settings) {
      await tx.run('INSERT INTO settings (key, value) VALUES (?, ?)', [setting.key, setting.value]);
    }
  });
  notifyDataChanged();
}

/** Deletes all data (Developer section only). */
export async function eraseAllData(db: SqlDatabase): Promise<void> {
  await db.transaction(async (tx) => {
    await deleteEverything(tx);
    await tx.run("UPDATE categories SET name = 'Uncategorized' WHERE id = ?", [UNCATEGORIZED_ID]);
  });
  notifyDataChanged();
}

/** How many items there are now (for "this replaces your N items"). */
export async function countItems(db: SqlDatabase): Promise<number> {
  const row = await db.getFirst<{ count: number }>('SELECT COUNT(*) AS count FROM items');
  return row?.count ?? 0;
}
