import type { Entity } from './room';

/**
 * What rides a lift (lot ASC-1, docs/130): the walls and roof of its cabin, attached to its
 * platform (`parent`). The world moves them with the platform, the view draws them as moving
 * objects, whatever they are (plan-made `structure` too). Child → lift.
 */
export function liftRiders(entities: readonly Pick<Entity, 'id' | 'parent' | 'mechanism'>[]): Map<string, string> {
  const lifts = new Set(entities.flatMap(entity => (entity.mechanism?.type === 'elevator' ? [entity.id] : [])));
  const riders = new Map<string, string>();
  if (!lifts.size) return riders;
  for (const entity of entities) if (entity.parent !== undefined && lifts.has(entity.parent) && !entity.mechanism) riders.set(entity.id, entity.parent);
  return riders;
}
