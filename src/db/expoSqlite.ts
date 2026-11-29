/**
 * Connects our SqlDatabase interface (src/db/sql.ts) to expo-sqlite, the
 * real database on the phone.
 *
 * WHY A QUEUE? Every database call goes through one queue, so calls run one
 * after another, never at the same time. That lets a transaction run on the
 * same connection as everything else without another screen's query
 * sneaking into the middle of it.
 *
 * (We don't use expo-sqlite's withExclusiveTransactionAsync: it opens a
 * second connection, and connection settings such as `foreign_keys = ON`
 * don't apply there. That once let deleted items leave their barcodes
 * behind.)
 */
import type { SQLiteDatabase } from 'expo-sqlite';

import type { SqlDatabase, SqlValue } from './sql';

/** The file name of the database inside the app's private folder. */
export const DATABASE_NAME = 'nanas-stock.db';

function noNestedTransactions(): never {
  throw new Error('Nested transactions are not supported');
}

/** Direct calls on the connection, without the queue (used inside a transaction). */
function direct(db: SQLiteDatabase): SqlDatabase {
  return {
    exec: (sql) => db.execAsync(sql),
    run: async (sql, params: SqlValue[] = []) => {
      const result = await db.runAsync(sql, params);
      return { lastInsertRowId: result.lastInsertRowId, changes: result.changes };
    },
    getFirst: (sql, params: SqlValue[] = []) => db.getFirstAsync(sql, params),
    getAll: (sql, params: SqlValue[] = []) => db.getAllAsync(sql, params),
    transaction: noNestedTransactions,
  };
}

/** Runs tasks strictly one after another. */
function createQueue() {
  let last: Promise<unknown> = Promise.resolve();
  return function enqueue<T>(task: () => Promise<T>): Promise<T> {
    const result = last.then(task, task);
    // A failed task must not block the ones after it.
    last = result.catch(() => undefined);
    return result;
  };
}

// One adapter (and so one queue) per database connection, shared by all screens.
const adapters = new WeakMap<SQLiteDatabase, SqlDatabase>();

export function fromExpoSqlite(db: SQLiteDatabase): SqlDatabase {
  const existing = adapters.get(db);
  if (existing) {
    return existing;
  }

  const enqueue = createQueue();
  const inner = direct(db);

  const adapter: SqlDatabase = {
    exec: (sql) => enqueue(() => inner.exec(sql)),
    run: (sql, params) => enqueue(() => inner.run(sql, params)),
    getFirst: <T>(sql: string, params?: SqlValue[]) => enqueue(() => inner.getFirst<T>(sql, params)),
    getAll: <T>(sql: string, params?: SqlValue[]) => enqueue(() => inner.getAll<T>(sql, params)),
    transaction: <T>(work: (tx: SqlDatabase) => Promise<T>) =>
      enqueue(async () => {
        // IMMEDIATE: take the write lock right away, so "read, then update"
        // (like "remove 1 if above 0") can't be interrupted.
        await db.execAsync('BEGIN IMMEDIATE');
        try {
          const result = await work(inner);
          await db.execAsync('COMMIT');
          return result;
        } catch (error) {
          try {
            await db.execAsync('ROLLBACK');
          } catch {
            // SQLite may already have rolled back by itself; nothing to undo then.
          }
          throw error;
        }
      }),
  };

  adapters.set(db, adapter);
  return adapter;
}

/** Settings that must be applied every time the database is opened. */
export async function configureConnection(db: SQLiteDatabase): Promise<void> {
  await db.execAsync(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;
  `);
}
