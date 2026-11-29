/**
 * The Settings tab: categories, language, backup, app version, and — only
 * while developing — a Developer section.
 */
import Constants from 'expo-constants';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, ScrollView, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { confirmEraseAllAction, exportBackupAction, importBackupAction } from '@/actions/backupActions';
import { GroupedSection } from '@/components/GroupedSection';
import { ListRow } from '@/components/ListRow';
import { useDatabase } from '@/db/DatabaseProvider';
import { getDevInfo } from '@/db/devInfo';
import { getSetting } from '@/db/settingsRepo';
import type { SqlDatabase } from '@/db/sql';
import { loadSampleData } from '@/dev/sampleData';
import { haptics } from '@/feedback/haptics';
import { showToast } from '@/feedback/toast';
import { useDbQuery } from '@/hooks/useDbQuery';
import { getSystemLanguage } from '@/i18n';
import { formatDate } from '@/i18n/format';
import { LAST_BACKUP_SETTING } from '@/services/backupFiles';
import { useLanguagePreference } from '@/state/language';

const loadLastBackup = (db: SqlDatabase) => getSetting(db, LAST_BACKUP_SETTING);

export default function SettingsScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const db = useDatabase();
  const language = useLanguagePreference();
  const { data: lastBackup } = useDbQuery(loadLastBackup);
  const [busy, setBusy] = useState<'export' | 'import' | null>(null);

  // The version number from app.json ("version"). In Expo Go this is your
  // project's version, not Expo Go's.
  const version = Constants.expoConfig?.version ?? '?';

  const languageValue =
    language === 'system'
      ? t('settings.languageSystem', { language: t(`languages.${getSystemLanguage()}`) })
      : t(`languages.${language}`);

  const run = async (kind: 'export' | 'import') => {
    if (busy) return;
    setBusy(kind);
    try {
      await (kind === 'export' ? exportBackupAction({ t, db }) : importBackupAction({ t, db }));
    } finally {
      setBusy(null);
    }
  };

  const backupStatus = lastBackup ? t('settings.lastBackup', { date: formatDate(lastBackup) }) : t('settings.noBackupYet');

  return (
    <ScrollView contentInsetAdjustmentBehavior="automatic">
      <View style={styles.top} />
      <GroupedSection header={t('settings.generalSection')}>
        <ListRow title={t('settings.categories')} onPress={() => router.push('/settings/categories')} />
        <ListRow title={t('settings.language')} value={languageValue} onPress={() => router.push('/settings/language')} />
      </GroupedSection>

      <GroupedSection header={t('settings.backupSection')} footer={`${backupStatus} ${t('settings.backupFooter')}`}>
        <ListRow
          title={busy === 'export' ? t('settings.exporting') : t('settings.exportBackup')}
          action
          onPress={busy ? undefined : () => void run('export')}
        />
        <ListRow
          title={busy === 'import' ? t('settings.importing') : t('settings.importBackup')}
          action
          onPress={busy ? undefined : () => void run('import')}
        />
      </GroupedSection>

      <GroupedSection header={t('settings.aboutSection')}>
        <ListRow title={t('settings.version')} value={version} />
      </GroupedSection>

      {/* __DEV__ is true in Expo Go and false in the real app, so she never sees this. */}
      {__DEV__ ? <DeveloperSection /> : null}
    </ScrollView>
  );
}

function DeveloperSection() {
  const { t } = useTranslation();
  const db = useDatabase();
  const { data } = useDbQuery(getDevInfo);

  const addSampleData = async () => {
    try {
      const added = await loadSampleData(db);
      haptics.success();
      showToast(t('settings.sampleDataLoaded', { count: added }));
    } catch (error) {
      Alert.alert(t('common.somethingWentWrong'), String(error));
    }
  };

  return (
    <GroupedSection header={t('settings.developerSection')} footer={t('settings.developerFooter')}>
      <ListRow title={t('settings.databaseVersion')} value={data ? String(data.schemaVersion) : '…'} />
      <ListRow title={t('settings.itemCount')} value={data ? String(data.itemCount) : '…'} />
      <ListRow title={t('settings.categoryCount')} value={data ? String(data.categoryCount) : '…'} />
      <ListRow title={t('settings.loadSampleData')} action onPress={() => void addSampleData()} />
      <ListRow title={t('settings.eraseAllData')} destructive onPress={() => confirmEraseAllAction({ t, db })} />
    </GroupedSection>
  );
}

const styles = StyleSheet.create({
  top: { height: 8 },
});
