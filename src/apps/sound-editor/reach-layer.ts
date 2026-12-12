import type { PlanView } from '../plan/view';
import { zonePath, type AudibleZone } from './audible-zone';
import type { SoundKind } from './source-kind';

const SVG = 'http://www.w3.org/2000/svg';

export interface ReachItem {
  readonly id: string;
  readonly kind: SoundKind;
  readonly selected: boolean;
  readonly zone: AudibleZone;
  /** The source is on another storey: its sound comes through the floor or the ceiling. */
  readonly from?: 'above' | 'below';
}

/**
 * The audible zones over the plan (lot SO-U9): one SVG, its paths in metres on the ground. A pan or
 * a zoom moves the whole layer with one transform; a path is rebuilt only when its zone changes.
 */
export function reachLayer() {
  const svg = document.createElementNS(SVG, 'svg');
  svg.classList.add('sound-reach-layer');
  svg.setAttribute('aria-hidden', 'true');
  const ground = document.createElementNS(SVG, 'g');
  const zones = document.createElementNS(SVG, 'g');
  const draft = document.createElementNS(SVG, 'g');
  draft.classList.add('sound-reach', 'sound-reach-draft');
  ground.append(zones, draft);
  svg.append(ground);

  function paths(zone: AudibleZone) {
    return [['sound-reach-muffled', zone.muffled], ['sound-reach-direct', zone.direct]].flatMap(([name, points]) => {
      if (!points?.length) return [];
      const path = document.createElementNS(SVG, 'path');
      path.classList.add(name as string);
      path.setAttribute('d', zonePath(points as readonly number[]));
      return [path];
    });
  }

  return {
    element: svg,
    /** Metres to pixels: the ground point of the view at the centre of the plan. */
    place(view: PlanView, size: { width: number; height: number }) {
      ground.setAttribute('transform',
        `translate(${(size.width / 2 - view.x * view.scale).toFixed(2)} ${(size.height / 2 - view.z * view.scale).toFixed(2)}) scale(${view.scale})`);
    },
    set(items: readonly ReachItem[]) {
      zones.replaceChildren(...items.map(item => {
        const group = document.createElementNS(SVG, 'g');
        group.classList.add('sound-reach');
        group.dataset.kind = item.kind;
        group.dataset.soundSource = item.id;
        group.toggleAttribute('data-selected', item.selected);
        group.toggleAttribute('data-muffled', !!item.zone.muffled);
        if (item.from) group.dataset.from = item.from;
        group.append(...paths(item.zone));
        return group;
      }));
    },
    /** The zone of a reach being drawn or of a speaker being moved; none: removed. */
    draft(zone: AudibleZone | undefined, kind?: SoundKind) {
      draft.replaceChildren(...(zone ? paths(zone) : []));
      if (kind) draft.dataset.kind = kind;
    },
  };
}
