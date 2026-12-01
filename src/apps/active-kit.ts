import { readActiveKitPack } from '../loading/kit-store';
import type { KitPack } from '../rendering/kit/pack';

/**
 * Loads the kit pack activated from Studio, once the first frame is on screen. An invalid or
 * missing pack simply keeps the procedural kit: it never blocks play.
 */
export function followActiveKit(stage: HTMLElement, signal: AbortSignal, apply: (pack: KitPack) => void) {
  let pack: KitPack | undefined;
  const start = async () => {
    const stored = await readActiveKitPack();
    if (!stored || signal.aborted) return;
    try {
      const { parseKitPack } = await import('../rendering/kit/pack');
      const parsed = await parseKitPack(await stored.bytes.arrayBuffer());
      if (signal.aborted) {
        parsed.dispose();
        return;
      }
      pack = parsed;
      apply(parsed);
    } catch {
      // Keep the procedural kit; Studio reports pack errors when the pack is imported.
    }
  };
  stage.addEventListener('diagnostic', () => void start(), { once: true, signal });
  signal.addEventListener('abort', () => pack?.dispose(), { once: true });
  /**
   * Reads the active pack again (after Studio activated or cleared one). Returns the previous
   * pack: the caller disposes it once no session draws with it any more.
   */
  const reload = async () => {
    const previous = pack;
    const stored = await readActiveKitPack();
    let next: KitPack | undefined;
    if (stored) {
      const { parseKitPack } = await import('../rendering/kit/pack');
      next = await parseKitPack(await stored.bytes.arrayBuffer());
    }
    if (signal.aborted) {
      next?.dispose();
      return undefined;
    }
    pack = next;
    return previous;
  };
  return Object.assign(() => pack, { reload });
}
