/**
 * The small set of database operations our code uses.
 *
 * Why an interface instead of using expo-sqlite directly? expo-sqlite only
 * runs on the phone. The tests run on Windows with sql.js (SQLite compiled
 * to WebAssembly) behind this same interface, so they exercise the real SQL,
 * constraints and migrations without a phone.
 *
 * If you know Python's sqlite3: run ≈ cursor.execute (for INSERT/UPDATE/
 * DELETE), getAll ≈ fetchall, getFirst ≈ fetchone. Use `?` placeholders for
 * values, never paste values into the SQL string.
 */

export type SqlValue = string | number | null;

export type RunResult = {
  /** The id of the row just inserted (for INSERT). */
  lastInsertRowId: number;
  /** How many rows were changed. */
  changes: number;
};

export interface SqlDatabase {
  /** Run one or more statements without parameters (e.g. a migration). */
  exec(sql: string): Promise<void>;
  /** Run one INSERT/UPDATE/DELETE statement. */
  run(sql: string, params?: SqlValue[]): Promise<RunResult>;
  /** First row of a SELECT, or null if there are none. */
  getFirst<T>(sql: string, params?: SqlValue[]): Promise<T | null>;
  /** All rows of a SELECT. */
  getAll<T>(sql: string, params?: SqlValue[]): Promise<T[]>;
  /**
   * Runs `work` as one all-or-nothing transaction: if it throws, every change
   * it made is undone. Inside, use the `tx` it gives you, not the outer db.
   */
  transaction<T>(work: (tx: SqlDatabase) => Promise<T>): Promise<T>;
}

/** SQLite's error for a UNIQUE rule being broken, e.g. a barcode used twice. */
export function isUniqueConstraintError(error: unknown): boolean {
  return error instanceof Error && /UNIQUE constraint failed/i.test(error.message);
}
