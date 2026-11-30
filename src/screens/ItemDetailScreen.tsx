/**
 * One item: its stock with big − and + buttons, "Remove…", its details,
 * Edit and Delete. Used by the Home, Stock and Running low tabs (each tab
 * has a tiny route file that shows this screen), so the tab bar stays
 * visible like in Apple's apps.
 */
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useCallback } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { askRemoveAmountAction, confirmDeleteAction, removeOneAction } from '@/actions/itemActions';
import { EmptyState } from '@/components/EmptyState';
import { GroupedSection } from '@/components/GroupedSection';
import { HeaderButton } from '@/components/HeaderButton';
import { ItemThumbnail } from '@/components/ItemThumbnail';
import { ListRow } from '@/components/ListRow';
import { StockBadge, statusColor } from '@/components/StockBadge';
import { useDatabase } from '@/db/DatabaseProvider';
import { addStock, getItem } from '@/db/itemsRepo';
import type { SqlDatabase } from '@/db/sql';
import { haptics } from '@/feedback/haptics';
import { showToast } from '@/feedback/toast';
import { useDbQuery } from '@/hooks/useDbQuery';
import { capitalize, categoryLabel, unitLabel } from '@/i18n/format';
import { stockStatus } from '@/logic/stock';
import { addedMessage } from '@/scanner/messages';
import { colors } from '@/theme/colors';
import { typography } from '@/theme/typography';

export default function ItemDetailScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const db = useDatabase();
  const { id } = useLocalSearchParams<{ id: string }>();
  const itemId = Number(id);

  const query = useCallback((database: SqlDatabase) => getItem(database, itemId), [itemId]);
  const { data: item, status } = useDbQuery(query);

  if (status === 'loading') {
    return null;
  }
  if (!item) {
    return (
      <>
        <Stack.Screen options={{ title: '' }} />
        <EmptyState symbol="questionmark.circle" title={t('item.notFound')} message="" />
      </>
    );
  }

  const stock = stockStatus(item.quantity, item.minimumLevel);
  const context = { t, db };

  const increase = async () => {
    const result = await addStock(db, item.id, 1);
    if (result.kind === 'added') {
      haptics.tap();
      showToast(addedMessage(t, result.item, 1));
    }
  };

  return (
    <>
      <Stack.Screen
        options={{
          title: item.name,
          headerRight: () => (
            <HeaderButton
              title={t('common.edit')}
              onPress={() => router.push({ pathname: '/edit-item/[id]', params: { id: String(item.id) } })}
            />
          ),
        }}
      />
      <ScrollView contentInsetAdjustmentBehavior="automatic">
        <View style={styles.header}>
          <ItemThumbnail photoPath={item.photoPath} size={88} />
          <View style={styles.headerTexts}>
            <Text style={styles.category}>
              {categoryLabel(t, { name: item.categoryName, isSystem: item.categoryIsSystem })}
            </Text>
            <StockBadge status={stock} />
          </View>
        </View>

        <GroupedSection header={t('item.quantity')}>
          <View style={styles.stockRow}>
            <BigRoundButton
              symbol="minus"
              label={t('item.decrease')}
              disabled={item.quantity === 0}
              onPress={() => void removeOneAction(context, item)}
            />
            <View style={styles.stockTexts} accessible accessibilityLabel={`${item.quantity} ${unitLabel(t, item.unit, item.quantity)}`}>
              <Text style={[styles.stockNumber, stock !== 'ok' && { color: statusColor(stock) }]}>
                {item.quantity}
              </Text>
              <Text style={styles.stockUnit}>{unitLabel(t, item.unit, item.quantity)}</Text>
            </View>
            <BigRoundButton symbol="plus" label={t('item.increase')} onPress={() => void increase()} />
          </View>
          <ListRow title={t('item.remove')} action onPress={() => askRemoveAmountAction(context, item)} />
        </GroupedSection>

        <GroupedSection>
          <ListRow title={t('item.unit')} value={capitalize(unitLabel(t, item.unit, 2))} />
          <ListRow
            title={t('item.category')}
            value={categoryLabel(t, { name: item.categoryName, isSystem: item.categoryIsSystem })}
          />
          <ListRow title={t('item.minimum')} value={String(item.minimumLevel)} />
        </GroupedSection>

        <GroupedSection header={t('item.barcodes')}>
          {item.barcodes.length === 0 ? <ListRow title={t('item.noBarcodes')} muted /> : null}
          {item.barcodes.map((barcode) => (
            <ListRow key={barcode} title={barcode} />
          ))}
        </GroupedSection>

        <GroupedSection>
          <ListRow
            title={t('item.deleteItem')}
            destructive
            onPress={() => confirmDeleteAction(context, item, () => router.back())}
          />
        </GroupedSection>
      </ScrollView>
    </>
  );
}

function BigRoundButton({
  symbol,
  label,
  onPress,
  disabled,
}: {
  symbol: 'minus' | 'plus';
  label: string;
  onPress: () => void;
  disabled?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [styles.bigButton, (pressed || disabled) && { opacity: 0.4 }]}>
      <SymbolView name={symbol} size={26} weight="bold" tintColor={colors.white} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    marginHorizontal: 20,
    marginTop: 8,
    marginBottom: 24,
  },
  headerTexts: {
    flex: 1,
    alignItems: 'flex-start',
    gap: 6,
  },
  category: {
    ...typography.body,
    color: colors.secondaryLabel,
  },
  stockRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 16,
  },
  stockTexts: {
    alignItems: 'center',
    flex: 1,
  },
  stockNumber: {
    fontSize: 48,
    fontWeight: '700',
    color: colors.label,
    fontVariant: ['tabular-nums'],
  },
  stockUnit: {
    ...typography.subheadline,
    color: colors.secondaryLabel,
  },
  bigButton: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: colors.tint,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
