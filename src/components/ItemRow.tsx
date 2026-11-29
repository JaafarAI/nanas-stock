import { SymbolView } from 'expo-symbols';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { categoryLabel, formatQuantity } from '@/i18n/format';
import { isRunningLow } from '@/logic/stock';
import { colors } from '@/theme/colors';
import { typography } from '@/theme/typography';
import type { Item } from '@/types';

import { ItemThumbnail } from './ItemThumbnail';
import { LowBadge } from './LowBadge';

type Props = {
  item: Item;
  onPress: () => void;
};

/** One item in a list: photo, name, category, stock and a "Low" badge. */
export function ItemRow({ item, onPress }: Props) {
  const { t } = useTranslation();
  const low = isRunningLow(item.quantity, item.minimumLevel);
  const quantity = formatQuantity(t, item.quantity, item.unit);
  const category = categoryLabel(t, { name: item.categoryName, isSystem: item.categoryIsSystem });

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={[item.name, quantity, category, low ? t('item.lowBadge') : null].filter(Boolean).join(', ')}
      style={({ pressed }) => [styles.row, pressed && { backgroundColor: colors.cellPressed }]}>
      <ItemThumbnail photoPath={item.photoPath} />
      <View style={styles.texts}>
        <Text style={styles.name} numberOfLines={2}>
          {item.name}
        </Text>
        <Text style={styles.category} numberOfLines={1}>
          {category}
        </Text>
      </View>
      <View style={styles.right}>
        <Text style={[styles.quantity, low && { color: colors.orange }]} numberOfLines={1}>
          {quantity}
        </Text>
        {low ? <LowBadge /> : null}
      </View>
      <SymbolView name="chevron.right" size={13} weight="semibold" tintColor={colors.tertiaryLabel} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 10,
    minHeight: 64,
    backgroundColor: colors.cellBackground,
  },
  texts: {
    flex: 1,
    gap: 2,
  },
  name: {
    ...typography.body,
    color: colors.label,
  },
  category: {
    ...typography.subheadline,
    color: colors.secondaryLabel,
  },
  right: {
    alignItems: 'flex-end',
    gap: 4,
    maxWidth: '40%',
  },
  quantity: {
    ...typography.body,
    color: colors.secondaryLabel,
  },
});
