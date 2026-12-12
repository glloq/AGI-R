import type { ColorPicker } from './color-picker';

/**
 * Puts the Lab's colour picker (color-picker.ts) in place of the browser's on every colour field
 * of the page: one picker, opened by a click on a field (or Space / Enter on it). Only this hook is
 * loaded with the page; the picker itself is loaded at the first click. A field marked
 * `data-native-color` keeps the browser's picker. Returns how to take it away.
 */
export function useLabColorPicker(doc: Document = document): () => void {
  let picker: Promise<ColorPicker> | undefined;
  let gone = false;
  const onClick = (event: MouseEvent) => {
    const field = event.target;
    if (!(field instanceof HTMLInputElement) || field.type !== 'color' || field.disabled || field.hasAttribute('data-native-color')) return;
    event.preventDefault();
    picker ??= import('./color-picker').then(module => module.createColorPicker(doc));
    void picker.then(shown => {
      if (!gone && field.isConnected) shown.open(field);
    });
  };
  doc.addEventListener('click', onClick, true);
  return () => {
    gone = true;
    doc.removeEventListener('click', onClick, true);
    void picker?.then(shown => shown.dispose());
    picker = undefined;
  };
}
