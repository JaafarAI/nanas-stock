import type { NativeStackNavigationOptions } from 'expo-router';

import { colors } from '@/theme/colors';

/**
 * Header settings shared by the Stack inside every tab: big iOS "large
 * titles" that shrink into the header bar when you scroll, and the grey
 * grouped background used by Apple's own list screens.
 */
export const tabStackOptions: NativeStackNavigationOptions = {
  headerLargeTitleEnabled: true,
  headerLargeTitleShadowVisible: false,
  contentStyle: { backgroundColor: colors.groupedBackground },
};
