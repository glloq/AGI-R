import { el } from '../dom';
import { icon, type IconName } from '../icons';
import './plan-corner.css';

/** Short name of a storey on its chip: « RDC », « +1 », « +2 ». The full name is its tooltip. */
export const storeyChip = (storey: number) => storey ? `+${storey}` : 'RDC';

export interface PlanCornerActions {
  storey(index: number): void;
  zoom(factor: number): void;
  fit(): void;
  /** Adds a storey on top (the floor plan dialog): a « + » chip after the last one. */
  addStorey?(): void;
  /** Takes the top storey away (the floor plan dialog): a « × » chip, shown on the top storey. */
  removeStorey?(): void;
}

export interface StoreyOptions {
  /** A tooltip per storey, in place of its name. */
  readonly titles?: readonly (string | undefined)[];
  /** Storeys drawn greyed (nothing on them yet). */
  readonly empty?: ReadonlySet<number>;
  /** Whether a storey can be added on top (with `addStorey`). */
  readonly canAdd?: boolean;
}

/**
 * Storey and zoom of a plan of the level, compact, in its bottom right corner: one chip per storey
 * shows which one is drawn, then zoom out, zoom in and fit. The same control on every plan of the
 * Lab (greg 2026-12-13: the one of the Sons tab, kept everywhere): the Sons plan (lot SO-U1), the
 * plan panels of the ateliers (docs/91) and the floor plan dialog, with its « + » and « × ».
 */
export function planCorner(actions: PlanCornerActions, className = '') {
  const storeys = el('div', { className: 'plan-storeys', role: 'group', ariaLabel: 'Étage affiché', hidden: true });
  const tool = (label: string, glyph: IconName, action: () => void, key: string) => {
    const control = el('button', { type: 'button', title: label, ariaLabel: label, className: 'has-icon' });
    control.innerHTML = icon(glyph);
    control.onclick = action;
    control.dataset.planCorner = key;
    return control;
  };
  const zoom = el('div', { className: 'plan-zoom', role: 'group', ariaLabel: 'Zoom du plan' },
    tool('Réduire le plan', 'zoomOut', () => actions.zoom(0.8), 'out'),
    tool('Agrandir le plan', 'zoomIn', () => actions.zoom(1.25), 'in'),
    tool('Cadrer le plan', 'fit', actions.fit, 'fit'));
  const element = el('div', { className: `plan-corner ${className}`.trim() }, storeys, zoom);
  let chips: HTMLButtonElement[] = [];
  let shown = 0;
  let remove: HTMLButtonElement | undefined;
  const syncRemove = () => { if (remove) remove.hidden = chips.length < 2 || shown !== chips.length - 1; };
  return {
    element,
    storeys,
    zoom,
    /** The storeys of the level by their full names; a level of one storey shows no chip, unless one can be added. */
    setStoreys(labels: readonly string[], options: StoreyOptions = {}) {
      chips = labels.map((label, index) => {
        const chip = el('button', { type: 'button', title: options.titles?.[index] ?? label, ariaLabel: label }, storeyChip(index));
        chip.dataset.planStorey = String(index);
        chip.classList.toggle('plan-storey-empty', Boolean(options.empty?.has(index)));
        chip.onclick = () => actions.storey(index);
        return chip;
      });
      const extra: HTMLButtonElement[] = [];
      const canAdd = Boolean(actions.addStorey && options.canAdd);
      if (canAdd) {
        const add = el('button', { type: 'button', ariaLabel: 'Ajouter un étage', title: `Ajouter l’étage +${labels.length}, vide, à dessiner sur le filigrane de l’étage du dessous` }, `+${labels.length}`);
        add.dataset.planStoreyAdd = '';
        add.onclick = () => actions.addStorey?.();
        extra.push(add);
      }
      remove = undefined;
      if (actions.removeStorey) {
        remove = el('button', { type: 'button', ariaLabel: 'Retirer l’étage', title: 'Retire l’étage du haut et tout ce qu’il contient' }, '×');
        remove.dataset.planStoreyRemove = '';
        remove.onclick = () => actions.removeStorey?.();
        extra.push(remove);
      }
      storeys.replaceChildren(...chips, ...extra);
      storeys.hidden = chips.length < 2 && !canAdd;
      this.show(shown);
    },
    show(storey: number) {
      shown = storey;
      chips.forEach((chip, index) => chip.setAttribute('aria-pressed', String(index === storey)));
      syncRemove();
    },
    /** The other storeys where something chosen is heard or seen (lot SO-U10): a dot of its colour on their chips. */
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
