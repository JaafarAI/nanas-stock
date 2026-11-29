/**
 * A barcode that no item has yet: is it a new item, or an item she already
 * has (e.g. the same milk from another brand)?
 * Route: /scanner/unknown?barcode=…&mode=add|remove
 *
 * Each choice *replaces* this sheet with the next screen, so closing that
 * screen goes straight back to the camera.
 */
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { Pressable, StyleSheet, Text, View, type ColorValue } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import { HeaderButton } from '@/components/HeaderButton';
import { colors } from '@/theme/colors';
import { typography } from '@/theme/typography';

export default function UnknownBarcodeSheet() {
  const { t } = useTranslation();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { barcode, mode } = useLocalSearchParams<{ barcode: string; mode: 'add' | 'remove' }>();

  return (
    <View style={[styles.container, { paddingBottom: insets.bottom + 16 }]}>
      <View style={styles.topRow}>
        <HeaderButton title={t('common.cancel')} onPress={() => router.back()} />
      </View>

      <View style={styles.header}>
        <SymbolView name="barcode.viewfinder" size={44} tintColor={colors.tint} />
        <Text style={styles.title}>{t('scanner.unknownTitle')}</Text>
        <Text style={styles.message}>{t('scanner.unknownMessage', { barcode })}</Text>
      </View>

      <ChoiceButton
        title={t('scanner.existingItem')}
        subtitle={t('scanner.existingItemHint')}
        color={colors.tint}
        onPress={() => router.replace({ pathname: '/scanner/link', params: { barcode, mode } })}
      />
      <ChoiceButton
        title={t('scanner.newItem')}
        subtitle={t('scanner.newItemHint')}
        color={colors.green}
        onPress={() => router.replace({ pathname: '/scanner/new', params: { barcode, mode } })}
      />
    </View>
  );
}

function ChoiceButton({
  title,
  subtitle,
  color,
  onPress,
}: {
  title: string;
  subtitle: string;
  color: ColorValue;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityHint={subtitle}
      style={({ pressed }) => [styles.choice, { backgroundColor: color }, pressed && { opacity: 0.75 }]}>
      <Text style={styles.choiceTitle}>{title}</Text>
      <Text style={styles.choiceSubtitle}>{subtitle}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 20,
    paddingTop: 12,
    gap: 14,
  },
  topRow: {
    flexDirection: 'row',
  },
  header: {
    alignItems: 'center',
    gap: 6,
    marginBottom: 6,
  },
  title: {
    ...typography.title2,
    color: colors.label,
    textAlign: 'center',
  },
  message: {
    ...typography.body,
    color: colors.secondaryLabel,
    textAlign: 'center',
  },
  choice: {
    borderRadius: 14,
    borderCurve: 'continuous',
    paddingVertical: 14,
    paddingHorizontal: 18,
    gap: 2,
  },
  choiceTitle: {
    ...typography.headline,
    color: colors.white,
  },
  choiceSubtitle: {
    ...typography.subheadline,
    color: colors.white,
    opacity: 0.9,
  },
});
