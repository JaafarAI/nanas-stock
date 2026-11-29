import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { EmptyState } from '@/components/EmptyState';
import { ItemList } from '@/components/ItemList';
import { listRunningLow } from '@/db/itemsRepo';
import { useDbQuery } from '@/hooks/useDbQuery';

export default function RunningLowScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { data: items } = useDbQuery(listRunningLow);

  return (
    <ItemList
      items={items ?? []}
      onPressItem={(item) => router.push({ pathname: '/low/item/[id]', params: { id: String(item.id) } })}
      emptyComponent={
        items ? (
          <EmptyState symbol="checkmark.circle" title={t('low.emptyTitle')} message={t('low.emptyMessage')} />
        ) : (
          <></>
        )
      }
    />
  );
}
