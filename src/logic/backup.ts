/**
 * The backup file: what's in it, and checking a file before restoring it.
 *
 * A backup is one JSON text file with everything in it: categories, items
 * (with their barcodes), settings and the photos (as base64 text).
 *
 * THE MOST IMPORTANT RULE: a file is checked completely *before* anything is
 * deleted, so a broken or wrong file can never wipe her data. `parseBackup`
 * does that check. It uses zod, a library that checks data against a
 * description of its shape (like Pydantic in Python).
 */
import { z } from 'zod';

export const BACKUP_APP_ID = 'nanas-stock';
export const BACKUP_FORMAT_VERSION = 1;

/**
 * Photo paths must stay inside the photos folder: 'photos/<name>.jpg', with
 * no slashes in the name. A tampered file can't make us write elsewhere.
 */
const PHOTO_PATH = /^photos\/[A-Za-z0-9._-]+\.jpg$/;
const BASE64 = /^[A-Za-z0-9+/]*={0,2}$/;

const timestamp = z.string().min(1);
const wholeNumber = z.number().int().min(0);
const id = z.number().int().positive();

const categorySchema = z.object({
  id,
  name: z.string().trim().min(1),
  isSystem: z.boolean(),
  createdAt: timestamp,
  updatedAt: timestamp,
});

const itemSchema = z.object({
  id,
  name: z.string().trim().min(1),
  quantity: wholeNumber,
  unit: z.string().trim().min(1),
  categoryId: id,
  minimumLevel: wholeNumber,
  photoPath: z.string().regex(PHOTO_PATH).nullable(),
  barcodes: z.array(z.string().min(1)),
  createdAt: timestamp,
  updatedAt: timestamp,
});

const settingSchema = z.object({ key: z.string().min(1), value: z.string() });

const backupSchema = z.object({
  app: z.literal(BACKUP_APP_ID),
  formatVersion: z.literal(BACKUP_FORMAT_VERSION),
  exportedAt: timestamp,
  categories: z.array(categorySchema),
  items: z.array(itemSchema),
  settings: z.array(settingSchema),
  /** Photo path → the photo file as base64 text. */
  photos: z.record(z.string().regex(PHOTO_PATH), z.string().regex(BASE64)),
});

export type BackupData = z.infer<typeof backupSchema>;
export type BackupCategory = BackupData['categories'][number];
export type BackupItem = BackupData['items'][number];
export type BackupSetting = BackupData['settings'][number];

/** Everything from the database that goes into a backup. */
export type BackupContents = Pick<BackupData, 'categories' | 'items' | 'settings' | 'photos'>;

export function buildBackup(contents: BackupContents, exportedAt: string): BackupData {
  return { app: BACKUP_APP_ID, formatVersion: BACKUP_FORMAT_VERSION, exportedAt, ...contents };
}

export type BackupSummary = {
  exportedAt: string;
  itemCount: number;
  categoryCount: number;
  photoCount: number;
};

export type ParseBackupResult =
  | { ok: true; backup: BackupData; summary: BackupSummary }
  | {
      ok: false;
      /** notBackup: not JSON or not ours · newerVersion: made by a newer app · damaged: ours but broken */
      reason: 'notBackup' | 'newerVersion' | 'damaged';
      /** Technical detail, for the developer (shown in the console). */
      detail: string;
    };

/** Checks that the parts of a backup fit together. Returns a problem, or null. */
function findInconsistency(backup: BackupData): string | null {
  const categoryIds = new Set<number>();
  const categoryNames = new Set<string>();
  for (const category of backup.categories) {
    if (categoryIds.has(category.id)) return `duplicate category id ${category.id}`;
    const name = category.name.toLocaleLowerCase();
    if (categoryNames.has(name)) return `duplicate category name ${category.name}`;
    categoryIds.add(category.id);
    categoryNames.add(name);
  }
  const system = backup.categories.filter((category) => category.isSystem);
  if (system.length !== 1 || system[0].id !== 1) return 'missing or wrong "Uncategorized" category';

  const itemIds = new Set<number>();
  const barcodes = new Set<string>();
  for (const item of backup.items) {
    if (itemIds.has(item.id)) return `duplicate item id ${item.id}`;
    itemIds.add(item.id);
    if (!categoryIds.has(item.categoryId)) return `item ${item.id} has unknown category ${item.categoryId}`;
    if (item.minimumLevel < 0 || item.quantity < 0) return `item ${item.id} has a negative number`;
    for (const barcode of item.barcodes) {
      if (barcodes.has(barcode)) return `barcode ${barcode} is used twice`;
      barcodes.add(barcode);
    }
    if (item.photoPath !== null && !(item.photoPath in backup.photos)) {
      return `photo ${item.photoPath} is missing`;
    }
  }
  return null;
}

/** Reads and fully checks a backup file's text. Never throws. */
export function parseBackup(text: string): ParseBackupResult {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return { ok: false, reason: 'notBackup', detail: 'not JSON' };
  }

  const header = json as { app?: unknown; formatVersion?: unknown } | null;
  if (typeof header !== 'object' || header === null || header.app !== BACKUP_APP_ID) {
    return { ok: false, reason: 'notBackup', detail: 'not a Nana’s Stock backup' };
  }
  if (typeof header.formatVersion === 'number' && header.formatVersion > BACKUP_FORMAT_VERSION) {
    return { ok: false, reason: 'newerVersion', detail: `format version ${header.formatVersion}` };
  }

  const parsed = backupSchema.safeParse(json);
  if (!parsed.success) {
    return { ok: false, reason: 'damaged', detail: parsed.error.message };
  }
  const problem = findInconsistency(parsed.data);
  if (problem) {
    return { ok: false, reason: 'damaged', detail: problem };
  }

  const backup = parsed.data;
  return {
    ok: true,
    backup,
    summary: {
      exportedAt: backup.exportedAt,
      itemCount: backup.items.length,
      // "Uncategorized" always exists, so it isn't counted.
      categoryCount: backup.categories.filter((category) => !category.isSystem).length,
      photoCount: Object.keys(backup.photos).length,
    },
  };
}

/** "Nanas-Stock-backup-2026-11-29.json" */
export function backupFileName(date: Date): string {
  return `Nanas-Stock-backup-${date.toISOString().slice(0, 10)}.json`;
}
