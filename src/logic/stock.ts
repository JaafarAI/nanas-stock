/**
 * The stock rules, as pure functions: they only take numbers and return
 * results. No database, no screens. That makes them easy to test and
 * guarantees every part of the app applies the same rules.
 *
 * Expected outcomes like "already at 0" are returned as a result object
 * (a "discriminated union": check `result.kind`), not thrown as errors.
 */

/** True for 0, 1, 2, … and false for -1, 1.5, NaN, Infinity. */
export function isWholeNumber(value: number): boolean {
  return Number.isInteger(value) && value >= 0;
}

/** True for 1, 2, 3, … (an amount you can add or remove). */
export function isPositiveWholeNumber(value: number): boolean {
  return Number.isInteger(value) && value >= 1;
}

/**
 * An item is running low when its quantity is at or below its minimum level.
 * With minimum 0 that means: only when it's at 0.
 */
export function isRunningLow(quantity: number, minimumLevel: number): boolean {
  return quantity <= minimumLevel;
}

/**
 * How an item is doing, for its color and label:
 *   'out' → 0 left: red, "Out" / "Op"
 *   'low' → at or below its minimum (but not 0): orange, "Low" / "Bijna op"
 *   'ok'  → plenty
 */
export type StockStatus = 'ok' | 'low' | 'out';

export function stockStatus(quantity: number, minimumLevel: number): StockStatus {
  if (quantity <= 0) return 'out';
  if (isRunningLow(quantity, minimumLevel)) return 'low';
  return 'ok';
}

/** New quantity after adding `amount` (a whole number ≥ 1). */
export function addStock(quantity: number, amount: number): number {
  if (!isPositiveWholeNumber(amount)) {
    throw new Error(`Amount to add must be a whole number of at least 1, got ${amount}`);
  }
  return quantity + amount;
}

export type RemoveOneResult =
  | { kind: 'removed'; newQuantity: number }
  | { kind: 'alreadyZero' };

/** Remove exactly one, as Scan to Remove and the − button do. Never goes below 0. */
export function removeOne(quantity: number): RemoveOneResult {
  if (quantity <= 0) {
    return { kind: 'alreadyZero' };
  }
  return { kind: 'removed', newQuantity: quantity - 1 };
}

export type RemoveAmountResult =
  | { kind: 'removed'; newQuantity: number }
  | { kind: 'alreadyZero' }
  /** She asked to remove more than there is. Nothing changed; the UI offers "set to 0". */
  | { kind: 'moreThanInStock'; inStock: number };

/** "How many did you remove?" Never goes below 0. */
export function removeAmount(quantity: number, amount: number): RemoveAmountResult {
  if (!isPositiveWholeNumber(amount)) {
    throw new Error(`Amount to remove must be a whole number of at least 1, got ${amount}`);
  }
  if (quantity <= 0) {
    return { kind: 'alreadyZero' };
  }
  if (amount > quantity) {
    return { kind: 'moreThanInStock', inStock: quantity };
  }
  return { kind: 'removed', newQuantity: quantity - amount };
}
