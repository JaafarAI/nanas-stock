/**
 * Barcode rules: cleaning up scanned or typed codes, and checking that a
 * barcode isn't already used by another item.
 */

/**
 * Turns a scanned or typed barcode into the one form we store and look up.
 * Returns null for "no barcode".
 *
 * - Removes spaces and other whitespace ("8 711200 123456" → "8711200123456").
 * - Turns a 12-digit UPC-A code into its 13-digit EAN-13 form by adding a
 *   leading 0. iOS already reports UPC-A barcodes this way, so a code typed
 *   from the label and the same code scanned by the camera end up identical.
 */
export function normalizeBarcode(raw: string | null | undefined): string | null {
  if (raw == null) {
    return null;
  }
  const cleaned = raw.replace(/\s+/g, '');
  if (cleaned === '') {
    return null;
  }
  if (/^\d{12}$/.test(cleaned)) {
    return `0${cleaned}`;
  }
  return cleaned;
}

/**
 * Cleans a list of barcodes: normalizes each one, drops empty ones and
 * duplicates (keeping the first), so ['111', ' 111', ''] becomes ['111'].
 */
export function normalizeBarcodeList(raw: readonly string[]): string[] {
  const result: string[] = [];
  for (const code of raw) {
    const barcode = normalizeBarcode(code);
    if (barcode !== null && !result.includes(barcode)) {
      result.push(barcode);
    }
  }
  return result;
}

/** The item that currently owns a barcode, as far as the check needs to know. */
export type BarcodeOwner = { id: number; name: string };

export type BarcodeCheck = { ok: true } | { ok: false; conflictItemName: string };

/**
 * One barcode belongs to exactly one item.
 *
 * @param owner the item that already has this barcode, or null if none does
 * @param editingItemId the item being edited (null when creating a new item);
 *   an item keeping its own barcode is of course fine
 */
export function checkBarcodeAvailable(
  owner: BarcodeOwner | null,
  editingItemId: number | null,
): BarcodeCheck {
  if (owner === null || owner.id === editingItemId) {
    return { ok: true };
  }
  return { ok: false, conflictItemName: owner.name };
}
