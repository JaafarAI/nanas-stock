/**
 * "Item I Already Have": pick the item from her stock (with a search bar).
 * The scanned barcode is added to that item, so it's recognized next time.
 * Then:
 *   Scan to Add    → the "Add how many?" sheet for that item
 *   Scan to Remove → 1 is removed right away, back to the camera
 * Route: /scanner/link?barcode=…&mode=add|remove
 */
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { addToExistingAction } from '@/actions/itemActions';
import { EmptyState } from '@/components/EmptyState';
import { HeaderButton } from '@/components/HeaderButton';
import { ItemRow } from '@/components/ItemRow';
import { useDatabase } from '@/db/DatabaseProvider';
import { listItems } from '@/db/itemsRepo';
import { useDbQuery } from '@/hooks/useDbQuery';
import { categoryLabel } from '@/i18n/format';
import { DEFAULT_QUERY, queryItems } from '@/logic/itemQuery';
import { colors } from '@/theme/colors';
import type { Item } from '@/types';

export default function LinkToExistingItem() {
  const { t } = useTranslation();
  const router = useRouter();
  const db = useDatabase();
  const { barcode, mode } = useLocalSearchParams<{ barcode: string; mode: 'add' | 'remove' }>();
  const { data: items } = useDbQuery(listItems);
  const [search, setSearch] = useState('');
  const [busy, setBusy] = useState(false);

  const labelFor = (item: Item) => categoryLabel(t, { name: item.categoryName, isSystem: item.categoryIsSystem });
  const visibleItems = items ? queryItems(items, { ...DEFAULT_QUERY, search }, labelFor) : [];

  const choose = async (item: Item) => {
    if (busy) return;
    setBusy(true);
    try {
      const done = await addToExistingAction({ t, db }, item, [barcode], mode);
      if (!done) return;
      if (mode === 'add') {
        // Ask how many she's adding, as for any known barcode.
        router.replace({ pathname: '/scanner/known', params: { itemId: String(item.id) } });
      } else {
        router.back();
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <Stack.Screen
        options={{
          title: t('scanner.chooseItem'),
          headerLeft: () => <HeaderButton title={t('common.cancel')} onPress={() => router.back()} />,
          headerSearchBarOptions: {
            placeholder: t('stock.searchPlaceholder'),
            onChangeText: (event) => setSearch(event.nativeEvent.text),
            hideWhenScrolling: false,
            autoCapitalize: 'none',
          },
        }}
      />
      <FlatList
        data={visibleItems}
        keyExtractor={(item) => String(item.id)}
        contentInsetAdjustmentBehavior="automatic"
        keyboardDismissMode="on-drag"
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.content}
        ItemSeparatorComponent={Separator}
        renderItem={({ item, index }) => (
          <View
            style={[
              styles.row,
              index === 0 && styles.first,
              index === visibleItems.length - 1 && styles.last,
            ]}>
            <ItemRow item={item} onPress={() => void choose(item)} />
          </View>
        )}
        ListEmptyComponent={
          items ? (
            <EmptyState
              symbol="magnifyingglass"
              title={items.length === 0 ? t('stock.emptyTitle') : t('stock.noMatchesTitle')}
              message=""
            />
          ) : undefined
        }
      />
    </>
  );
}

function Separator() {
  return (
    <View style={styles.separatorContainer}>
      <View style={styles.separator} />
    </View>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingTop: 8,
    paddingBottom: 32,
  },
  row: {
    marginHorizontal: 16,
    overflow: 'hidden',
    backgroundColor: colors.cellBackground,
  },
  first: {
    borderTopLeftRadius: 10,
    borderTopRightRadius: 10,
  },
  last: {
    borderBottomLeftRadius: 10,
    borderBottomRightRadius: 10,
  },
  separatorContainer: {
    marginHorizontal: 16,
    backgroundColor: colors.cellBackground,
  },
  separator: {
    marginLeft: 16 + 44 + 12,
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.separator,
  },
});
