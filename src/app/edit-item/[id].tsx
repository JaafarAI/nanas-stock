/** Route: /edit-item/5 — the "Edit Item" sheet for item 5. */
import { useLocalSearchParams } from 'expo-router';
import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';

import { EmptyState } from '@/components/EmptyState';
import { useDatabase } from '@/db/DatabaseProvider';
import { getItem, updateItem } from '@/db/itemsRepo';
import { showToast } from '@/feedback/toast';
import type { SqlDatabase } from '@/db/sql';
import { useDbQuery } from '@/hooks/useDbQuery';
import { ItemFormScreen } from '@/screens/ItemFormScreen';
import type { Item, ItemInput } from '@/types';

function toInput(item: Item): ItemInput {
  return {
    name: item.name,
    barcodes: item.barcodes,
    quantity: item.quantity,
    unit: item.unit,
    categoryId: item.categoryId,
    minimumLevel: item.minimumLevel,
    photoPath: item.photoPath,
  };
}

export default function EditItemRoute() {
  const { t } = useTranslation();
  const db = useDatabase();
  const { id } = useLocalSearchParams<{ id: string }>();
  const itemId = Number(id);

  const query = useCallback((database: SqlDatabase) => getItem(database, itemId), [itemId]);
  const { data: item, status } = useDbQuery(query);

  if (status === 'loading') {
    return null;
  }
  if (!item) {
    return <EmptyState symbol="questionmark.circle" title={t('item.notFound')} message="" />;
  }

  return (
    <ItemFormScreen
      // `key` makes the form start fresh if a different item is opened.
      key={item.id}
      title={t('item.editTitle')}
      initial={toInput(item)}
      onSave={(input) => updateItem(db, item.id, input)}
      onSaved={() => showToast(t('item.changesSaved'))}
    />
  );
}
