import { colorName, type LevelPalette } from '../content/mesh-palette';

/**
 * The level's palette under a colour field of Construire (docs/49 § 7.5 ter): one small button per
 * colour (the author's fixed palette, or the colours the room uses most). A click writes the colour
 * into the field and sends `change` (bubbling), the field's own way of applying a colour: no other
 * path into the room. The row is hidden when the level has no colour yet.
 */
export interface PaletteSwatches {
  readonly element: HTMLElement;
  /** Shows the palette's level colours, the field's current colour pressed. */
  update(palette: LevelPalette): void;
}

export function paletteSwatches(input: HTMLInputElement, label: string): PaletteSwatches {
  const row = document.createElement('span');
  row.className = 'level-palette-swatches';
  row.setAttribute('role', 'group');
  row.setAttribute('aria-label', label);
  row.dataset.levelPalette = '';
  row.hidden = true;
  let shown = '';
  const press = () => {
    const value = input.value.toLowerCase();
    for (const button of row.querySelectorAll<HTMLButtonElement>('button')) button.setAttribute('aria-pressed', String(button.dataset.levelSwatch === value.slice(1)));
  };
  input.addEventListener('input', press);
  input.addEventListener('change', press);
  return {
    element: row,
    update(palette) {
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
        }));
        row.dataset.levelPalette = palette.fixed ? 'fixed' : 'computed';
        row.title = palette.fixed ? `${label} (fixée)` : `${label} (couleurs les plus utilisées)`;
      }
      row.hidden = !palette.level.length;
      press();
    },
  };
}
