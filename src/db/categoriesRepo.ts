/**
 * Everything that reads or writes the `categories` table.
 *
 * Each function takes the database as its first argument (like passing a
 * sqlite3 connection in Python), which lets the tests pass a test database.
 */
import { cleanCategoryName } from '@/logic/validation';
import type { Category, CategoryWithCount } from '@/types';

import { notifyDataChanged } from './changes';
import { nowIso } from './clock';
import { UNCATEGORIZED_ID } from './migrations';
import { isUniqueConstraintError, type SqlDatabase } from './sql';

/** A row exactly as SQLite returns it (snake_case, 0/1 for booleans). */
type CategoryRow = {
  id: number;
  name: string;
  is_system: number;
  created_at: string;
  updated_at: string;
};

function toCategory(row: CategoryRow): Category {
  return {
    id: row.id,
    name: row.name,
    isSystem: row.is_system === 1,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

/** All categories, "Uncategorized" first, then A–Z, each with its item count. */
export async function listCategories(db: SqlDatabase): Promise<CategoryWithCount[]> {
  const rows = await db.getAll<CategoryRow & { item_count: number }>(
    `SELECT c.*, (SELECT COUNT(*) FROM items i WHERE i.category_id = c.id) AS item_count
       FROM categories c
      ORDER BY c.is_system DESC, c.name COLLATE NOCASE`,
  );
  return rows.map((row) => ({ ...toCategory(row), itemCount: row.item_count }));
}

export async function getCategory(db: SqlDatabase, id: number): Promise<Category | null> {
  const row = await db.getFirst<CategoryRow>('SELECT * FROM categories WHERE id = ?', [id]);
  return row ? toCategory(row) : null;
}

export type CreateCategoryResult =
  | { kind: 'created'; category: Category }
  | { kind: 'invalidName' }
  | { kind: 'duplicate' };

export async function createCategory(db: SqlDatabase, name: string): Promise<CreateCategoryResult> {
  const cleaned = cleanCategoryName(name);
  if (cleaned === null) {
    return { kind: 'invalidName' };
  }
  const now = nowIso();
  try {
    const { lastInsertRowId } = await db.run(
      'INSERT INTO categories (name, created_at, updated_at) VALUES (?, ?, ?)',
      [cleaned, now, now],
    );
    const category = await getCategory(db, lastInsertRowId);
    notifyDataChanged();
    return { kind: 'created', category: category! };
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      return { kind: 'duplicate' };
    }
    throw error;
  }
}

export type RenameCategoryResult =
  | { kind: 'renamed' }
  | { kind: 'invalidName' }
  | { kind: 'duplicate' }
  | { kind: 'notFound' }
  | { kind: 'isSystem' };

export async function renameCategory(db: SqlDatabase, id: number, name: string): Promise<RenameCategoryResult> {
  const cleaned = cleanCategoryName(name);
  if (cleaned === null) {
    return { kind: 'invalidName' };
  }
  const existing = await getCategory(db, id);
  if (!existing) {
    return { kind: 'notFound' };
  }
  if (existing.isSystem) {
    return { kind: 'isSystem' };
  }
  try {
    await db.run('UPDATE categories SET name = ?, updated_at = ? WHERE id = ?', [cleaned, nowIso(), id]);
    notifyDataChanged();
    return { kind: 'renamed' };
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      return { kind: 'duplicate' };
    }
    throw error;
  }
}

export type DeleteCategoryResult =
  | { kind: 'deleted'; movedItemCount: number }
  | { kind: 'notFound' }
  | { kind: 'isSystem' };

/** Deletes a category. Its items move to "Uncategorized" first. */
export async function deleteCategory(db: SqlDatabase, id: number): Promise<DeleteCategoryResult> {
  const result = await db.transaction<DeleteCategoryResult>(async (tx) => {
    const existing = await getCategory(tx, id);
    if (!existing) {
      return { kind: 'notFound' };
    }
    if (existing.isSystem) {
      return { kind: 'isSystem' };
    }
    const moved = await tx.run('UPDATE items SET category_id = ?, updated_at = ? WHERE category_id = ?', [
      UNCATEGORIZED_ID,
      nowIso(),
      id,
    ]);
    await tx.run('DELETE FROM categories WHERE id = ?', [id]);
    return { kind: 'deleted', movedItemCount: moved.changes };
  });
  if (result.kind === 'deleted') {
    notifyDataChanged();
  }
  return result;
}
