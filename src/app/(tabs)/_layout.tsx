/**
 * The bottom tab bar. NativeTabs draws Apple's real UITabBar, so it looks
 * and behaves exactly like the tab bar in Apple's own apps.
 *
 * Each `name` matches a folder next to this file:
 *   (home)/   → Home tab, the start screen (the brackets keep "home" out of the URL)
 *   stock/    → Stock tab
 *   low/      → Running low tab
 *   settings/ → Settings tab
 */
import { NativeTabs } from 'expo-router/native-tabs';
import { useTranslation } from 'react-i18next';

import { countRunningLow } from '@/db/itemsRepo';
import { useDbQuery } from '@/hooks/useDbQuery';

export default function TabLayout() {
  const { t } = useTranslation();
  const { data: lowCount } = useDbQuery(countRunningLow);

  return (
    <NativeTabs>
      <NativeTabs.Trigger name="(home)">
        <NativeTabs.Trigger.Label>{t('tabs.home')}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'house', selected: 'house.fill' }} />
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="stock">
        <NativeTabs.Trigger.Label>{t('tabs.stock')}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'shippingbox', selected: 'shippingbox.fill' }} />
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="low">
        <NativeTabs.Trigger.Label>{t('tabs.low')}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon
          sf={{ default: 'exclamationmark.triangle', selected: 'exclamationmark.triangle.fill' }}
        />
        {/*
          The red number on the tab: how many items are running low.
          Only added when there's at least one: Expo Router shows a badge for
          any text, even "0", so leaving it out is the only way to hide it.
        */}
        {lowCount ? <NativeTabs.Trigger.Badge>{String(lowCount)}</NativeTabs.Trigger.Badge> : null}
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="settings">
        <NativeTabs.Trigger.Label>{t('tabs.settings')}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'gearshape', selected: 'gearshape.fill' }} />
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
