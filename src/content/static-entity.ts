import { mechanismTraits } from './mechanism-traits';
import type { Entity } from './room';

/**
 * Static props never move, change state nor disappear: the view merges them into shared batches
 * and the level manifest counts them with this same rule. Kept in its own module so that the
 * Player's view does not load the level compiler for it.
 */
export function staticEntity(entity: Pick<Entity, 'mechanism' | 'grippable' | 'angle'>) {
  return !entity.mechanism && !entity.grippable && !entity.angle;
}

/**
 * A mechanism whose visual never moves: in play its body is merged with the static props and only
 * its indicator is drawn on its own. Left out: what the robot can take or what rides a carriage, a
 * free angle (the batches turn by quarter turns), a painted box, and a spot fixture (aimed freely).
 * The view and the level manifest share this rule.
 */
export function stillMechanism(entity: Pick<Entity, 'mechanism' | 'grippable' | 'angle' | 'mount' | 'surface'>) {
  const mechanism = entity.mechanism;
  if (!mechanism || !mechanismTraits[mechanism.type].still) return false;
  if (entity.grippable || entity.angle || entity.mount !== undefined || entity.surface) return false;
  return !(mechanism.type === 'light' && mechanism.style === 'spot');
}
