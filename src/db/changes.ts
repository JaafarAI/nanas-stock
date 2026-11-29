/**
 * A tiny "something changed" signal. Every function that writes to the
 * database calls notifyDataChanged(); screens subscribe and reload their
 * data. That way the Home screen, the Stock list and the badge on the
 * Running low tab all update after a scan, without any extra library.
 */

type Listener = () => void;

const listeners = new Set<Listener>();

export function subscribeToDataChanges(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function notifyDataChanged(): void {
  for (const listener of listeners) {
    listener();
  }
}
