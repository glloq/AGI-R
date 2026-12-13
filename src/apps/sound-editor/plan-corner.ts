import { planCorner as commonCorner, type PlanCornerActions } from '../plan/plan-corner';

export { storeyChip } from '../plan/plan-corner';

/**
 * The storey and zoom of the sound plan (lot SO-U1): the common control of every plan of the Lab
 * (src/apps/plan/plan-corner.ts), with the class names the Sons tab already styles and looks for.
 */
export function planCorner(actions: Pick<PlanCornerActions, 'storey' | 'zoom' | 'fit'>) {
  const corner = commonCorner(actions, 'sound-map-corner');
  corner.storeys.classList.add('sound-storeys');
  corner.zoom.classList.add('sound-zoom');
  return corner;
}
