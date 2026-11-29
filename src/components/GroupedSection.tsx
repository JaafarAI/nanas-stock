import { Children, Fragment, type ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { colors } from '@/theme/colors';
import { typography } from '@/theme/typography';

type Props = {
  /** Small grey text above the section, like "GENERAL" in the Settings app. */
  header?: string;
  /** Small grey text below the section. */
  footer?: string;
  children: ReactNode;
};

/**
 * A rounded "inset grouped" section, the building block of the iOS Settings
 * app. Put <ListRow> elements inside; thin separator lines are added between
 * them automatically.
 */
export function GroupedSection({ header, footer, children }: Props) {
  // Children.toArray drops `null`/`false`, so rows can be shown conditionally.
  const rows = Children.toArray(children);

  return (
    <View style={styles.container}>
      {header ? <Text style={styles.header}>{header.toUpperCase()}</Text> : null}
      <View style={styles.card}>
        {rows.map((row, index) => (
          <Fragment key={index}>
            {index > 0 ? <View style={styles.separator} /> : null}
            {row}
          </Fragment>
        ))}
      </View>
      {footer ? <Text style={styles.footer}>{footer}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginHorizontal: 16,
    marginBottom: 32,
  },
  header: {
    ...typography.footnote,
    color: colors.secondaryLabel,
    marginHorizontal: 16,
    marginBottom: 6,
  },
  card: {
    backgroundColor: colors.cellBackground,
    borderRadius: 10,
    borderCurve: 'continuous', // Apple's smoother "squircle" corners
    overflow: 'hidden',
  },
  separator: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.separator,
    marginLeft: 16,
  },
  footer: {
    ...typography.footnote,
    color: colors.secondaryLabel,
    marginHorizontal: 16,
    marginTop: 6,
  },
});
