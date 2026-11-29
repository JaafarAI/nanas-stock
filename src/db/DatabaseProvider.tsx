/**
 * Opens the database once when the app starts, upgrades it (migrations), and
 * makes it available to every screen through `useDatabase()`.
 *
 * React "context" is how a value is shared with all components inside a
 * provider without passing it through every level by hand.
 */
import {
  backupDatabaseAsync,
  openDatabaseAsync,
  SQLiteProvider,
  useSQLiteContext,
  type SQLiteDatabase,
} from 'expo-sqlite';
import { useMemo, useState, type ReactNode } from 'react';
import { ScrollView, StyleSheet, Text } from 'react-native';
import { useTranslation } from 'react-i18next';

import { deleteUnusedPhotos } from '@/services/photos';
import { loadLanguagePreference } from '@/state/language';
import { colors } from '@/theme/colors';
import { typography } from '@/theme/typography';

import { configureConnection, DATABASE_NAME, fromExpoSqlite } from './expoSqlite';
import { getSchemaVersion, LATEST_VERSION, migrate } from './migrations';
import type { SqlDatabase } from './sql';

/**
 * Before upgrading a database that already has her data, keep a complete
 * copy next to it (e.g. "nanas-stock-before-v2.db"). Each upgrade runs as
 * one all-or-nothing transaction anyway; this copy is an extra safety net.
 */
async function copyBeforeUpgrade(db: SQLiteDatabase, currentVersion: number): Promise<void> {
  if (currentVersion === 0 || currentVersion >= LATEST_VERSION) {
    return; // brand-new database, or nothing to upgrade
  }
  try {
    const copy = await openDatabaseAsync(`nanas-stock-before-v${LATEST_VERSION}.db`);
    await backupDatabaseAsync({ sourceDatabase: db, destDatabase: copy });
    await copy.closeAsync();
  } catch (error) {
    console.warn('Could not copy the database before upgrading', error);
  }
}

async function initDatabase(db: SQLiteDatabase): Promise<void> {
  await configureConnection(db);
  const database = fromExpoSqlite(db);
  await copyBeforeUpgrade(db, await getSchemaVersion(database));
  await migrate(database);

  // Switch to her chosen language before the first screen appears.
  try {
    await loadLanguagePreference(database);
  } catch (error) {
    console.warn('Could not load the language setting', error);
  }

  // Tidy up photo files left behind (e.g. the app was closed mid-edit).
  // A failure here must never stop the app from opening.
  try {
    const rows = await database.getAll<{ photo_path: string }>(
      'SELECT photo_path FROM items WHERE photo_path IS NOT NULL',
    );
    deleteUnusedPhotos(rows.map((row) => row.photo_path));
  } catch (error) {
    console.warn('Photo clean-up failed', error);
  }
}

export function DatabaseProvider({ children }: { children: ReactNode }) {
  const [error, setError] = useState<Error | null>(null);

  if (error) {
    return <DatabaseErrorScreen error={error} />;
  }

  return (
    // Shows nothing for the split second until the database is ready.
    <SQLiteProvider databaseName={DATABASE_NAME} onInit={initDatabase} onError={setError}>
      {children}
    </SQLiteProvider>
  );
}

/** The database, for use inside any screen or hook. */
export function useDatabase(): SqlDatabase {
  const db = useSQLiteContext();
  return useMemo(() => fromExpoSqlite(db), [db]);
}

/** Shown instead of the app if the database can't be opened. Nothing is deleted. */
function DatabaseErrorScreen({ error }: { error: Error }) {
  const { t } = useTranslation();
  return (
    <ScrollView contentContainerStyle={styles.container} style={styles.background}>
      <Text style={styles.title}>{t('errors.databaseTitle')}</Text>
      <Text style={styles.message}>{t('errors.databaseMessage')}</Text>
      <Text style={styles.details} selectable>
        {error.message}
      </Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  background: { backgroundColor: colors.groupedBackground },
  container: { padding: 32, paddingTop: 120, gap: 12 },
  title: { ...typography.title2, color: colors.label },
  message: { ...typography.body, color: colors.label },
  details: { ...typography.footnote, color: colors.secondaryLabel, marginTop: 12 },
});
