/**
 * iOS system colors. `PlatformColor` asks iOS for the color by name, so every
 * color automatically switches between light and dark mode (and follows the
 * "Increase Contrast" accessibility setting) without any code on our side.
 *
 * Names: https://developer.apple.com/documentation/uikit/standard-colors
 */
import { PlatformColor } from 'react-native';

export const colors = {
  // Text
  label: PlatformColor('label'),
  secondaryLabel: PlatformColor('secondaryLabel'),
  tertiaryLabel: PlatformColor('tertiaryLabel'),

  // Backgrounds for "grouped" screens like the Settings app
  groupedBackground: PlatformColor('systemGroupedBackground'),
  cellBackground: PlatformColor('secondarySystemGroupedBackground'),
  cellPressed: PlatformColor('systemGray4'),
  separator: PlatformColor('separator'),
  /** Soft grey fill, e.g. behind the photo placeholder or round buttons. */
  fill: PlatformColor('tertiarySystemFill'),
  placeholder: PlatformColor('placeholderText'),

  // Accent colors
  tint: PlatformColor('systemBlue'),
  green: PlatformColor('systemGreen'),
  orange: PlatformColor('systemOrange'),
  red: PlatformColor('systemRed'),
  gray: PlatformColor('systemGray'),
  white: '#FFFFFF',
} as const;
