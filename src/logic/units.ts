/**
 * Units. Built-in units are stored as a key ('packs') and translated with
 * the right plural on screen ("1 pack", "4 packs" / "1 pak", "4 pakken").
 * She can also type her own unit (e.g. "trays"); that is stored and shown
 * exactly as typed.
 *
 * Quantities are whole numbers, so units are package types. There is no
 * kg or L: "1.5 kg" can't be stored.
 */
export const BUILT_IN_UNITS = ['pieces', 'packs', 'bottles', 'cans', 'bags', 'boxes', 'jars'] as const;

export type BuiltInUnit = (typeof BUILT_IN_UNITS)[number];

export const DEFAULT_UNIT: BuiltInUnit = 'pieces';

export function isBuiltInUnit(unit: string): unit is BuiltInUnit {
  return (BUILT_IN_UNITS as readonly string[]).includes(unit);
}
