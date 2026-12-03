import type { Entity } from './room';

/**
 * Static props never move, change state nor disappear: the view merges them into shared batches
 * and the level manifest counts them with this same rule. Kept in its own module so that the
 * Player's view does not load the level compiler for it.
 */
export function staticEntity(entity: Pick<Entity, 'mechanism' | 'grippable' | 'angle'>) {
  return !entity.mechanism && !entity.grippable && !entity.angle;
}
