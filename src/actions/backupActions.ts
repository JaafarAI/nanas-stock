/**
 * "Make a Backup" and "Restore from Backup…" with their dialogs and
 * feedback, for the Settings screen.
 */
import type { TFunction } from 'i18next';
import { Alert } from 'react-native';

import { countItems, eraseAllData } from '@/db/backupRepo';
import type { SqlDatabase } from '@/db/sql';
import { haptics } from '@/feedback/haptics';
import { showToast } from '@/feedback/toast';
import { formatDate } from '@/i18n/format';
import type { BackupData, BackupSummary } from '@/logic/backup';
import { exportBackup, pickBackupFile, restoreBackup } from '@/services/backupFiles';
import { deleteUnusedPhotos } from '@/services/photos';
import { loadLanguagePreference } from '@/state/language';
import { clearStockFilters, loadStockSort } from '@/state/stockFilters';

type Context = { t: TFunction; db: SqlDatabase };

export async function exportBackupAction({ t, db }: Context): Promise<void> {
  try {
    await exportBackup(db, t('backup.shareTitle'));
  } catch (error) {
    console.error(error);
    haptics.warning();
    Alert.alert(t('backup.exportFailed'));
  }
}

/** Settings and filters that depend on the data, re-read after it was replaced. */
async function reloadAfterDataReplaced(db: SqlDatabase): Promise<void> {
  clearStockFilters();
  await loadStockSort(db);
  await loadLanguagePreference(db);
}

async function restore({ t, db }: Context, backup: BackupData): Promise<void> {
  try {
    await restoreBackup(db, backup);
    await reloadAfterDataReplaced(db);
    haptics.success();
    showToast(t('backup.restored', { items: t('backup.items', { count: backup.items.length }) }));
  } catch (error) {
    console.error(error);
    haptics.warning();
    Alert.alert(t('backup.restoreFailed'));
  }
}

/** Asks for confirmation, listing what's in the file and what will be replaced. */
function confirmRestore(context: Context, backup: BackupData, summary: BackupSummary, currentItems: number): Promise<void> {
  const { t } = context;
  return new Promise((resolve) => {
    Alert.alert(
      t('backup.confirmTitle'),
      t('backup.confirmMessage', {
        date: formatDate(summary.exportedAt),
        items: t('backup.items', { count: summary.itemCount }),
        categories: t('backup.categories', { count: summary.categoryCount }),
        photos: t('backup.photos', { count: summary.photoCount }),
        current: t('backup.items', { count: currentItems }),
      }),
      [
        { text: t('common.cancel'), style: 'cancel', onPress: () => resolve() },
        {
          text: t('backup.confirmButton'),
          style: 'destructive',
          onPress: () => void restore(context, backup).then(resolve),
        },
      ],
    );
  });
}

/**
 * Pick a file → check it completely → show what's in it → only after she
 * confirms, replace the data. A bad file stops at the check: nothing changes.
 */
export async function importBackupAction(context: Context): Promise<void> {
  const { t, db } = context;
  try {
    const picked = await pickBackupFile();
    if (picked.kind === 'cancelled') {
      return;
    }
    const { result } = picked;
    if (!result.ok) {
      console.warn('Backup refused:', result.detail);
      haptics.warning();
      Alert.alert(t('backup.cantRestoreTitle'), `${t(`backup.${result.reason}`)} ${t('backup.nothingChanged')}`);
      return;
    }
    await confirmRestore(context, result.backup, result.summary, await countItems(db));
  } catch (error) {
    console.error(error);
    haptics.warning();
    Alert.alert(t('backup.restoreFailed'));
  }
}

/** Developer section only: delete everything. */
export function confirmEraseAllAction({ t, db }: Context): void {
  Alert.alert(t('settings.eraseConfirmTitle'), t('settings.eraseConfirmMessage'), [
    { text: t('common.cancel'), style: 'cancel' },
    {
      text: t('settings.eraseAllData'),
      style: 'destructive',
      onPress: async () => {
        await eraseAllData(db);
        deleteUnusedPhotos([]);
        await reloadAfterDataReplaced(db);
        haptics.success();
        showToast(t('settings.erased'));
      },
    },
  ]);
}
