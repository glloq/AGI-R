import { el } from '../dom';
import { icon, type IconName } from '../icons';

/** Short name of a storey on its chip: « RDC », « +1 », « +2 ». The full name is its tooltip. */
export const storeyChip = (storey: number) => storey ? `+${storey}` : 'RDC';

interface PlanCornerActions {
  storey(index: number): void;
  zoom(factor: number): void;
  fit(): void;
}

/**
 * Storey and zoom of the sound plan, compact, in its bottom right corner (lot SO-U1): one chip per
 * storey shows which one is drawn, then zoom out, zoom in and fit. Over the plan rather than above
 * it, so that the plan keeps the height.
 */
export function planCorner(actions: PlanCornerActions) {
  const storeys = el('div', { className: 'sound-storeys', role: 'group', ariaLabel: 'Étage affiché', hidden: true });
  const tool = (label: string, glyph: IconName, action: () => void) => {
    const control = el('button', { type: 'button', title: label, ariaLabel: label });
    control.innerHTML = icon(glyph);
    control.onclick = action;
    return control;
  };
  const element = el('div', { className: 'sound-map-corner' }, storeys,
    el('div', { className: 'sound-zoom', role: 'group', ariaLabel: 'Zoom du plan' },
      tool('Réduire le plan', 'zoomOut', () => actions.zoom(0.8)),
      tool('Agrandir le plan', 'zoomIn', () => actions.zoom(1.25)),
      tool('Cadrer le plan', 'fit', actions.fit)));
  let chips: HTMLButtonElement[] = [];
  return {
    element,
    /** The storeys of the level by their full names; a level of one storey shows no chip. */
    setStoreys(labels: readonly string[]) {
      chips = labels.map((label, index) => {
        const chip = el('button', { type: 'button', title: label, ariaLabel: label }, storeyChip(index));
        chip.onclick = () => actions.storey(index);
        return chip;
      });
      storeys.replaceChildren(...chips);
      storeys.hidden = chips.length < 2;
    },
    show(storey: number) {
      chips.forEach((chip, index) => chip.setAttribute('aria-pressed', String(index === storey)));
    },
    /** The other storeys where the chosen source is heard, through a floor (lot SO-U10): a dot of its colour on their chips. */
    heard(storeys: ReadonlySet<number>, kind?: string) {
      chips.forEach((chip, index) => {
        const name = chip.getAttribute('aria-label') ?? '';
        chip.toggleAttribute('data-heard', storeys.has(index));
        if (storeys.has(index) && kind) chip.dataset.kind = kind;
        else delete chip.dataset.kind;
        chip.title = storeys.has(index) ? `${name} · la source choisie s’y entend à travers le plancher` : name;
      });
    },
  };
}
