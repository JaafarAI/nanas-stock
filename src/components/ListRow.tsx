import { SymbolView } from 'expo-symbols';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors } from '@/theme/colors';
import { typography } from '@/theme/typography';

type Props = {
  title: string;
  /** Grey text on the right, e.g. the current setting. */
  value?: string;
  /** A control on the right instead of `value`, e.g. a stepper. */
  accessory?: ReactNode;
  /** Makes the row tappable. Navigation rows show a chevron (›). */
  onPress?: () => void;
  /** Blue text and no chevron: the row does something right here ("Remove…"). */
  action?: boolean;
  /** Red text and no chevron, for actions like "Delete". */
  destructive?: boolean;
  /** Muted text, for placeholder rows like "No changes yet." */
  muted?: boolean;
  /**
   * For "pick one" lists: true shows a blue checkmark, false shows nothing.
   * Leave it out for normal rows.
   */
  checked?: boolean;
};

/** One row inside a <GroupedSection>, like a row in the iOS Settings app. */
export function ListRow({ title, value, accessory, onPress, action, destructive, muted, checked }: Props) {
  const isChoice = checked !== undefined;
  const showChevron = onPress !== undefined && !action && !destructive && !isChoice;

  const content = (
    <>
      <Text
        style={[
          styles.title,
          action && { color: colors.tint },
          destructive && { color: colors.red },
          muted && { color: colors.secondaryLabel },
        ]}
        numberOfLines={2}>
        {title}
      </Text>
      {accessory ??
        (value ? (
          <Text style={styles.value} numberOfLines={1}>
            {value}
          </Text>
        ) : null)}
      {showChevron ? (
        <SymbolView name="chevron.right" size={13} weight="semibold" tintColor={colors.tertiaryLabel} />
      ) : null}
      {checked ? <SymbolView name="checkmark" size={16} weight="semibold" tintColor={colors.tint} /> : null}
    </>
  );

  if (!onPress) {
    return <View style={styles.row}>{content}</View>;
  }

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={value ? `${title}, ${value}` : title}
      accessibilityState={isChoice ? { selected: checked } : undefined}
      style={({ pressed }) => [styles.row, pressed && { backgroundColor: colors.cellPressed }]}>
      {content}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: 44, // Apple's minimum touch target
    paddingHorizontal: 16,
    paddingVertical: 11,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  title: {
    ...typography.body,
    color: colors.label,
    flex: 1,
  },
  value: {
    ...typography.body,
    color: colors.secondaryLabel,
    flexShrink: 1,
    textAlign: 'right',
  },
});
