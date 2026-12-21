import type { Entity } from './room';

/**
 * What rides a lift (lot ASC-1, docs/130): the walls and roof of its cabin, attached to its
 * platform (`parent`). The world moves them with the platform, the view draws them as moving
 * objects, whatever they are (plan-made `structure` too); its doors as well (ASC-2). Child → lift.
 */
export function liftRiders(entities: readonly Pick<Entity, 'id' | 'parent' | 'mechanism'>[]): Map<string, string> {
  const lifts = new Set(entities.flatMap(entity => (entity.mechanism?.type === 'elevator' ? [entity.id] : [])));
  const riders = new Map<string, string>();
  if (!lifts.size) return riders;
  // The cabin's own doors (lot ASC-2) ride it too.
  for (const entity of entities) if (entity.parent !== undefined && lifts.has(entity.parent) && (!entity.mechanism || entity.mechanism.type === 'door')) riders.set(entity.id, entity.parent);
  return riders;
}
