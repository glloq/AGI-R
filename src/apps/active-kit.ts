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
  return () => pack;
}
