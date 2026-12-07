import { levelPalette, type LevelPalette } from '../content/mesh-palette';
import type { Room } from '../content/room';
import { paletteSwatches, type PaletteSwatches } from './palette-swatches';

/** Marks a colour field as a surface colour: it gets the level's palette under it. */
export const SURFACE_COLOR = 'surfaceColor';

/**
 * The level's palette under every surface colour field of an atelier (« Animer », « Réagir »,
 * docs/49 § 7.5 quater): the same row of swatches as in Construire (`paletteSwatches`), added to
 * each `input[type=color][data-surface-color]` the atelier draws, whenever it draws it. The fields
 * are not changed: a swatch writes the field and sends its `change`, as the colour picker does.
 * Light colours are not marked: they are lights, not surfaces. Work is done only when the atelier
 * changes its DOM, never per frame; the palette is computed again only when the room changes.
 */
export function levelPaletteFields(root: HTMLElement, room: () => Room | undefined): { refresh(): void; dispose(): void } {
  const rows = new Map<HTMLInputElement, PaletteSwatches>();
  let cached: { room: Room; palette: LevelPalette } | undefined;
  const palette = (): LevelPalette | undefined => {
    const current = room();
    if (!current) return undefined;
    if (cached?.room !== current) cached = { room: current, palette: levelPalette(current) };
    return cached.palette;
  };
  let queued = false;
  let scans = 0;
  const scan = () => {
    queued = false;
    const started = performance.now();
    // Fields drawn away: their rows go with them.
    for (const [input, swatches] of rows) {
      if (!input.isConnected || !root.contains(input)) {
        swatches.element.remove();
        rows.delete(input);
      }
    }
    const shown = palette();
    for (const input of root.querySelectorAll<HTMLInputElement>('input[type="color"][data-surface-color]')) {
      let swatches = rows.get(input);
      if (!swatches) {
        swatches = paletteSwatches(input, 'Palette du niveau');
        swatches.element.dataset.paletteFor = input.dataset.key ?? '';
        input.after(swatches.element);
        rows.set(input, swatches);
      }
      if (shown) swatches.update(shown);
      else swatches.element.hidden = true;
    }
    // Read by the tests: how often it looked, and how long the last look took (ms).
    root.dataset.paletteScans = String(++scans);
    root.dataset.paletteScanMs = (performance.now() - started).toFixed(2);
  };
  const queue = () => {
    if (queued) return;
    queued = true;
    queueMicrotask(scan);
  };
  // Only elements drawn or taken away count: a text changed (a time read-out, a count) or the
  // rows' own swatches are no reason to look again.
  const relevant = (record: MutationRecord) => !(record.target instanceof Element && record.target.closest('.level-palette-swatches'))
    && [...record.addedNodes, ...record.removedNodes].some(node => node instanceof Element && !node.classList.contains('level-palette-swatches'));
  const observer = new MutationObserver(records => {
    if (records.some(relevant)) queue();
  });
  observer.observe(root, { childList: true, subtree: true });
  queue();
  return {
    refresh: queue,
    dispose() {
      observer.disconnect();
      for (const swatches of rows.values()) swatches.element.remove();
      rows.clear();
    },
  };
}
