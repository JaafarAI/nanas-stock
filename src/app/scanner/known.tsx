/**
 * Scan to Add, known barcode: a half-height sheet over the camera with the
 * item, a "how many" stepper (starts at 1) and a big Add button.
 * Route: /scanner/known?itemId=5
 */
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import { HeaderButton } from '@/components/HeaderButton';
import { ItemThumbnail } from '@/components/ItemThumbnail';
import { NumberStepper } from '@/components/NumberStepper';
import { useDatabase } from '@/db/DatabaseProvider';
import { addStock, getItem } from '@/db/itemsRepo';
import type { SqlDatabase } from '@/db/sql';
import { haptics } from '@/feedback/haptics';
import { showToast } from '@/feedback/toast';
import { useDbQuery } from '@/hooks/useDbQuery';
import { formatQuantity } from '@/i18n/format';
import { addedMessage } from '@/scanner/messages';
import { colors } from '@/theme/colors';
import { typography } from '@/theme/typography';

export default function KnownItemSheet() {
  const { t } = useTranslation();
  const router = useRouter();
  const db = useDatabase();
  const insets = useSafeAreaInsets();
  const { itemId } = useLocalSearchParams<{ itemId: string }>();
  const id = Number(itemId);

  const query = useCallback((database: SqlDatabase) => getItem(database, id), [id]);
  const { data: item } = useDbQuery(query);
  const [amount, setAmount] = useState(1);
  const [saving, setSaving] = useState(false);

  if (!item) {
    return <View style={styles.placeholder} />;
  }

  const add = async () => {
    setSaving(true);
    const result = await addStock(db, item.id, amount);
    if (result.kind === 'added') {
      haptics.success();
      showToast(addedMessage(t, result.item, amount));
    }
    router.back();
  };

  return (
    <View style={[styles.container, { paddingBottom: insets.bottom + 16 }]}>
      <View style={styles.topRow}>
        <HeaderButton title={t('common.cancel')} onPress={() => router.back()} />
      </View>

      <View style={styles.itemRow}>
        <ItemThumbnail photoPath={item.photoPath} size={64} />
        <View style={styles.itemTexts}>
          <Text style={styles.name} numberOfLines={2}>
            {item.name}
          </Text>
          <Text style={styles.stock}>
            {t('scanner.inStock', { stock: formatQuantity(t, item.quantity, item.unit) })}
          </Text>
        </View>
      </View>

      <View style={styles.amountRow}>
        <Text style={styles.howMany}>{t('scanner.howMany')}</Text>
        <NumberStepper value={amount} onChange={setAmount} min={1} accessibilityLabel={t('scanner.howMany')} />
      </View>

      <Pressable
        onPress={() => void add()}
        disabled={saving}
        accessibilityRole="button"
        style={({ pressed }) => [styles.addButton, (pressed || saving) && { opacity: 0.7 }]}>
        <Text style={styles.addText}>{t('common.add')}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  placeholder: {
    height: 300,
  },
  container: {
    paddingHorizontal: 20,
    paddingTop: 12,
    gap: 20,
  },
  topRow: {
    flexDirection: 'row',
  },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  itemTexts: {
    flex: 1,
    gap: 4,
  },
  name: {
    ...typography.title2,
    color: colors.label,
  },
  stock: {
    ...typography.body,
    color: colors.secondaryLabel,
  },
  amountRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.cellBackground,
    borderRadius: 12,
    borderCurve: 'continuous',
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 12,
  },
  howMany: {
    ...typography.body,
    color: colors.label,
    flexShrink: 1,
  },
  addButton: {
    backgroundColor: colors.green,
    borderRadius: 14,
    borderCurve: 'continuous',
    paddingVertical: 16,
    alignItems: 'center',
  },
  addText: {
    ...typography.headline,
    color: colors.white,
  },
});
