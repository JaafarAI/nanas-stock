/**
 * What the scanner screen calls after a barcode passes the scan gate.
 * Looks the barcode up, lets the pure scan rules (src/logic/scanFlow.ts)
 * decide, and performs the change.
 */
import { normalizeBarcode } from '@/logic/barcode';
import { decideScanAdd, decideScanRemove, type ScanAddDecision } from '@/logic/scanFlow';
import type { Item } from '@/types';

import { notifyDataChanged } from './changes';
import { nowIso } from './clock';
import { findItemByBarcode, getItem } from './itemsRepo';
import type { SqlDatabase } from './sql';

function requireBarcode(raw: string): string {
  const barcode = normalizeBarcode(raw);
  if (barcode === null) {
    throw new Error('Scanned an empty barcode');
  }
  return barcode;
}

/**
 * Scan to Add, step 1: is this barcode known? Changes nothing yet.
 * - known   → the screen shows the item sheet; on "Add" it calls itemsRepo.addStock
 * - unknown → the screen shows "What is this?"; on "Save" it calls itemsRepo.createItem
 */
export async function lookUpForScanAdd(db: SqlDatabase, rawBarcode: string): Promise<ScanAddDecision> {
  const barcode = requireBarcode(rawBarcode);
  return decideScanAdd(barcode, await findItemByBarcode(db, barcode));
}

export type ScanRemoveResult =
  /** Removed exactly 1. `item` shows the new stock. */
  | { kind: 'removed'; item: Item; nowRunningLow: boolean }
  | { kind: 'alreadyZero'; item: Item }
  | { kind: 'notFound'; barcode: string };

/** Scan to Remove: removes exactly 1 immediately, never below 0. */
export async function scanRemove(db: SqlDatabase, rawBarcode: string): Promise<ScanRemoveResult> {
  const barcode = requireBarcode(rawBarcode);
  const result = await db.transaction<ScanRemoveResult>(async (tx) => {
    const decision = decideScanRemove(barcode, await findItemByBarcode(tx, barcode));
    if (decision.kind !== 'remove') {
      return decision;
    }
    await tx.run('UPDATE items SET quantity = ?, updated_at = ? WHERE id = ?', [
      decision.newQuantity,
      nowIso(),
      decision.item.id,
    ]);
    return {
      kind: 'removed',
      item: (await getItem(tx, decision.item.id))!,
      nowRunningLow: decision.nowRunningLow,
    };
  });
  if (result.kind === 'removed') {
    notifyDataChanged();
  }
  return result;
}
