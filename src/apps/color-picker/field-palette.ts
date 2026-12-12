/**
 * The colours offered for a colour field besides the wheel: the level's palette (docs/53 § 7.5 ter),
 * given by the row of swatches under the field (palette-swatches.ts). The Lab's colour picker shows
 * them as a row of its own; a suggestion, never a rule (greg, q. 520). Kept per field, weakly.
 */
const palettes = new WeakMap<HTMLInputElement, () => readonly { color: string; label: string }[]>();

export function setFieldPalette(input: HTMLInputElement, colors: () => readonly { color: string; label: string }[]) {
  palettes.set(input, colors);
}

export function fieldPalette(input: HTMLInputElement): readonly { color: string; label: string }[] {
  return palettes.get(input)?.() ?? [];
}

/** « Fermer au clic en dehors » of the Lab's settings (greg, q. 522): on unless the author turned it off. */
export const CLOSE_OUTSIDE_KEY = 'agi-r.color-picker.close-outside';

export function closeOutside(value?: boolean): boolean {
  try {
    if (value !== undefined) localStorage.setItem(CLOSE_OUTSIDE_KEY, value ? '1' : '0');
    return localStorage.getItem(CLOSE_OUTSIDE_KEY) !== '0';
  } catch {
    return value ?? true;
  }
}
