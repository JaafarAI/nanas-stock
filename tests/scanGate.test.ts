import { createScanGate } from '@/logic/scanGate';

const QUIET = 1500;
const COOLDOWN = 800;

/** Simulates the camera reporting `code` every 100 ms from `from` to `to`. Returns how many were handled. */
function holdInView(gate: ReturnType<typeof createScanGate>, code: string, from: number, to: number): number {
  let handled = 0;
  for (let t = from; t <= to; t += 100) {
    if (gate.shouldHandle(code, t)) {
      handled++;
    }
  }
  return handled;
}

describe('scan gate (debounce)', () => {
  it('handles a barcode the first time it is seen', () => {
    const gate = createScanGate({ quietMs: QUIET, cooldownMs: COOLDOWN });
    expect(gate.shouldHandle('A', 0)).toBe(true);
  });

  it('triggers exactly once while a product is held in front of the camera for 10 seconds', () => {
    const gate = createScanGate({ quietMs: QUIET, cooldownMs: COOLDOWN });
    expect(holdInView(gate, 'A', 0, 10_000)).toBe(1);
  });

  it('triggers again only after the barcode was out of view long enough', () => {
    const gate = createScanGate({ quietMs: QUIET, cooldownMs: COOLDOWN });
    holdInView(gate, 'A', 0, 2000); // handled once, last seen at 2000

    expect(gate.shouldHandle('A', 2000 + QUIET - 100)).toBe(false); // away too briefly
    // That sighting restarted the timer, so it has to be away for the full time again.
    expect(gate.shouldHandle('A', 2000 + QUIET - 100 + QUIET)).toBe(true);
  });

  it('ignores every barcode for a moment right after an action', () => {
    const gate = createScanGate({ quietMs: QUIET, cooldownMs: COOLDOWN });
    expect(gate.shouldHandle('A', 0)).toBe(true);
    expect(gate.shouldHandle('B', COOLDOWN - 1)).toBe(false);
    expect(gate.shouldHandle('B', COOLDOWN)).toBe(true);
  });

  it('handles two different products scanned one after another', () => {
    const gate = createScanGate({ quietMs: QUIET, cooldownMs: COOLDOWN });
    expect(holdInView(gate, 'A', 0, 1000)).toBe(1);
    expect(holdInView(gate, 'B', 1100, 2000)).toBe(1);
  });

  it('does not loop when two barcodes are in view at the same time', () => {
    const gate = createScanGate({ quietMs: QUIET, cooldownMs: COOLDOWN });
    let handled = 0;
    for (let t = 0; t <= 10_000; t += 100) {
      if (gate.shouldHandle(t % 200 === 0 ? 'A' : 'B', t)) {
        handled++;
      }
    }
    expect(handled).toBe(2); // A once, B once
  });

  it('handles nothing while paused (a sheet is open)', () => {
    const gate = createScanGate({ quietMs: QUIET, cooldownMs: COOLDOWN });
    gate.pause();
    expect(holdInView(gate, 'A', 0, 5000)).toBe(0);
  });

  it('after resuming, the product that opened the sheet must leave the view first', () => {
    const gate = createScanGate({ quietMs: QUIET, cooldownMs: COOLDOWN });
    expect(gate.shouldHandle('A', 0)).toBe(true);
    gate.pause();
    gate.resume(20_000); // sheet was open for 20 seconds

    expect(holdInView(gate, 'A', 20_000, 25_000)).toBe(0); // still in view: ignored
    expect(gate.shouldHandle('A', 25_000 + QUIET)).toBe(true); // came back after leaving
  });

  it('after resuming, a new product works once the cooldown has passed', () => {
    const gate = createScanGate({ quietMs: QUIET, cooldownMs: COOLDOWN });
    gate.shouldHandle('A', 0);
    gate.pause();
    gate.resume(5000);
    expect(gate.shouldHandle('B', 5000 + COOLDOWN)).toBe(true);
  });

  it('reset forgets earlier barcodes', () => {
    const gate = createScanGate({ quietMs: QUIET, cooldownMs: COOLDOWN });
    gate.shouldHandle('A', 0);
    gate.reset();
    expect(gate.shouldHandle('A', 100)).toBe(true);
  });
});
