/**
 * The Stock tab: the items she has (items at 0 are hidden unless she picks
 * "Out of stock" or "All items" in Filter & Sort, or searches for them),
 * with Apple's search bar, a Filter & Sort button and a + button.
 * Swipe a row left for −1 / Delete.
 */
import { Stack, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { EmptyState } from '@/components/EmptyState';
import { HeaderButton } from '@/components/HeaderButton';
import { ItemList } from '@/components/ItemList';
import { listCategories } from '@/db/categoriesRepo';
import { useDatabase } from '@/db/DatabaseProvider';
import { listItems } from '@/db/itemsRepo';
import { useDbQuery } from '@/hooks/useDbQuery';
import { categoryLabel } from '@/i18n/format';
import { DEFAULT_QUERY, hasActiveFilters, queryItems, type ItemQuery } from '@/logic/itemQuery';
import { clearStockFilters, loadStockSort, useStockFilters } from '@/state/stockFilters';
import { colors } from '@/theme/colors';
import { typography } from '@/theme/typography';
import type { Item } from '@/types';

export default function StockScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const db = useDatabase();
  const { data: items } = useDbQuery(listItems);
  const { data: categories } = useDbQuery(listCategories);
  const filters = useStockFilters();
  const [search, setSearch] = useState('');

  // Use the sort order she picked last time.
  useEffect(() => {
    void loadStockSort(db);
  }, [db]);

  // A category that has been deleted can't be a filter any more.
  const filterCategory = categories?.find((c) => c.id === filters.categoryId) ?? null;
  const query: ItemQuery = {
    search,
    categoryId: filterCategory?.id ?? null,
    show: filters.show,
    sort: filters.sort,
  };
  const labelFor = (item: Item) => categoryLabel(t, { name: item.categoryName, isSystem: item.categoryIsSystem });
  const visibleItems = items ? queryItems(items, query, labelFor) : [];
  const filtering = hasActiveFilters(query);

  const activeFilterNames = [
    query.show !== DEFAULT_QUERY.show ? t(`filters.show.${query.show}`) : null,
    filterCategory ? categoryLabel(t, filterCategory) : null,
  ].filter((name): name is string => name !== null);

  // Everything she has is used up: say where those items went, instead of "nothing found".
  const allOut =
    items !== undefined &&
    items.length > 0 &&
    !filtering &&
    search.trim() === '' &&
    items.every((item) => item.quantity === 0);

  let emptyComponent = <></>;
  if (items && items.length === 0) {
    emptyComponent = <EmptyState symbol="shippingbox" title={t('stock.emptyTitle')} message={t('stock.emptyMessage')} />;
  } else if (allOut) {
    emptyComponent = <EmptyState symbol="cart" title={t('stock.allOutTitle')} message={t('stock.allOutMessage')} />;
  } else if (items) {
    emptyComponent = (
      <EmptyState symbol="magnifyingglass" title={t('stock.noMatchesTitle')} message={t('stock.noMatchesMessage')} />
    );
  }

  return (
    <>
      <Stack.Screen
        options={{
          headerSearchBarOptions: {
            placeholder: t('stock.searchPlaceholder'),
            onChangeText: (event) => setSearch(event.nativeEvent.text),
            // Always visible, so she doesn't have to know to pull the list down.
            hideWhenScrolling: false,
            autoCapitalize: 'none',
          },
          headerRight: () => (
            <View style={styles.headerButtons}>
              <HeaderButton
                symbol={filtering ? 'line.3.horizontal.decrease.circle.fill' : 'line.3.horizontal.decrease.circle'}
                accessibilityLabel={t('stock.filter')}
                onPress={() => router.push('/stock/filter')}
              />
              <HeaderButton
                symbol="plus"
                accessibilityLabel={t('stock.addItem')}
                onPress={() => router.push('/new-item')}
              />
            </View>
          ),
        }}
      />
      <ItemList
        items={visibleItems}
        onPressItem={(item) => router.push({ pathname: '/stock/item/[id]', params: { id: String(item.id) } })}
        emptyComponent={emptyComponent}
        header={
          filtering ? (
            <View style={styles.filterBar}>
              <Text style={styles.filterText} numberOfLines={2}>
                {t('stock.showing', { filters: activeFilterNames.join(' · ') })}
              </Text>
              <Pressable onPress={clearStockFilters} accessibilityRole="button" hitSlop={8}>
                <Text style={styles.clearText}>{t('stock.clearFilters')}</Text>
              </Pressable>
            </View>
          ) : null
        }
      />
    </>
  );
}

const styles = StyleSheet.create({
  headerButtons: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  filterBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginHorizontal: 32,
    marginBottom: 8,
  },
  filterText: {
    ...typography.footnote,
    color: colors.secondaryLabel,
    flex: 1,
  },
  clearText: {
    ...typography.footnote,
    fontWeight: '600',
    color: colors.tint,
  },
});
