/**
 * The scan "gate": makes sure one physical scan triggers exactly one action.
 *
 * The camera reports the barcode it sees many times per second, for as long
 * as it's in view. A simple "ignore for 2 seconds" timer isn't enough: if she
 * keeps holding the can in front of the camera, it would fire again after 2
 * seconds and remove a second one. So the rules are:
 *
 * 1. A barcode only triggers again after it has been OUT OF VIEW for
 *    `quietMs` (every sighting restarts that timer).
 * 2. After any action, all barcodes are ignored for `cooldownMs`, so she
 *    has time to see the result and move the product away.
 * 3. While paused (a sheet is open), nothing triggers. After resuming, a
 *    barcode that was handled before still has to leave the view first.
 *
 * Time is passed in as `now` (milliseconds) so tests can control the clock.
 */

export type ScanGateOptions = {
  /** How long a barcode must be out of view before it can trigger again. */
  quietMs?: number;
  /** How long to ignore all barcodes after an action. */
  cooldownMs?: number;
};

export type ScanGate = {
  /** Call for every barcode the camera reports. True means: act on it now. */
  shouldHandle(code: string, now: number): boolean;
  /** Stop all scanning (e.g. while a sheet is open). */
  pause(): void;
  /** Start scanning again (e.g. after the sheet closes). */
  resume(now: number): void;
  /** Forget everything (e.g. when switching between Add and Remove). */
  reset(): void;
};

export const DEFAULT_QUIET_MS = 1500;
export const DEFAULT_COOLDOWN_MS = 800;

export function createScanGate(options: ScanGateOptions = {}): ScanGate {
  const quietMs = options.quietMs ?? DEFAULT_QUIET_MS;
  const cooldownMs = options.cooldownMs ?? DEFAULT_COOLDOWN_MS;

  /** When each recently handled barcode was last seen by the camera. */
  const lastSeen = new Map<string, number>();
  let lastActionAt = Number.NEGATIVE_INFINITY;
  let paused = false;

  function forgetOldCodes(now: number) {
    for (const [code, seenAt] of lastSeen) {
      if (now - seenAt >= quietMs) {
        lastSeen.delete(code);
      }
    }
  }

  return {
    shouldHandle(code, now) {
      forgetOldCodes(now);

      // Rule 1: still (or again) in view since it was handled → just note it.
      if (lastSeen.has(code)) {
        lastSeen.set(code, now);
        return false;
      }
      if (paused) {
        return false;
      }
      // Rule 2: too soon after the previous action.
      if (now - lastActionAt < cooldownMs) {
        return false;
      }

      lastSeen.set(code, now);
      lastActionAt = now;
      return true;
    },

    pause() {
      paused = true;
    },

    resume(now) {
      paused = false;
      // Rule 3: the product that opened the sheet is probably still in view,
      // so it counts as "just seen" and must leave the view first.
      for (const code of lastSeen.keys()) {
        lastSeen.set(code, now);
      }
      lastActionAt = now;
    },

    reset() {
      lastSeen.clear();
      lastActionAt = Number.NEGATIVE_INFINITY;
      paused = false;
    },
  };
}
