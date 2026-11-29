/**
 * The Filter & Sort sheet for the Stock list (slides up from the bottom).
 * Every tap applies right away; Done (or swiping down) closes it.
 */
import { useRouter } from 'expo-router';
import { ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { GroupedSection } from '@/components/GroupedSection';
import { HeaderButton } from '@/components/HeaderButton';
import { ListRow } from '@/components/ListRow';
import { listCategories } from '@/db/categoriesRepo';
import { useDatabase } from '@/db/DatabaseProvider';
import { haptics } from '@/feedback/haptics';
import { useDbQuery } from '@/hooks/useDbQuery';
import { categoryLabel } from '@/i18n/format';
import { STOCK_SORTS } from '@/logic/itemQuery';
import { setStockSort, updateStockFilters, useStockFilters } from '@/state/stockFilters';
import { colors } from '@/theme/colors';
import { typography } from '@/theme/typography';

export default function FilterSheet() {
  const { t } = useTranslation();
  const router = useRouter();
  const db = useDatabase();
  const filters = useStockFilters();
  const { data: categories } = useDbQuery(listCategories);

  const pick = (changes: Parameters<typeof updateStockFilters>[0]) => {
    haptics.tap();
    updateStockFilters(changes);
  };

  return (
    <View style={styles.container}>
      <View style={styles.topBar}>
        <Text style={styles.title} accessibilityRole="header">
          {t('filters.title')}
        </Text>
        <View style={styles.done}>
          <HeaderButton title={t('filters.done')} prominent onPress={() => router.back()} />
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        <GroupedSection header={t('filters.showSection')}>
          <ListRow
            title={t('filters.onlyLow')}
            accessory={
              <Switch
                value={filters.onlyLow}
                onValueChange={(onlyLow) => pick({ onlyLow })}
                accessibilityLabel={t('filters.onlyLow')}
              />
            }
          />
        </GroupedSection>

        <GroupedSection header={t('filters.sortSection')}>
          {STOCK_SORTS.map((sort) => (
            <ListRow
              key={sort}
              title={t(`sort.${sort}`)}
              checked={filters.sort === sort}
              onPress={() => {
                haptics.tap();
                void setStockSort(db, sort);
              }}
            />
          ))}
        </GroupedSection>

        <GroupedSection header={t('filters.categorySection')}>
          <ListRow
            title={t('filters.allCategories')}
            checked={filters.categoryId === null}
            onPress={() => pick({ categoryId: null })}
          />
          {categories?.map((category) => (
            <ListRow
              key={category.id}
              title={categoryLabel(t, category)}
              value={String(category.itemCount)}
              checked={filters.categoryId === category.id}
              onPress={() => pick({ categoryId: category.id })}
            />
          ))}
        </GroupedSection>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.groupedBackground,
  },
  topBar: {
    paddingTop: 20,
    paddingBottom: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    ...typography.headline,
    color: colors.label,
  },
  done: {
    position: 'absolute',
    right: 16,
    top: 16,
  },
  content: {
    paddingTop: 8,
    paddingBottom: 40,
  },
});
