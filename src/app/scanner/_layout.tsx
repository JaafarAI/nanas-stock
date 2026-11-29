/**
 * The scanner opens full-screen (see the root layout) at /scanner/camera.
 * Inside it, this Stack shows the sheets that slide up over the camera:
 *   known   → "Add how many?" for a barcode we know (half-height sheet)
 *   unknown → a barcode no item has: "new item, or one I already have?"
 *   new     → "What is this?" for a new item (full form)
 *   link    → pick the item she already has, to add the barcode to it
 */
import { Stack } from 'expo-router';

import { colors } from '@/theme/colors';

const halfSheet = {
  presentation: 'formSheet',
  sheetAllowedDetents: 'fitToContents',
  sheetGrabberVisible: true,
  contentStyle: { backgroundColor: colors.groupedBackground },
} as const;

const fullSheet = {
  presentation: 'modal',
  headerShown: true,
  contentStyle: { backgroundColor: colors.groupedBackground },
} as const;

export default function ScannerLayout() {
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="camera" />
      <Stack.Screen name="known" options={halfSheet} />
      <Stack.Screen name="unknown" options={halfSheet} />
      <Stack.Screen name="new" options={fullSheet} />
      <Stack.Screen name="link" options={fullSheet} />
    </Stack>
  );
}
