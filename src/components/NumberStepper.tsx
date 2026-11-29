import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { SymbolView } from 'expo-symbols';
import { useTranslation } from 'react-i18next';

import { haptics } from '@/feedback/haptics';
import { colors } from '@/theme/colors';
import { typography } from '@/theme/typography';

type Props = {
  value: number;
  onChange: (value: number) => void;
  /** Lowest allowed value (default 0). */
  min?: number;
  /** Read aloud by VoiceOver, e.g. "In stock". */
  accessibilityLabel: string;
};

/**
 * − [ 3 ] +  for whole numbers. She can tap the buttons or tap the number
 * and type it with the number keypad.
 */
export function NumberStepper({ value, onChange, min = 0, accessibilityLabel }: Props) {
  const { t } = useTranslation();
  // While typing, the field may be empty, so we keep the typed text separately.
  const [text, setText] = useState<string | null>(null);

  const step = (delta: number) => {
    const next = Math.max(min, value + delta);
    if (next !== value) {
      haptics.tap();
      onChange(next);
    }
    setText(null);
  };

  const onChangeText = (typed: string) => {
    const digits = typed.replace(/[^0-9]/g, '');
    setText(digits);
    if (digits !== '') {
      onChange(Math.max(min, parseInt(digits, 10)));
    }
  };

  return (
    <View style={styles.row}>
      <RoundButton symbol="minus" label={t('item.decrease')} onPress={() => step(-1)} disabled={value <= min} />
      <TextInput
        style={styles.input}
        value={text ?? String(value)}
        onChangeText={onChangeText}
        onBlur={() => {
          // An empty field goes back to the last valid number.
          setText(null);
        }}
        keyboardType="number-pad"
        selectTextOnFocus
        maxLength={5}
        accessibilityLabel={accessibilityLabel}
      />
      <RoundButton symbol="plus" label={t('item.increase')} onPress={() => step(1)} />
    </View>
  );
}

function RoundButton({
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
      hitSlop={6}
      style={({ pressed }) => [styles.round, (pressed || disabled) && { opacity: 0.4 }]}>
      <SymbolView name={symbol} size={16} weight="bold" tintColor={colors.tint} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  round: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.fill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  input: {
    ...typography.body,
    color: colors.label,
    minWidth: 44,
    textAlign: 'center',
    paddingVertical: 4,
  },
});
