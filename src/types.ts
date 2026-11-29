/**
 * The shapes of the data the app works with. These mirror the database
 * tables (see src/db/migrations.ts), but use camelCase names like the rest
 * of the TypeScript code.
 */

export type Category = {
  id: number;
  name: string;
  /** True only for "Uncategorized", which can't be renamed or deleted. */
  isSystem: boolean;
  createdAt: string;
  updatedAt: string;
};

/** A category plus how many items are in it (for the Categories screen). */
export type CategoryWithCount = Category & { itemCount: number };

export type Item = {
  id: number;
  name: string;
  /**
   * The item's barcodes (normalized, see normalizeBarcode), oldest first.
   * Empty when it has none. One barcode always belongs to one item only.
   */
  barcodes: string[];
  /** Whole number, never below 0. */
  quantity: number;
  /** Built-in unit key ('pieces', 'packs', …) or the user's own text. */
  unit: string;
  categoryId: number;
  /** Name of the category, joined in for convenience. */
  categoryName: string;
  /** True when the item is in "Uncategorized" (whose name is translated in the UI). */
  categoryIsSystem: boolean;
  /** Whole number ≥ 0. The item is "running low" when quantity ≤ minimumLevel. */
  minimumLevel: number;
  /** Relative path inside the app's document folder, e.g. 'photos/abc.jpg'. */
  photoPath: string | null;
  /** ISO 8601 timestamps in UTC, e.g. '2026-11-27T14:03:00.000Z'. */
  createdAt: string;
  updatedAt: string;
};

/** What the user fills in when creating or editing an item. */
export type ItemInput = {
  name: string;
  barcodes: string[];
  quantity: number;
  unit: string;
  categoryId: number;
  minimumLevel: number;
  photoPath: string | null;
};
