/**
 * Backup files on the phone: making one and handing it to the iOS share
 * sheet (to save in Files / iCloud Drive or send), and reading one she picked
 * and restoring it, photos included.
 */
import * as DocumentPicker from 'expo-document-picker';
import { Directory, File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

import { readAllData, replaceAllData } from '@/db/backupRepo';
import { notifyDataChanged } from '@/db/changes';
import { setSetting } from '@/db/settingsRepo';
import type { SqlDatabase } from '@/db/sql';
import { backupFileName, buildBackup, parseBackup, type BackupData, type ParseBackupResult } from '@/logic/backup';
import { PHOTOS_FOLDER } from '@/logic/photos';

import { deleteUnusedPhotos } from './photos';

export const LAST_BACKUP_SETTING = 'backup.lastExportedAt';

/**
 * Makes a backup file and opens the share sheet. Resolves when the share
 * sheet is closed.
 */
export async function exportBackup(db: SqlDatabase, dialogTitle: string): Promise<void> {
  const data = await readAllData(db);

  // Put each photo in the file as base64 text. A photo file that has gone
  // missing is left out, and the item is saved without a photo.
  const photos: Record<string, string> = {};
  const items = [];
  for (const item of data.items) {
    if (item.photoPath) {
      const file = new File(Paths.document, item.photoPath);
      if (file.exists) {
        photos[item.photoPath] = await file.base64();
        items.push(item);
        continue;
      }
    }
    items.push({ ...item, photoPath: null });
  }

  const now = new Date();
  const backup = buildBackup({ ...data, items, photos }, now.toISOString());
  const file = new File(Paths.cache, backupFileName(now));
  if (file.exists) file.delete();
  file.create();
  file.write(JSON.stringify(backup));

  await setSetting(db, LAST_BACKUP_SETTING, now.toISOString());
  notifyDataChanged(); // so Settings shows the new "Last backup" date
  await Sharing.shareAsync(file.uri, { mimeType: 'application/json', UTI: 'public.json', dialogTitle });
}

export type PickedBackup = { kind: 'cancelled' } | { kind: 'checked'; result: ParseBackupResult };

/** Lets her pick a file (Files app, iCloud Drive…) and checks it. Changes nothing. */
export async function pickBackupFile(): Promise<PickedBackup> {
  const picked = await DocumentPicker.getDocumentAsync({
    // Any file: whatever she picks is checked thoroughly before anything happens.
    type: '*/*',
    copyToCacheDirectory: true,
  });
  if (picked.canceled) {
    return { kind: 'cancelled' };
  }
  const file = new File(picked.assets[0].uri);
  const text = await file.text();
  file.delete(); // the cached copy isn't needed any more
  return { kind: 'checked', result: parseBackup(text) };
}

/**
 * Replaces all data with a checked backup.
 *
 * Order, so that a failure never loses data:
 * 1. Write the backup's photos into the photos folder (her current photos
 *    stay; photo names are random, so they don't collide).
 * 2. Replace the database contents in one transaction.
 * 3. Only then delete the photos that no item uses any more.
 * If step 1 or 2 fails, the newly written photos are removed again and the
 * database is exactly as before.
 */
export async function restoreBackup(db: SqlDatabase, backup: BackupData): Promise<void> {
  const currentPhotos = await db.getAll<{ photo_path: string }>(
    'SELECT photo_path FROM items WHERE photo_path IS NOT NULL',
  );
  try {
    const folder = new Directory(Paths.document, PHOTOS_FOLDER);
    if (!folder.exists) folder.create({ intermediates: true });
    for (const [path, base64] of Object.entries(backup.photos)) {
      const file = new File(Paths.document, path);
      if (!file.exists) file.create();
      file.write(base64, { encoding: 'base64' });
    }
    await replaceAllData(db, backup);
  } catch (error) {
    deleteUnusedPhotos(currentPhotos.map((row) => row.photo_path));
    throw error;
  }
  deleteUnusedPhotos(backup.items.map((item) => item.photoPath));
}
