/**
 * Stock actions that several screens offer (detail screen, swipe actions),
 * including the confirmation dialogs and feedback, so they behave the same
 * everywhere. Alert / Alert.prompt show Apple's own dialog boxes.
 */
import type { TFunction } from 'i18next';
import { Alert } from 'react-native';

import { addToExistingItem, deleteItem, removeStock, setQuantity } from '@/db/itemsRepo';
import type { SqlDatabase } from '@/db/sql';
import { haptics } from '@/feedback/haptics';
import { showToast } from '@/feedback/toast';
import { formatQuantity } from '@/i18n/format';
import { isRunningLow } from '@/logic/stock';
import { addedMessage, removedMessage } from '@/scanner/messages';
import { deletePhoto } from '@/services/photos';
import type { Item } from '@/types';

type Context = { t: TFunction; db: SqlDatabase };

function warnAlreadyZero(t: TFunction, item: Item) {
  haptics.warning();
  showToast(t('item.alreadyZero', { name: item.name }), 'warning');
}

/** −1 right away (no confirmation). Tells her when it's already at 0. */
export async function removeOneAction({ t, db }: Context, item: Item): Promise<void> {
  const result = await removeStock(db, item.id, 1);
  if (result.kind === 'removed') {
    const low = isRunningLow(result.item.quantity, result.item.minimumLevel);
    haptics.tap();
    showToast(removedMessage(t, result.item, low), low ? 'warning' : 'success');
  } else if (result.kind === 'alreadyZero') {
    warnAlreadyZero(t, item);
  }
}

/** Sets the stock to 0 (used after "not that many in stock"). */
async function setToZero({ t, db }: Context, item: Item): Promise<void> {
  const result = await setQuantity(db, item.id, 0);
  if (result.kind === 'updated') {
    haptics.success();
    showToast(t('scanner.inStock', { stock: formatQuantity(t, 0, item.unit) }), 'warning');
  }
}

/** "How many did you remove?" with the number keypad. */
export function askRemoveAmountAction(context: Context, item: Item): void {
  const { t, db } = context;
  if (item.quantity === 0) {
    warnAlreadyZero(t, item);
    return;
  }

  Alert.prompt(
    t('item.removePrompt'),
    item.name,
    [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('item.removeButton'),
        isPreferred: true,
        onPress: async (typed?: string) => {
          const amount = Number((typed ?? '').trim());
          if (!Number.isInteger(amount) || amount < 1) {
            haptics.warning();
            Alert.alert(t('item.removeInvalid'));
            return;
          }
          const result = await removeStock(db, item.id, amount);
          if (result.kind === 'removed') {
            haptics.success();
            showToast(
              t('item.removedAmount', {
                count: amount,
                name: result.item.name,
                stock: formatQuantity(t, result.item.quantity, result.item.unit),
              }),
            );
          } else if (result.kind === 'alreadyZero') {
            warnAlreadyZero(t, item);
          } else if (result.kind === 'moreThanInStock') {
            haptics.warning();
            Alert.alert(t('item.removeMoreTitle'), t('item.removeMoreMessage', { stock: result.item.quantity }), [
              { text: t('common.cancel'), style: 'cancel' },
              { text: t('item.setToZero'), style: 'destructive', onPress: () => setToZero(context, result.item) },
            ]);
          }
        },
      },
    ],
    'plain-text',
    '1',
    'number-pad',
  );
}

/**
 * "This is an item I already have": adds the barcodes to the existing item,
 * then either adds the stock she entered (mode 'add') or removes 1 (mode
 * 'remove', when this started from Scan to Remove). Shows the result.
 * Returns true when it worked.
 */
export async function addToExistingAction(
  { t, db }: Context,
  existing: Item,
  barcodes: string[],
  mode: 'add' | 'remove',
  quantity: number = 0,
): Promise<boolean> {
  const result = await addToExistingItem(db, existing.id, barcodes, mode === 'add' ? quantity : 0);
  if (result.kind === 'barcodeInUse') {
    haptics.warning();
    Alert.alert(
      t('item.errors.barcodeInUseTitle'),
      t('item.errors.barcodeInUseMessage', { barcode: result.barcode, name: result.itemName }),
    );
    return false;
  }
  if (result.kind === 'notFound') {
    Alert.alert(t('item.notFound'));
    return false;
  }

  if (mode === 'remove') {
    const removed = await removeStock(db, existing.id, 1);
    if (removed.kind === 'removed') {
      const low = isRunningLow(removed.item.quantity, removed.item.minimumLevel);
      haptics.success();
      showToast(removedMessage(t, removed.item, low), low ? 'warning' : 'success');
    } else if (removed.kind === 'alreadyZero') {
      warnAlreadyZero(t, removed.item);
    }
    return true;
  }

  haptics.success();
  showToast(quantity > 0 ? addedMessage(t, result.item, quantity) : t('scanner.linked', { name: result.item.name }));
  return true;
}

/** Asks "Delete “Milk”?" and deletes after she confirms. */
export function confirmDeleteAction({ t, db }: Context, item: Item, onDeleted?: () => void): void {
  Alert.alert(t('item.deleteConfirmTitle', { name: item.name }), t('item.deleteConfirmMessage'), [
    { text: t('common.cancel'), style: 'cancel' },
    {
      text: t('common.delete'),
      style: 'destructive',
      onPress: async () => {
        const result = await deleteItem(db, item.id);
        if (result.kind === 'deleted') {
          // The item is gone from the database; now remove its photo file too.
          deletePhoto(result.photoPath);
          haptics.success();
          showToast(t('item.deleted', { name: item.name }));
          onDeleted?.();
        }
      },
    },
  ]);
}
