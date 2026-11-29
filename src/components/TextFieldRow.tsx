import { StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';

import { colors } from '@/theme/colors';
import { typography } from '@/theme/typography';

type Props = Omit<TextInputProps, 'style'> & {
  label: string;
  /** Red text under the field, e.g. "Please enter a name." */
  error?: string;
};

/** A row with a label on the left and a text field on the right, for forms. */
export function TextFieldRow({ label, error, ...inputProps }: Props) {
  return (
    <View style={styles.container}>
      <View style={styles.row}>
        <Text style={styles.label}>{label}</Text>
        <TextInput
          style={styles.input}
          placeholderTextColor={colors.placeholder}
          clearButtonMode="while-editing"
          accessibilityLabel={label}
          {...inputProps}
        />
      </View>
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 16,
    paddingVertical: 11,
    gap: 4,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 22,
  },
  label: {
    ...typography.body,
    color: colors.label,
  },
  input: {
    ...typography.body,
    color: colors.label,
    flex: 1,
    textAlign: 'right',
    paddingVertical: 0,
  },
  error: {
    ...typography.footnote,
    color: colors.red,
  },
});
