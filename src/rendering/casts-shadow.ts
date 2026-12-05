import type { Entity } from '../content/room';

const standing = new WeakSet<Entity>();

/**
 * Records the objects R-01 drives through that stand on something (contact-shadows.ts,
 * `standingDecor`): they cast a shadow like their solid neighbours. Whether an object stands
 * depends on the room around it, so the view tells it once per room and after each edit; an
 * entity is an immutable part of its room document, hence the weak set.
 */
export function markStanding(entities: Iterable<Entity>) {
  for (const entity of entities) standing.add(entity);
}

/**
 * An author's explicit choice first; otherwise every solid casts, and so does an object that is
 * not solid but stands on the floor or on furniture (a cone, a terminal, a button on its base).
 * What hangs on a wall or from the ceiling and is not solid casts nothing.
 */
export const castsShadow = (entity: Entity) => entity.castShadow ?? (entity.solid || standing.has(entity));

/** Whether the room's shadows are drawn on it (Config Mesh, v34): yes unless the author said no. */
export const receivesShadow = (entity: Entity) => entity.mesh?.receiveShadow !== false;

/** Whether it is drawn in play: a backstage block or a hidden mesh is not (the editor shows both). */
export const drawnInPlay = (entity: Entity) => !entity.backstage && !entity.mesh?.hidden;
