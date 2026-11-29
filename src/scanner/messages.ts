/** The short messages the scanner shows after each action. */
import type { TFunction } from 'i18next';

import { formatQuantity } from '@/i18n/format';
import type { Item } from '@/types';

/** "Added 2 × Milk. Stock: 4 packs." */
export function addedMessage(t: TFunction, item: Item, amount: number): string {
  return t('scanner.added', { count: amount, name: item.name, stock: formatQuantity(t, item.quantity, item.unit) });
}

/** "Removed 1 × Milk. Stock: 3 packs." (+ "Running low!") */
export function removedMessage(t: TFunction, item: Item, nowRunningLow: boolean): string {
  const stock = formatQuantity(t, item.quantity, item.unit);
  return nowRunningLow
    ? t('scanner.removedLow', { name: item.name, stock })
    : t('scanner.removed', { name: item.name, stock });
}
