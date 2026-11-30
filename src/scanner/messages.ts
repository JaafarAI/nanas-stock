/** The short messages the scanner shows after each action. */
import type { TFunction } from 'i18next';

import { formatQuantity } from '@/i18n/format';
import type { Item } from '@/types';

/** "Added 2 × Milk. Stock: 4 packs." */
export function addedMessage(t: TFunction, item: Item, amount: number): string {
  return t('scanner.added', { count: amount, name: item.name, stock: formatQuantity(t, item.quantity, item.unit) });
}

/**
 * "Removed 1 × Milk. Stock: 3 packs." (+ "Running low!"),
 * or "Removed 1 × Milk. Milk is now out." when that was the last one.
 */
export function removedMessage(t: TFunction, item: Item, nowRunningLow: boolean): string {
  if (item.quantity === 0) {
    return t('scanner.removedOut', { name: item.name });
  }
  const stock = formatQuantity(t, item.quantity, item.unit);
  return nowRunningLow
    ? t('scanner.removedLow', { name: item.name, stock })
    : t('scanner.removed', { name: item.name, stock });
}

/** "Removed 3 × Milk. Stock: 1 pack." or "… Milk is now out." */
export function removedAmountMessage(t: TFunction, item: Item, amount: number): string {
  return item.quantity === 0
    ? t('item.removedAmountOut', { count: amount, name: item.name })
    : t('item.removedAmount', { count: amount, name: item.name, stock: formatQuantity(t, item.quantity, item.unit) });
}
