import { Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { tabStackOptions } from '@/navigation/stackOptions';

/** The Home tab has its own Stack, so screens can be pushed on top of it. */
export default function HomeStackLayout() {
  const { t } = useTranslation();

  return (
    <Stack screenOptions={tabStackOptions}>
      <Stack.Screen name="index" options={{ title: t('home.title') }} />
    </Stack>
  );
}
