/**
 * Apple's standard text styles (sizes at the default text size).
 * We never set a font family, so iOS uses its own system font (San Francisco).
 * React Native scales these with the user's "Larger Text" setting.
 */
import type { TextStyle } from 'react-native';

export const typography = {
  title2: { fontSize: 22, fontWeight: '700' },
  title3: { fontSize: 20, fontWeight: '600' },
  headline: { fontSize: 17, fontWeight: '600' },
  body: { fontSize: 17 },
  subheadline: { fontSize: 15 },
  footnote: { fontSize: 13 },
} satisfies Record<string, TextStyle>;
