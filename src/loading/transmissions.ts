import catalogDocument from '../content/boot-transmissions.json';

/**
 * Fictional « internal transmissions » shown under the boot logo: humour and lore only, never a
 * diagnostic of the engine. Versioned game data with stable ids (docs/14-adaptive-loading.md § 8),
 * validated by transmission-schema.ts in the tests (no zod in the boot chunk).
 */
export const bootTransmissions = (): readonly string[] => catalogDocument.transmissions.map(item => item.text);

/**
 * Draws without replacement; a new shuffle after each full cycle, never the same text twice in a
 * row across two cycles. `random` returns [0, 1) like Math.random (injectable for tests).
 */
export function shuffleBag<T>(items: readonly T[], random: () => number = Math.random) {
  let remaining: T[] = [];
  let last: T | undefined;
  return function next(): T {
    if (!remaining.length) {
      remaining = items.slice();
      for (let i = remaining.length - 1; i > 0; i--) {
        const j = Math.floor(random() * (i + 1));
        [remaining[i], remaining[j]] = [remaining[j]!, remaining[i]!];
      }
      // pop() takes from the end: the first draw of the new cycle must differ from the last one.
      if (remaining.length > 1 && remaining[remaining.length - 1] === last) {
        [remaining[0], remaining[remaining.length - 1]] = [remaining[remaining.length - 1]!, remaining[0]!];
      }
    }
    last = remaining.pop()!;
    return last;
  };
}
