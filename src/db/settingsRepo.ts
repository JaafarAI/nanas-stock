/**
 * Simple key/value settings stored in the database (language override,
 * sort order, last backup date…). Stored in SQLite rather than separately
 * so a backup contains them too.
 */
import type { SqlDatabase } from './sql';

export async function getSetting(db: SqlDatabase, key: string): Promise<string | null> {
  const row = await db.getFirst<{ value: string }>('SELECT value FROM settings WHERE key = ?', [key]);
  return row?.value ?? null;
}

export async function setSetting(db: SqlDatabase, key: string, value: string): Promise<void> {
  await db.run(
    `INSERT INTO settings (key, value) VALUES (?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
    [key, value],
  );
}

export async function deleteSetting(db: SqlDatabase, key: string): Promise<void> {
  await db.run('DELETE FROM settings WHERE key = ?', [key]);
}
