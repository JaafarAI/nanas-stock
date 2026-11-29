import { SymbolView, type SFSymbol } from 'expo-symbols';
import { Pressable, StyleSheet, Text, View, type ColorValue } from 'react-native';

import { colors } from '@/theme/colors';
import { typography } from '@/theme/typography';

type Props = {
  title: string;
  subtitle: string;
  symbol: SFSymbol;
  /** Background color of the button. */
  color: ColorValue;
  onPress: () => void;
};

/** The large, easy-to-hit Scan buttons on the Home screen. */
export function BigActionButton({ title, subtitle, symbol, color, onPress }: Props) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityHint={subtitle}
      style={({ pressed }) => [styles.button, { backgroundColor: color }, pressed && styles.pressed]}>
      <SymbolView name={symbol} size={36} tintColor={colors.white} />
      <View style={styles.texts}>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.subtitle}>{subtitle}</Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    minHeight: 88,
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderRadius: 16,
    borderCurve: 'continuous',
  },
  pressed: {
    opacity: 0.75,
  },
  texts: {
    flex: 1,
    gap: 2,
  },
  title: {
    ...typography.title3,
    color: colors.white,
  },
  subtitle: {
    ...typography.subheadline,
    color: colors.white,
    opacity: 0.9,
  },
});
