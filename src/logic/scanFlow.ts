/**
 * What should happen after a barcode is scanned, as pure decisions.
 * The database code (src/db/scanActions.ts) looks the barcode up, asks
 * these functions what to do, and then does it.
 */
import type { Item } from '@/types';

import { isRunningLow, removeOne } from './stock';

export type ScanAddDecision =
  /** Known barcode: show the item sheet with a quantity stepper (default 1). */
  | { kind: 'known'; item: Item }
  /** Unknown barcode: show the "What is this?" sheet with the barcode filled in. */
  | { kind: 'unknown'; barcode: string };

export function decideScanAdd(barcode: string, item: Item | null): ScanAddDecision {
  return item ? { kind: 'known', item } : { kind: 'unknown', barcode };
}

export type ScanRemoveDecision =
  /** Remove exactly 1, right away. `nowRunningLow` adds "running low" to the message. */
  | { kind: 'remove'; item: Item; newQuantity: number; nowRunningLow: boolean }
  /** Known, but already at 0: change nothing. */
  | { kind: 'alreadyZero'; item: Item }
  /** Unknown barcode: show "Not found" with an option to add it. */
  | { kind: 'notFound'; barcode: string };

export function decideScanRemove(barcode: string, item: Item | null): ScanRemoveDecision {
  if (!item) {
    return { kind: 'notFound', barcode };
  }
  const result = removeOne(item.quantity);
  if (result.kind === 'alreadyZero') {
    return { kind: 'alreadyZero', item };
  }
  return {
    kind: 'remove',
    item,
    newQuantity: result.newQuantity,
    nowRunningLow: isRunningLow(result.newQuantity, item.minimumLevel),
  };
}
