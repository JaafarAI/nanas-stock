/**
 * A fresh, in-memory SQLite database for tests, using sql.js (SQLite
 * compiled to WebAssembly, so it runs on Windows without a phone). It's
 * wrapped in the same SqlDatabase interface the app uses, and fully migrated.
 */
import initSqlJs, { type Database, type SqlJsStatic } from 'sql.js';

import { migrate } from '@/db/migrations';
import type { SqlDatabase, SqlValue } from '@/db/sql';
import type { ItemInput } from '@/types';

let sqlJs: Promise<SqlJsStatic> | undefined;

function loadSqlJs(): Promise<SqlJsStatic> {
  sqlJs ??= initSqlJs({ locateFile: (file) => require.resolve(`sql.js/dist/${file}`) });
  return sqlJs;
}

function fromSqlJs(raw: Database): SqlDatabase {
  async function getAll<T>(sql: string, params: SqlValue[] = []): Promise<T[]> {
    const statement = raw.prepare(sql);
    try {
      statement.bind(params);
      const rows: T[] = [];
      while (statement.step()) {
        rows.push(statement.getAsObject() as T);
      }
      return rows;
    } finally {
      statement.free();
    }
  }

  const db: SqlDatabase = {
    exec: async (sql) => {
      raw.exec(sql);
    },
    run: async (sql, params = []) => {
      raw.run(sql, params);
      const changes = raw.getRowsModified();
      const lastInsertRowId = Number(raw.exec('SELECT last_insert_rowid()')[0].values[0][0]);
      return { changes, lastInsertRowId };
    },
    getAll,
    getFirst: async <T>(sql: string, params: SqlValue[] = []) => (await getAll<T>(sql, params))[0] ?? null,
    transaction: async (work) => {
      raw.exec('BEGIN');
      try {
        const result = await work(db);
        raw.exec('COMMIT');
        return result;
      } catch (error) {
        raw.exec('ROLLBACK');
        throw error;
      }
    },
  };
  return db;
}

type TestDbOptions = {
  /**
   * false switches off SQLite's foreign-key rules (e.g. "delete an item's
   * barcodes with it"). Our code must work correctly even then: on the phone
   * those rules were once silently off for some queries.
   */
  foreignKeys?: boolean;
};

/** An empty database without any migrations applied. */
export async function createEmptyTestDb({ foreignKeys = true }: TestDbOptions = {}): Promise<SqlDatabase> {
  const SQL = await loadSqlJs();
  const raw = new SQL.Database();
  raw.exec(`PRAGMA foreign_keys = ${foreignKeys ? 'ON' : 'OFF'}`);
  return fromSqlJs(raw);
}

/** A database at the latest schema version, with only "Uncategorized" in it. */
export async function createTestDb(options: TestDbOptions = {}): Promise<SqlDatabase> {
  const db = await createEmptyTestDb(options);
  await migrate(db);
  return db;
}

/** A valid ItemInput; override only the fields a test cares about. */
export function itemInput(overrides: Partial<ItemInput> = {}): ItemInput {
  return {
    name: 'Milk',
    barcodes: [],
    quantity: 1,
    unit: 'packs',
    categoryId: 1,
    minimumLevel: 0,
    photoPath: null,
    ...overrides,
  };
}
