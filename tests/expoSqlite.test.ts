/**
 * Tests for the phone's database adapter (src/db/expoSqlite.ts), using a
 * pretend expo-sqlite database that just records what it's asked to do.
 */
import type { SQLiteDatabase } from 'expo-sqlite';

import { fromExpoSqlite } from '@/db/expoSqlite';

function fakeDatabase() {
  const log: string[] = [];
  const wait = () => new Promise((resolve) => setTimeout(resolve, 5));
  const db = {
    execAsync: async (sql: string) => {
      await wait();
      log.push(sql);
    },
    runAsync: async (sql: string) => {
      await wait();
      log.push(sql);
      return { lastInsertRowId: 1, changes: 1 };
    },
    getFirstAsync: async (sql: string) => {
      await wait();
      log.push(sql);
      return null;
    },
    getAllAsync: async (sql: string) => {
      await wait();
      log.push(sql);
      return [];
    },
  };
  return { db: db as unknown as SQLiteDatabase, log };
}

describe('expo-sqlite adapter', () => {
  it('runs transactions on the same connection, so connection settings apply', async () => {
    const { db, log } = fakeDatabase();
    const adapter = fromExpoSqlite(db);

    await adapter.transaction(async (tx) => {
      await tx.run('DELETE FROM items WHERE id = 1');
    });

    expect(log).toEqual(['BEGIN IMMEDIATE', 'DELETE FROM items WHERE id = 1', 'COMMIT']);
  });

  it('a query started during a transaction waits until the transaction is finished', async () => {
    const { db, log } = fakeDatabase();
    const adapter = fromExpoSqlite(db);

    const transaction = adapter.transaction(async (tx) => {
      await tx.run('UPDATE items SET quantity = 2');
      await tx.run('UPDATE items SET quantity = 1');
    });
    const query = adapter.getAll('SELECT * FROM items'); // e.g. another screen reloading
    await Promise.all([transaction, query]);

    expect(log).toEqual([
      'BEGIN IMMEDIATE',
      'UPDATE items SET quantity = 2',
      'UPDATE items SET quantity = 1',
      'COMMIT',
      'SELECT * FROM items',
    ]);
  });

  it('rolls back when something fails, and the next call still runs', async () => {
    const { db, log } = fakeDatabase();
    const adapter = fromExpoSqlite(db);

    await expect(
      adapter.transaction(async (tx) => {
        await tx.run('UPDATE items SET quantity = 2');
        throw new Error('oops');
      }),
    ).rejects.toThrow('oops');
    await adapter.getAll('SELECT 1');

    expect(log).toEqual(['BEGIN IMMEDIATE', 'UPDATE items SET quantity = 2', 'ROLLBACK', 'SELECT 1']);
  });

  it('gives every screen the same adapter (and so the same queue) for one database', () => {
    const { db } = fakeDatabase();
    expect(fromExpoSqlite(db)).toBe(fromExpoSqlite(db));
  });
});
