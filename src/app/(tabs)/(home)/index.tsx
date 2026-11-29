import { Stack, useRouter } from 'expo-router';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { BigActionButton } from '@/components/BigActionButton';
import { GroupedSection } from '@/components/GroupedSection';
import { HeaderButton } from '@/components/HeaderButton';
import { ItemRow } from '@/components/ItemRow';
import { ListRow } from '@/components/ListRow';
import { listRecentlyChanged, listRunningLow } from '@/db/itemsRepo';
import type { SqlDatabase } from '@/db/sql';
import { useDbQuery } from '@/hooks/useDbQuery';
import { colors } from '@/theme/colors';
import type { Item } from '@/types';

/** How many running-low items Home shows before "N more items". */
const LOW_PREVIEW = 3;
const RECENT_COUNT = 8;

// Defined outside the component so useDbQuery gets the same function every time.
const loadRecent = (db: SqlDatabase) => listRecentlyChanged(db, RECENT_COUNT);

export default function HomeScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { data: low } = useDbQuery(listRunningLow);
  const { data: recent } = useDbQuery(loadRecent);

  const openScanner = (mode: 'add' | 'remove') => router.push({ pathname: '/scanner/camera', params: { mode } });
  const openItem = (item: Item) => router.push({ pathname: '/item/[id]', params: { id: String(item.id) } });

  const lowPreview = low?.slice(0, LOW_PREVIEW) ?? [];
  const lowRest = (low?.length ?? 0) - lowPreview.length;

  return (
    <>
      <Stack.Screen
        options={{
          headerRight: () => (
            <HeaderButton symbol="plus" accessibilityLabel={t('stock.addItem')} onPress={() => router.push('/new-item')} />
          ),
        }}
      />
      {/* "automatic" lets iOS place content below the large title and above the tab bar. */}
      <ScrollView contentInsetAdjustmentBehavior="automatic">
        <View style={styles.buttons}>
          <BigActionButton
            title={t('home.scanToAdd')}
            subtitle={t('home.scanToAddHint')}
            symbol="plus.viewfinder"
            color={colors.green}
            onPress={() => openScanner('add')}
          />
          <BigActionButton
            title={t('home.scanToRemove')}
            subtitle={t('home.scanToRemoveHint')}
            symbol="minus.circle"
            color={colors.orange}
            onPress={() => openScanner('remove')}
          />
        </View>

        <GroupedSection header={t('home.lowSection')}>
          {low && low.length === 0 ? <ListRow title={t('home.lowEmpty')} muted /> : null}
          {lowPreview.map((item) => (
            <ItemRow key={item.id} item={item} onPress={() => openItem(item)} />
          ))}
          {lowRest > 0 ? (
            <ListRow title={t('home.lowMore', { count: lowRest })} onPress={() => router.navigate('/low')} />
          ) : null}
        </GroupedSection>

        <GroupedSection header={t('home.recentSection')}>
          {recent && recent.length === 0 ? <ListRow title={t('home.recentEmpty')} muted /> : null}
          {recent?.map((item) => (
            <ItemRow key={item.id} item={item} onPress={() => openItem(item)} />
          ))}
        </GroupedSection>
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  buttons: {
    gap: 12,
    marginHorizontal: 16,
    marginTop: 8,
    marginBottom: 32,
  },
});
