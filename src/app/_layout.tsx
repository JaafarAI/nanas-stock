/**
 * Root layout: the outermost wrapper around every screen.
 *
 * - Loads the translations (the `@/i18n` import runs its setup code).
 * - Opens and upgrades the database (DatabaseProvider).
 * - Gives navigation the right light/dark theme.
 * - Holds the root Stack: the tab bar, plus the screens that slide up over
 *   it (new item, edit item, scanner).
 */
import '@/i18n';

import { StatusBar } from 'expo-status-bar';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import { useColorScheme } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { ToastHost } from '@/components/ToastHost';
import { DatabaseProvider } from '@/db/DatabaseProvider';

export default function RootLayout() {
  const scheme = useColorScheme();

  return (
    // Needed for swipe actions on list rows.
    <GestureHandlerRootView style={{ flex: 1 }}>
      <ThemeProvider value={scheme === 'dark' ? DarkTheme : DefaultTheme}>
        <StatusBar style="auto" />
        <DatabaseProvider>
          <Stack screenOptions={{ headerShown: false }}>
            <Stack.Screen name="(tabs)" />
            {/* Sheets that slide up over the tabs, with their own header (Cancel / Save). */}
            <Stack.Screen name="new-item" options={{ presentation: 'modal', headerShown: true }} />
            <Stack.Screen name="edit-item/[id]" options={{ presentation: 'modal', headerShown: true }} />
            {/* The camera covers the whole screen; it has its own sheets inside (src/app/scanner). */}
            <Stack.Screen name="scanner" options={{ presentation: 'fullScreenModal' }} />
          </Stack>
          {/* Short messages like "Added 1 × Milk" (see src/feedback/toast.ts). */}
          <ToastHost />
        </DatabaseProvider>
      </ThemeProvider>
    </GestureHandlerRootView>
  );
}
