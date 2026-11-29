/**
 * The current time as an ISO 8601 UTC string, e.g. '2026-11-27T14:03:00.123Z'.
 * The repositories use this for created_at / updated_at. Tests replace
 * `clock.now` to get predictable timestamps.
 */
export const clock = {
  now: (): Date => new Date(),
};

export function nowIso(): string {
  return clock.now().toISOString();
}
