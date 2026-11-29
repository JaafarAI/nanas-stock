import { SymbolView, type SFSymbol } from 'expo-symbols';
import { Pressable, StyleSheet, Text } from 'react-native';

import { colors } from '@/theme/colors';
import { typography } from '@/theme/typography';

type Props = {
  onPress: () => void;
  /** Shows an SF Symbol (e.g. "plus") instead of text. */
  symbol?: SFSymbol;
  /** Shows text (e.g. "Save"). */
  title?: string;
  /** Read aloud by VoiceOver; required when only a symbol is shown. */
  accessibilityLabel?: string;
  /** Bold text, for the main action of a screen (e.g. "Save"). */
  prominent?: boolean;
  disabled?: boolean;
};

/** A button for the navigation bar at the top of a screen. */
export function HeaderButton({ onPress, symbol, title, accessibilityLabel, prominent, disabled }: Props) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? title}
      hitSlop={10}
      style={({ pressed }) => [styles.button, (pressed || disabled) && styles.dimmed]}>
      {symbol ? (
        <SymbolView name={symbol} size={22} tintColor={colors.tint} />
      ) : (
        <Text style={[styles.text, prominent && styles.prominent]}>{title}</Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    paddingHorizontal: 6,
    minHeight: 32,
    justifyContent: 'center',
  },
  dimmed: {
    opacity: 0.4,
  },
  text: {
    ...typography.body,
    color: colors.tint,
  },
  prominent: {
    fontWeight: '600',
  },
});
