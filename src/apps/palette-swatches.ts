import { colorDistance } from '../geometry/operations';
import { colorName, SAME_SHADE, signalOf, type LevelPalette } from '../content/mesh-palette';
import { setFieldPalette } from './color-picker/field-palette';

/**
 * The level's palette under a colour field of Construire (docs/53 § 7.5 ter): one small button per
 * colour (the author's fixed palette, or the colours the room uses most). A click writes the colour
 * into the field and sends `change` (bubbling), the field's own way of applying a colour: no other
 * path into the room. The row is hidden when the level has no colour yet. With a fixed palette, a
 * colour off it (and not a signal) is marked « hors palette » (docs/53 § 7.5 quater).
 */
export interface PaletteSwatches {
  readonly element: HTMLElement;
  /** Shows the palette's level colours, the field's current colour pressed. */
  update(palette: LevelPalette): void;
}

export function paletteSwatches(input: HTMLInputElement, label: string): PaletteSwatches {
  // The row goes inside the field's label (the layouts place it there). Its buttons would then
  // join the field's name (« Couleur Palette du niveau… »): the name is fixed to the label's own
  // words first.
  const own = input.closest('label');
  if (own && !input.hasAttribute('aria-label') && !input.hasAttribute('aria-labelledby')) {
    const words = own.textContent?.replace(/\s+/g, ' ').trim();
    if (words) input.setAttribute('aria-label', words);
  }
  const row = document.createElement('span');
  row.className = 'level-palette-swatches';
  row.setAttribute('role', 'group');
  row.setAttribute('aria-label', label);
  row.dataset.levelPalette = '';
  row.hidden = true;
  let shown = '';
  let current: LevelPalette | undefined;
  const off = document.createElement('span');
  off.className = 'level-palette-off';
  off.textContent = 'hors palette';
  off.title = 'Cette couleur n’est pas dans la palette fixée du niveau : choisissez une pastille (ou « Vérification » des réglages du niveau, « Tout ramener à la palette »).';
  off.hidden = true;
  const press = () => {
    const value = input.value.toLowerCase();
    for (const button of row.querySelectorAll<HTMLButtonElement>('button')) button.setAttribute('aria-pressed', String(button.dataset.levelSwatch === value.slice(1)));
    off.hidden = !offPalette(current, value);
    row.toggleAttribute('data-level-off', !off.hidden);
  };
  input.addEventListener('input', press);
  input.addEventListener('change', press);
  // The same colours in the Lab's colour picker, when it is opened on this field.
  setFieldPalette(input, () => row.hidden || !current ? [] : current.level.map(item => ({ color: colorName(item.color), label: item.label })));
  return {
    element: row,
    update(palette) {
      current = palette;
      const names = palette.level.map(item => colorName(item.color));
      const key = `${palette.fixed}|${names.join()}`;
      if (key !== shown) {
        shown = key;
        row.replaceChildren(...palette.level.map((swatch, index) => {
          const name = names[index]!;
          const button = document.createElement('button');
          button.type = 'button';
          button.className = 'level-palette-swatch';
          button.style.setProperty('--swatch', name);
          button.dataset.levelSwatch = name.slice(1);
          button.title = swatch.label;
          button.setAttribute('aria-label', `${label} : ${name}`);
          button.addEventListener('click', () => {
            if (input.disabled || input.value.toLowerCase() === name) return;
            input.value = name;
            input.dispatchEvent(new Event('input', { bubbles: true }));
            input.dispatchEvent(new Event('change', { bubbles: true }));
          });
          return button;
        }), off);
        row.dataset.levelPalette = palette.fixed ? 'fixed' : 'computed';
        row.title = palette.fixed ? `${label} (fixée)` : `${label} (couleurs les plus utilisées)`;
      }
      row.hidden = !palette.level.length;
      press();
    },
  };
}

/** Whether a `#rrggbb` colour is off a fixed palette: not one of its shades, and not a signal. */
function offPalette(palette: LevelPalette | undefined, value: string): boolean {
  if (!palette?.fixed || !palette.level.length || !/^#[0-9a-f]{6}$/.test(value)) return false;
  const color = Number.parseInt(value.slice(1), 16);
  if (signalOf(color)) return false;
  return !palette.level.some(item => colorDistance(item.color, color) < SAME_SHADE);
}
