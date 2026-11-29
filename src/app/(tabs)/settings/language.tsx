/** Settings → Language: System / English / Nederlands. Applies right away. */
import { Stack } from 'expo-router';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { GroupedSection } from '@/components/GroupedSection';
import { ListRow } from '@/components/ListRow';
import { useDatabase } from '@/db/DatabaseProvider';
import { haptics } from '@/feedback/haptics';
import { getSystemLanguage } from '@/i18n';
import { setLanguagePreference, useLanguagePreference, type LanguagePreference } from '@/state/language';

export default function LanguageScreen() {
  const { t } = useTranslation();
  const db = useDatabase();
  const preference = useLanguagePreference();

  const choose = (next: LanguagePreference) => {
    haptics.tap();
    void setLanguagePreference(db, next);
  };

  return (
    <>
      <Stack.Screen options={{ title: t('settings.language') }} />
      <ScrollView contentInsetAdjustmentBehavior="automatic">
        <View style={styles.top} />
        <GroupedSection footer={t('settings.languageFooter')}>
          <ListRow
            title={t('settings.languageSystem', { language: t(`languages.${getSystemLanguage()}`) })}
            checked={preference === 'system'}
            onPress={() => choose('system')}
          />
          {/* Language names are always written in their own language. */}
          <ListRow title={t('languages.en')} checked={preference === 'en'} onPress={() => choose('en')} />
          <ListRow title={t('languages.nl')} checked={preference === 'nl'} onPress={() => choose('nl')} />
        </GroupedSection>
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  top: { height: 8 },
});
