/**
 * A new barcode that she says is a new item: "What is this?" — the item
 * form with the scanned barcode already filled in. After Save she's back in
 * the scanner.
 * Route: /scanner/new?barcode=8711200123456&mode=add|remove
 */
import { useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { addToExistingAction } from '@/actions/itemActions';
import { useDatabase } from '@/db/DatabaseProvider';
import { createItem } from '@/db/itemsRepo';
import { showToast } from '@/feedback/toast';
import { addedMessage } from '@/scanner/messages';
import { ItemFormScreen, newItemInput } from '@/screens/ItemFormScreen';

export default function WhatIsThisSheet() {
  const { t } = useTranslation();
  const db = useDatabase();
  const { barcode, mode } = useLocalSearchParams<{ barcode: string; mode?: 'add' | 'remove' }>();

  return (
    <ItemFormScreen
      title={t('scanner.whatIsThis')}
      initial={newItemInput({ barcodes: [barcode] })}
      onSave={(input) => createItem(db, input)}
      onSaved={(item) => showToast(addedMessage(t, item, item.quantity))}
      // She typed the name of an item she already has, and says it's the same:
      // add this barcode to that item (and add / remove stock as she was doing).
      onSameItem={(existing, input) =>
        addToExistingAction({ t, db }, existing, input.barcodes, mode ?? 'add', input.quantity)
      }
      autoFocusName
      // The barcode was just scanned, so no "Scan Barcode" button here.
      allowScan={false}
    />
  );
}
