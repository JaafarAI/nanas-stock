/**
 * "Scan barcode" from the item form: the form opens the scanner in capture
 * mode and listens here; the scanner reports the barcode here and closes.
 */
type Listener = (barcode: string) => void;

const listeners = new Set<Listener>();

export function onBarcodeCaptured(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function reportCapturedBarcode(barcode: string): void {
  for (const listener of listeners) listener(barcode);
}
