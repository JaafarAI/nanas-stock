/**
 * Checks what the user typed before anything is saved. Returns a list of
 * problems per field; an empty object means everything is fine.
 * The screens turn these codes into translated messages.
 */
import type { ItemInput } from '@/types';

import { isWholeNumber } from './stock';

export type ItemInputErrors = Partial<
  Record<'name' | 'quantity' | 'minimumLevel' | 'unit', 'required' | 'notWholeNumber'>
>;

export function validateItemInput(input: ItemInput): ItemInputErrors {
  const errors: ItemInputErrors = {};
  if (input.name.trim() === '') {
    errors.name = 'required';
  }
  if (input.unit.trim() === '') {
    errors.unit = 'required';
  }
  if (!isWholeNumber(input.quantity)) {
    errors.quantity = 'notWholeNumber';
  }
  if (!isWholeNumber(input.minimumLevel)) {
    errors.minimumLevel = 'notWholeNumber';
  }
  return errors;
}

export function hasErrors(errors: object): boolean {
  return Object.keys(errors).length > 0;
}

/** Category names: trimmed, not empty. Uniqueness is checked by the database. */
export function cleanCategoryName(name: string): string | null {
  const trimmed = name.trim();
  return trimmed === '' ? null : trimmed;
}
