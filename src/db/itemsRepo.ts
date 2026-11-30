/**
 * Everything that reads or writes items and their barcodes.
 *
 * The stock rules themselves live in src/logic/stock.ts. These functions
 * load the item, ask the rules what the new quantity should be, and save it,
 * all inside one transaction so nothing can change in between.
 *
 * Barcodes live in their own table (item_barcodes): an item can have any
 * number of them, but each barcode belongs to exactly one item.
 */
import { checkBarcodeAvailable, normalizeBarcode, normalizeBarcodeList } from '@/logic/barcode';
import { isSameName } from '@/logic/itemQuery';
import * as stock from '@/logic/stock';
import { hasErrors, validateItemInput, type ItemInputErrors } from '@/logic/validation';
import type { Item, ItemInput } from '@/types';

import { notifyDataChanged } from './changes';
import { nowIso } from './clock';
import { isUniqueConstraintError, type SqlDatabase } from './sql';

type ItemRow = {
  id: number;
  name: string;
  /** All barcodes in one string, separated by newlines (or null for none). */
  barcodes: string | null;
  quantity: number;
  unit: string;
  category_id: number;
  category_name: string;
  category_is_system: number;
  minimum_level: number;
  photo_path: string | null;
  created_at: string;
  updated_at: string;
};

function toItem(row: ItemRow): Item {
  return {
    id: row.id,
    name: row.name,
    barcodes: row.barcodes ? row.barcodes.split('\n') : [],
    quantity: row.quantity,
    unit: row.unit,
    categoryId: row.category_id,
    categoryName: row.category_name,
    categoryIsSystem: row.category_is_system === 1,
    minimumLevel: row.minimum_level,
    photoPath: row.photo_path,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

/**
 * Items with their category's name and their barcodes (joined into one
 * text with newlines, oldest barcode first). Add WHERE / ORDER BY after it.
 */
const SELECT_ITEMS = `
  SELECT i.*,
         c.name AS category_name,
         c.is_system AS category_is_system,
         (SELECT group_concat(barcode, char(10))
            FROM (SELECT barcode FROM item_barcodes b WHERE b.item_id = i.id ORDER BY b.rowid)) AS barcodes
    FROM items i
    JOIN categories c ON c.id = i.category_id`;

export async function listItems(db: SqlDatabase): Promise<Item[]> {
  const rows = await db.getAll<ItemRow>(`${SELECT_ITEMS} ORDER BY i.name COLLATE NOCASE, i.id`);
  return rows.map(toItem);
}

/**
 * Items at or below their minimum level (see isRunningLow): first the ones
 * she's out of (most urgent), then the others, each A–Z.
 */
export async function listRunningLow(db: SqlDatabase): Promise<Item[]> {
  const rows = await db.getAll<ItemRow>(
    `${SELECT_ITEMS} WHERE i.quantity <= i.minimum_level
     ORDER BY (i.quantity = 0) DESC, i.name COLLATE NOCASE, i.id`,
  );
  return rows.map(toItem);
}

/** How many items are running low (for the badge on the tab). */
export async function countRunningLow(db: SqlDatabase): Promise<number> {
  const row = await db.getFirst<{ count: number }>(
    'SELECT COUNT(*) AS count FROM items WHERE quantity <= minimum_level',
  );
  return row?.count ?? 0;
}

/** The most recently changed items, newest first. */
export async function listRecentlyChanged(db: SqlDatabase, limit: number): Promise<Item[]> {
  const rows = await db.getAll<ItemRow>(`${SELECT_ITEMS} ORDER BY i.updated_at DESC, i.id DESC LIMIT ?`, [limit]);
  return rows.map(toItem);
}

export async function getItem(db: SqlDatabase, id: number): Promise<Item | null> {
  const row = await db.getFirst<ItemRow>(`${SELECT_ITEMS} WHERE i.id = ?`, [id]);
  return row ? toItem(row) : null;
}

/** Looks up the item that has this barcode. The barcode is normalized first. */
export async function findItemByBarcode(db: SqlDatabase, rawBarcode: string): Promise<Item | null> {
  const barcode = normalizeBarcode(rawBarcode);
  if (barcode === null) {
    return null;
  }
  const owner = await db.getFirst<{ item_id: number }>('SELECT item_id FROM item_barcodes WHERE barcode = ?', [
    barcode,
  ]);
  return owner ? getItem(db, owner.item_id) : null;
}

/**
 * An existing item with the same name (ignoring upper/lower case, accents
 * and spaces, see isSameName), or null.
 */
export async function findItemWithSameName(db: SqlDatabase, name: string): Promise<Item | null> {
  // SQL can't ignore accents, so compare the names here instead.
  const rows = await db.getAll<{ id: number; name: string }>('SELECT id, name FROM items ORDER BY id');
  const match = rows.find((row) => isSameName(row.name, name));
  return match ? getItem(db, match.id) : null;
}

// ---------------------------------------------------------------------------
// Barcodes
// ---------------------------------------------------------------------------

/** A barcode that already belongs to a different item. */
export type BarcodeConflict = { kind: 'barcodeInUse'; barcode: string; itemName: string };

/** Returns the first barcode that belongs to an item other than `editingItemId`. */
async function findBarcodeConflict(
  tx: SqlDatabase,
  barcodes: string[],
  editingItemId: number | null,
): Promise<BarcodeConflict | null> {
  for (const barcode of barcodes) {
    const row = await tx.getFirst<{ id: number; name: string | null }>(
      `SELECT b.item_id AS id, i.name FROM item_barcodes b LEFT JOIN items i ON i.id = b.item_id WHERE b.barcode = ?`,
      [barcode],
    );
    if (row && row.name === null) {
      // A leftover barcode whose item no longer exists: it's free, so tidy it up.
      await tx.run('DELETE FROM item_barcodes WHERE barcode = ?', [barcode]);
      continue;
    }
    const owner = row ? { id: row.id, name: row.name! } : null;
    const check = checkBarcodeAvailable(owner, editingItemId);
    if (!check.ok) {
      return { kind: 'barcodeInUse', barcode, itemName: check.conflictItemName };
    }
  }
  return null;
}

async function insertBarcodes(tx: SqlDatabase, itemId: number, barcodes: string[]): Promise<void> {
  if (barcodes.length === 0) {
    return;
  }
  const now = nowIso();
  for (const barcode of barcodes) {
    await tx.run('INSERT INTO item_barcodes (barcode, item_id, created_at) VALUES (?, ?, ?)', [barcode, itemId, now]);
  }
}

/** Turns "UNIQUE constraint failed" (a barcode used twice) into a friendly result. */
async function conflictFromError(db: SqlDatabase, error: unknown, barcodes: string[]): Promise<BarcodeConflict> {
  if (isUniqueConstraintError(error)) {
    const conflict = await findBarcodeConflict(db, barcodes, null);
    if (conflict) {
      return conflict;
    }
  }
  throw error;
}

// ---------------------------------------------------------------------------
// Create, edit, delete
// ---------------------------------------------------------------------------

export type SaveItemResult =
  | { kind: 'saved'; item: Item }
  | { kind: 'invalid'; errors: ItemInputErrors }
  /** A barcode already belongs to another item; the UI names it. */
  | BarcodeConflict
  | { kind: 'categoryNotFound' }
  | { kind: 'notFound' };

/** Checks shared by create and update. Returns a problem, or null if all is fine. */
async function checkInput(
  tx: SqlDatabase,
  input: ItemInput,
  barcodes: string[],
  editingItemId: number | null,
): Promise<SaveItemResult | null> {
  const errors = validateItemInput(input);
  if (hasErrors(errors)) {
    return { kind: 'invalid', errors };
  }
  const category = await tx.getFirst('SELECT id FROM categories WHERE id = ?', [input.categoryId]);
  if (!category) {
    return { kind: 'categoryNotFound' };
  }
  return findBarcodeConflict(tx, barcodes, editingItemId);
}

export async function createItem(db: SqlDatabase, input: ItemInput): Promise<SaveItemResult> {
  const barcodes = normalizeBarcodeList(input.barcodes);
  try {
    const result = await db.transaction<SaveItemResult>(async (tx) => {
      const problem = await checkInput(tx, input, barcodes, null);
      if (problem) {
        return problem;
      }
      const now = nowIso();
      const { lastInsertRowId } = await tx.run(
        `INSERT INTO items (name, quantity, unit, category_id, minimum_level, photo_path, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [input.name.trim(), input.quantity, input.unit.trim(), input.categoryId, input.minimumLevel, input.photoPath, now, now],
      );
      await insertBarcodes(tx, lastInsertRowId, barcodes);
      return { kind: 'saved', item: (await getItem(tx, lastInsertRowId))! };
    });
    if (result.kind === 'saved') {
      notifyDataChanged();
    }
    return result;
  } catch (error) {
    return conflictFromError(db, error, barcodes);
  }
}

/** Saves all fields of an existing item, including its quantity and its list of barcodes. */
export async function updateItem(db: SqlDatabase, id: number, input: ItemInput): Promise<SaveItemResult> {
  const barcodes = normalizeBarcodeList(input.barcodes);
  try {
    const result = await db.transaction<SaveItemResult>(async (tx) => {
      if (!(await getItem(tx, id))) {
        return { kind: 'notFound' };
      }
      const problem = await checkInput(tx, input, barcodes, id);
      if (problem) {
        return problem;
      }
      await tx.run(
        `UPDATE items
            SET name = ?, quantity = ?, unit = ?, category_id = ?, minimum_level = ?, photo_path = ?, updated_at = ?
          WHERE id = ?`,
        [input.name.trim(), input.quantity, input.unit.trim(), input.categoryId, input.minimumLevel, input.photoPath, nowIso(), id],
      );
      // Replace the item's barcodes with the new list.
      await tx.run('DELETE FROM item_barcodes WHERE item_id = ?', [id]);
      await insertBarcodes(tx, id, barcodes);
      return { kind: 'saved', item: (await getItem(tx, id))! };
    });
    if (result.kind === 'saved') {
      notifyDataChanged();
    }
    return result;
  } catch (error) {
    return conflictFromError(db, error, barcodes);
  }
}

export type AddToExistingResult = { kind: 'updated'; item: Item } | BarcodeConflict | { kind: 'notFound' };

/**
 * "This is an item I already have": adds barcodes to an existing item and,
 * optionally, adds stock. Barcodes the item already has are skipped.
 * All or nothing: if one barcode belongs to another item, nothing changes.
 */
export async function addToExistingItem(
  db: SqlDatabase,
  itemId: number,
  rawBarcodes: string[],
  addQuantity: number = 0,
): Promise<AddToExistingResult> {
  const barcodes = normalizeBarcodeList(rawBarcodes);
  try {
    const result = await db.transaction<AddToExistingResult>(async (tx) => {
      const item = await getItem(tx, itemId);
      if (!item) {
        return { kind: 'notFound' };
      }
      const conflict = await findBarcodeConflict(tx, barcodes, itemId);
      if (conflict) {
        return conflict;
      }
      await insertBarcodes(
        tx,
        itemId,
        barcodes.filter((barcode) => !item.barcodes.includes(barcode)),
      );
      const quantity = addQuantity > 0 ? stock.addStock(item.quantity, addQuantity) : item.quantity;
      await tx.run('UPDATE items SET quantity = ?, updated_at = ? WHERE id = ?', [quantity, nowIso(), itemId]);
      return { kind: 'updated', item: (await getItem(tx, itemId))! };
    });
    if (result.kind === 'updated') {
      notifyDataChanged();
    }
    return result;
  } catch (error) {
    return conflictFromError(db, error, barcodes);
  }
}

export type DeleteItemResult =
  /** `photoPath` is returned so the caller can delete the photo file too. */
  | { kind: 'deleted'; photoPath: string | null }
  | { kind: 'notFound' };

/** Deletes an item and its barcodes, so those barcodes are free to use again. */
export async function deleteItem(db: SqlDatabase, id: number): Promise<DeleteItemResult> {
  const result = await db.transaction<DeleteItemResult>(async (tx) => {
    const item = await getItem(tx, id);
    if (!item) {
      return { kind: 'notFound' };
    }
    // The database would also do this by itself (ON DELETE CASCADE), but we
    // don't rely on it: being explicit means it works whatever the settings.
    await tx.run('DELETE FROM item_barcodes WHERE item_id = ?', [id]);
    await tx.run('DELETE FROM items WHERE id = ?', [id]);
    return { kind: 'deleted', photoPath: item.photoPath };
  });
  if (result.kind === 'deleted') {
    notifyDataChanged();
  }
  return result;
}

// ---------------------------------------------------------------------------
// Stock changes. Each returns the item as it is AFTER the change, so the UI
// can say e.g. "Stock: 4 packs".
// ---------------------------------------------------------------------------

async function saveQuantity(tx: SqlDatabase, id: number, quantity: number): Promise<Item> {
  await tx.run('UPDATE items SET quantity = ?, updated_at = ? WHERE id = ?', [quantity, nowIso(), id]);
  return (await getItem(tx, id))!;
}

export type AddStockResult = { kind: 'added'; item: Item } | { kind: 'notFound' };

export async function addStock(db: SqlDatabase, id: number, amount: number): Promise<AddStockResult> {
  const result = await db.transaction<AddStockResult>(async (tx) => {
    const item = await getItem(tx, id);
    if (!item) {
      return { kind: 'notFound' };
    }
    return { kind: 'added', item: await saveQuantity(tx, id, stock.addStock(item.quantity, amount)) };
  });
  if (result.kind === 'added') {
    notifyDataChanged();
  }
  return result;
}

export type RemoveStockResult =
  | { kind: 'removed'; item: Item }
  | { kind: 'alreadyZero'; item: Item }
  /** Asked to remove more than there is. Nothing changed. */
  | { kind: 'moreThanInStock'; item: Item }
  | { kind: 'notFound' };

/** "How many did you remove?" (and the − button, with amount 1). */
export async function removeStock(db: SqlDatabase, id: number, amount: number): Promise<RemoveStockResult> {
  const result = await db.transaction<RemoveStockResult>(async (tx) => {
    const item = await getItem(tx, id);
    if (!item) {
      return { kind: 'notFound' };
    }
    const outcome = stock.removeAmount(item.quantity, amount);
    if (outcome.kind !== 'removed') {
      return { kind: outcome.kind, item };
    }
    return { kind: 'removed', item: await saveQuantity(tx, id, outcome.newQuantity) };
  });
  if (result.kind === 'removed') {
    notifyDataChanged();
  }
  return result;
}

export type SetQuantityResult = { kind: 'updated'; item: Item } | { kind: 'invalid' } | { kind: 'notFound' };

/** Sets the stock to an exact number (Edit screen, or "set to 0"). */
export async function setQuantity(db: SqlDatabase, id: number, quantity: number): Promise<SetQuantityResult> {
  if (!stock.isWholeNumber(quantity)) {
    return { kind: 'invalid' };
  }
  const result = await db.transaction<SetQuantityResult>(async (tx) => {
    if (!(await getItem(tx, id))) {
      return { kind: 'notFound' };
    }
    return { kind: 'updated', item: await saveQuantity(tx, id, quantity) };
  });
  if (result.kind === 'updated') {
    notifyDataChanged();
  }
  return result;
}
