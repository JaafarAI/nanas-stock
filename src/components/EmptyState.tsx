import { SymbolView, type SFSymbol } from 'expo-symbols';
import { StyleSheet, Text, View } from 'react-native';

import { colors } from '@/theme/colors';
import { typography } from '@/theme/typography';

type Props = {
  /** An SF Symbol name, e.g. "shippingbox". Browse them in Apple's SF Symbols app. */
  symbol: SFSymbol;
  title: string;
  message: string;
};

/** The big grey icon + text that iOS apps show when a list is empty. */
export function EmptyState({ symbol, title, message }: Props) {
  return (
    <View style={styles.container}>
      <SymbolView name={symbol} size={56} tintColor={colors.tertiaryLabel} />
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.message}>{message}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    paddingHorizontal: 32,
    paddingTop: 96,
    gap: 8,
  },
  title: {
    ...typography.title2,
    color: colors.label,
    textAlign: 'center',
    marginTop: 8,
  },
  message: {
    ...typography.body,
    color: colors.secondaryLabel,
    textAlign: 'center',
  },
});
