/** Route: /new-item — the "New Item" sheet. */
import { useTranslation } from 'react-i18next';

import { addToExistingAction } from '@/actions/itemActions';
import { useDatabase } from '@/db/DatabaseProvider';
import { createItem } from '@/db/itemsRepo';
import { showToast } from '@/feedback/toast';
import { ItemFormScreen, newItemInput } from '@/screens/ItemFormScreen';

const EMPTY_ITEM = newItemInput();

export default function NewItemRoute() {
  const { t } = useTranslation();
  const db = useDatabase();

  return (
    <ItemFormScreen
      title={t('item.newTitle')}
      initial={EMPTY_ITEM}
      onSave={(input) => createItem(db, input)}
      onSaved={(item) => showToast(t('item.saved', { name: item.name }))}
      // Same name as an existing item and she says it's the same one:
      // add the barcodes and the quantity she entered to that item instead.
      onSameItem={(existing, input) =>
        addToExistingAction({ t, db }, existing, input.barcodes, 'add', input.quantity)
      }
      autoFocusName
    />
  );
}
