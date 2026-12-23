import { driven, fittable, type Fitting, type PortKind } from './fitting-place';
import { standing } from './parts';
import type { Entity } from './room';

/**
 * What each machine of the kit usually runs on (lot USINE-3, docs/172): the points it has as soon as
 * it is laid, and those « Tout brancher » gives to one that has none. Pure.
 */
const USUAL: Readonly<Partial<Record<string, readonly PortKind[]>>> = {
  'wash-tunnel': ['power', 'extract', 'water', 'drain'], 'part-grinder': ['power', 'extract', 'oil'], 'cube-press': ['power', 'air', 'oil'], 'paint-booth': ['power', 'extract', 'air'],
  'heat-tunnel': ['power', 'extract', 'gas'], 'cool-tunnel': ['power', 'water', 'drain'], 'polish-tunnel': ['power', 'extract'], 'check-gantry': ['power', 'data'],
  'part-drill': ['power', 'air', 'water', 'drain'], 'laser-marker': ['power', 'extract', 'data'], 'part-labeller': ['power', 'air', 'data'], 'part-welder': ['power', 'extract', 'gas'],
  'part-scale': ['power', 'data'], 'cube-molder': ['power', 'water', 'drain', 'oil'], 'cube-saw': ['power', 'extract', 'water', 'drain'], 'dice-stamper': ['power', 'air', 'oil'], 'carton-packer': ['power', 'air', 'vacuum'], 'carton-strapper': ['power', 'air'], 'carton-opener': ['power', 'extract', 'vacuum'],
  'part-rounder': ['power', 'extract', 'oil'], 'part-assembler': ['power', 'air', 'data'], 'pallet-wrapper': ['power'], 'part-lift': ['power'], 'part-pusher': ['air'], 'part-gate': ['air'],
  'stacker-arm': ['power', 'data', 'vacuum'], 'fork-arm': ['power', 'data', 'oil'],
};
type Machine = Pick<Entity, 'model' | 'mechanism' | 'slope' | 'tilt'>;
/** The points this machine is given when it has none, on electricity at least, as the motor of a belt; a mouth in the ceiling needs none. */
export const usualPorts = (entity: Machine): readonly PortKind[] => (driven(entity) ? ['power'] : !fittable(entity) || entity.mechanism?.type === 'part-source' && !standing(entity) ? [] : USUAL[entity.model!] ?? ['power']);
/** The same, as the options of a machine just made, after those already chosen for it. */
export const usualFittings = (entity: Machine, chosen: readonly Fitting[] = []): { readonly fittings?: Fitting[] } => {
  const fittings = [...chosen, ...usualPorts(entity).filter(kind => !chosen.some(item => item.kind === kind)).map(kind => ({ kind }))];
  return fittings.length ? { fittings } : {};
};
