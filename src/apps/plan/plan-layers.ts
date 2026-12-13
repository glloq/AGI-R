import { el } from '../dom';
import { icon, type IconName } from '../icons';
import './plan-corner.css';

export interface PlanLayer {
  readonly id: string;
  readonly label: string;
  readonly glyph?: IconName;
  readonly title?: string;
}

/**
 * What a plan shows, as buttons (greg 2026-12-13: the same buttons to show or hide things on every
 * plan): one per layer, pressed when it is shown; a click shows or hides it, a double click keeps
 * it alone. The Sons tab's types of points work the same way.
 */
export function planLayers(layers: readonly PlanLayer[], options: { shown?: Iterable<string>; onChange(shown: ReadonlySet<string>): void; label?: string }) {
  const shown = new Set(options.shown ?? layers.map(layer => layer.id));
  const counts = new Map<string, HTMLElement>();
  const buttons = new Map<string, HTMLButtonElement>();
  const element = el('div', { className: 'plan-layers', role: 'group', ariaLabel: options.label ?? 'Montrer sur le plan' });
  const sync = () => { for (const [id, button] of buttons) button.setAttribute('aria-pressed', String(shown.has(id))); };
  const changed = () => { sync(); options.onChange(shown); };
  for (const layer of layers) {
    const count = el('small', {});
    const button = el('button', { type: 'button', title: `${layer.title ?? layer.label}. Double-clic : seulement ceci.` }, el('span', {}, layer.label), count);
    if (layer.glyph) {
      button.insertAdjacentHTML('afterbegin', icon(layer.glyph));
      button.classList.add('has-icon');
    }
    button.dataset.layer = layer.id;
    button.onclick = () => {
      if (shown.has(layer.id)) shown.delete(layer.id);
      else shown.add(layer.id);
      changed();
    };
    button.ondblclick = () => {
      shown.clear();
      shown.add(layer.id);
      changed();
    };
    counts.set(layer.id, count);
    buttons.set(layer.id, button);
    element.append(button);
  }
  sync();
  return {
    element,
    shown: shown as ReadonlySet<string>,
    has: (id: string) => shown.has(id),
    /** Shows or hides a layer from elsewhere (no change call). */
    set(id: string, on: boolean) {
      if (on) shown.add(id);
      else shown.delete(id);
      sync();
    },
    /** A count after the name of a layer (empty: none shown). */
    count(id: string, value: number | string | undefined) {
      const target = counts.get(id);
      if (target) target.textContent = value === undefined ? '' : String(value);
    },
    button: (id: string) => buttons.get(id),
  };
}
