import { StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import type { StockStatus } from '@/logic/stock';
import { colors } from '@/theme/colors';

/** The color that goes with a stock status: red when out, orange when low. */
export function statusColor(status: StockStatus) {
  return status === 'out' ? colors.red : status === 'low' ? colors.orange : undefined;
}

/** The small label on items that are low ("Low", orange) or gone ("Out", red). */
export function StockBadge({ status }: { status: StockStatus }) {
  const { t } = useTranslation();
  if (status === 'ok') {
    return null;
  }
  return (
    <View style={[styles.badge, { backgroundColor: statusColor(status) }]}>
      <Text style={styles.text}>{status === 'out' ? t('item.outBadge') : t('item.lowBadge')}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  text: {
    color: colors.white,
    fontSize: 12,
    fontWeight: '600',
  },
});
