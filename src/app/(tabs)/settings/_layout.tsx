import { Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { tabStackOptions } from '@/navigation/stackOptions';

export default function SettingsStackLayout() {
  const { t } = useTranslation();

  return (
    <Stack screenOptions={tabStackOptions}>
      <Stack.Screen name="index" options={{ title: t('settings.title') }} />
    </Stack>
  );
}
