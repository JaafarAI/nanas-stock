/**
 * Database schema and migrations.
 *
 * SQLite keeps a number in the database file called `user_version`. A new,
 * empty database has 0. Each migration below upgrades the database by one
 * version. At startup, `migrate` runs only the migrations that haven't run
 * yet, so an app update never wipes existing data.
 *
 * RULES FOR FUTURE CHANGES
 * - Never edit a migration that has already shipped to a phone. Add a new
 *   one with the next version number instead (e.g. ALTER TABLE … ADD COLUMN).
 * - Each migration runs in a transaction: it either fully succeeds or leaves
 *   the database exactly as it was.
 */
import type { SqlDatabase } from './sql';

export type Migration = {
  version: number;
  up: (tx: SqlDatabase) => Promise<void>;
};

/** The id of "Uncategorized", which always exists. */
export const UNCATEGORIZED_ID = 1;

/** SQLite expression for "now" as an ISO 8601 UTC timestamp. */
const NOW = `(strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))`;

export const MIGRATIONS: Migration[] = [
  {
    version: 1,
    up: async (tx) => {
      await tx.exec(`
        CREATE TABLE categories (
          id          INTEGER PRIMARY KEY AUTOINCREMENT,
          name        TEXT    NOT NULL COLLATE NOCASE UNIQUE CHECK (length(trim(name)) > 0),
          is_system   INTEGER NOT NULL DEFAULT 0 CHECK (is_system IN (0, 1)),
          created_at  TEXT    NOT NULL DEFAULT ${NOW},
          updated_at  TEXT    NOT NULL DEFAULT ${NOW}
        );

        CREATE TABLE items (
          id            INTEGER PRIMARY KEY AUTOINCREMENT,
          name          TEXT    NOT NULL CHECK (length(trim(name)) > 0),
          barcode       TEXT    UNIQUE CHECK (barcode IS NULL OR length(barcode) > 0),
          quantity      INTEGER NOT NULL DEFAULT 0 CHECK (quantity >= 0),
          unit          TEXT    NOT NULL DEFAULT 'pieces' CHECK (length(trim(unit)) > 0),
          category_id   INTEGER NOT NULL DEFAULT ${UNCATEGORIZED_ID}
                        REFERENCES categories(id) ON DELETE SET DEFAULT,
          minimum_level INTEGER NOT NULL DEFAULT 0 CHECK (minimum_level >= 0),
          photo_path    TEXT,
          created_at    TEXT    NOT NULL DEFAULT ${NOW},
          updated_at    TEXT    NOT NULL DEFAULT ${NOW}
        );

        CREATE INDEX idx_items_category ON items(category_id);
        CREATE INDEX idx_items_updated  ON items(updated_at DESC);

        CREATE TABLE settings (
          key   TEXT PRIMARY KEY,
          value TEXT NOT NULL
        );

        -- "Uncategorized" can never be deleted, even by a bug.
        CREATE TRIGGER protect_system_category
        BEFORE DELETE ON categories WHEN OLD.is_system = 1
        BEGIN
          SELECT RAISE(ABORT, 'Uncategorized cannot be deleted');
        END;

        INSERT INTO categories (id, name, is_system) VALUES (${UNCATEGORIZED_ID}, 'Uncategorized', 1);
      `);
    },
  },
  {
    // Version 2: an item can have several barcodes. Barcodes move from the
    // items.barcode column into their own table. SQLite can't remove a
    // UNIQUE column, so the items table is rebuilt without it (the standard
    // SQLite way: make the new table, copy the rows, swap the tables).
    version: 2,
    up: async (tx) => {
      await tx.exec(`
        CREATE TABLE items_new (
          id            INTEGER PRIMARY KEY AUTOINCREMENT,
          name          TEXT    NOT NULL CHECK (length(trim(name)) > 0),
          quantity      INTEGER NOT NULL DEFAULT 0 CHECK (quantity >= 0),
          unit          TEXT    NOT NULL DEFAULT 'pieces' CHECK (length(trim(unit)) > 0),
          category_id   INTEGER NOT NULL DEFAULT ${UNCATEGORIZED_ID}
                        REFERENCES categories(id) ON DELETE SET DEFAULT,
          minimum_level INTEGER NOT NULL DEFAULT 0 CHECK (minimum_level >= 0),
          photo_path    TEXT,
          created_at    TEXT    NOT NULL DEFAULT ${NOW},
          updated_at    TEXT    NOT NULL DEFAULT ${NOW}
        );

        INSERT INTO items_new (id, name, quantity, unit, category_id, minimum_level, photo_path, created_at, updated_at)
          SELECT id, name, quantity, unit, category_id, minimum_level, photo_path, created_at, updated_at FROM items;

        -- One row per barcode. The barcode is the primary key, so one barcode
        -- can only ever belong to one item. Deleting an item deletes its barcodes.
        CREATE TABLE item_barcodes (
          barcode    TEXT    PRIMARY KEY CHECK (length(barcode) > 0),
          item_id    INTEGER NOT NULL REFERENCES items_new(id) ON DELETE CASCADE,
          created_at TEXT    NOT NULL DEFAULT ${NOW}
        );

        INSERT INTO item_barcodes (barcode, item_id)
          SELECT barcode, id FROM items WHERE barcode IS NOT NULL;

        DROP TABLE items;
        -- Renaming also updates item_barcodes' reference to point at "items".
        ALTER TABLE items_new RENAME TO items;

        CREATE INDEX idx_items_category ON items(category_id);
        CREATE INDEX idx_items_updated  ON items(updated_at DESC);
        CREATE INDEX idx_item_barcodes_item ON item_barcodes(item_id);
      `);
    },
  },
  {
    // Version 3: clean-up. Until this version, deleting an item could leave
    // its barcodes behind (the delete ran on a second database connection
    // where the "delete barcodes with their item" rule wasn't switched on).
    // Those leftovers blocked the barcode from being used again.
    version: 3,
    up: async (tx) => {
      await tx.exec('DELETE FROM item_barcodes WHERE item_id NOT IN (SELECT id FROM items);');
    },
  },
];

export const LATEST_VERSION = MIGRATIONS[MIGRATIONS.length - 1].version;

export async function getSchemaVersion(db: SqlDatabase): Promise<number> {
  const row = await db.getFirst<{ user_version: number }>('PRAGMA user_version');
  return row?.user_version ?? 0;
}

/**
 * Brings the database up to the latest version. Safe to call on every start.
 * Returns the version the database had before.
 */
export async function migrate(db: SqlDatabase, migrations: Migration[] = MIGRATIONS): Promise<number> {
  const startVersion = await getSchemaVersion(db);
  const latest = migrations.length > 0 ? migrations[migrations.length - 1].version : 0;

  if (startVersion > latest) {
    // The data was written by a newer version of the app. Touching it could
    // damage it, so stop here instead.
    throw new Error(
      `Database version ${startVersion} is newer than this app understands (${latest}). Please update the app.`,
    );
  }

  for (const migration of migrations) {
    if (migration.version <= startVersion) {
      continue;
    }
    await db.transaction(async (tx) => {
      await migration.up(tx);
      // PRAGMA can't take ? parameters; the version is our own number, not user input.
      await tx.exec(`PRAGMA user_version = ${migration.version}`);
    });
  }

  return startVersion;
}
