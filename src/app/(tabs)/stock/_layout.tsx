import { Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { tabStackOptions } from '@/navigation/stackOptions';

export default function StockStackLayout() {
  const { t } = useTranslation();

  return (
    <Stack screenOptions={tabStackOptions}>
      <Stack.Screen name="index" options={{ title: t('stock.title') }} />
      {/* Filter & Sort slides up as a sheet; drag it to full height if needed. */}
      <Stack.Screen
        name="filter"
        options={{
          presentation: 'formSheet',
          headerShown: false,
          sheetAllowedDetents: [0.75, 1],
          sheetGrabberVisible: true,
        }}
      />
    </Stack>
  );
}
