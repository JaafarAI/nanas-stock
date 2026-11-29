/** Numbers for the Developer section in Settings (only visible during development). */
import { getSchemaVersion } from './migrations';
import type { SqlDatabase } from './sql';

export type DevInfo = { schemaVersion: number; itemCount: number; categoryCount: number };

export async function getDevInfo(db: SqlDatabase): Promise<DevInfo> {
  const counts = await db.getFirst<{ items: number; categories: number }>(
    'SELECT (SELECT COUNT(*) FROM items) AS items, (SELECT COUNT(*) FROM categories) AS categories',
  );
  return {
    schemaVersion: await getSchemaVersion(db),
    itemCount: counts?.items ?? 0,
    categoryCount: counts?.categories ?? 0,
  };
}
