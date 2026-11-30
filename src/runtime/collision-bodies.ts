import type { Entity } from '../content/room';

/**
 * Boxes the physics uses. A static prop with `colliders` becomes one body per collider (same id,
 * so obstruction ignore lists still work); everything else is its own box. Computed once per
 * room: colliders only exist on props that never move.
 */
export function collisionBodies(entities: readonly Entity[]): Entity[] {
  return entities.flatMap(entity => {
    if (!entity.colliders) return [entity];
    const { colliders, ...rest } = entity;
    return colliders.map(({ min, max }) => ({
      ...rest,
      position: entity.position.map((centre, axis) => centre + ((min[axis]! + max[axis]!) / 2 - 0.5) * entity.size[axis]!) as Entity['position'],
      size: entity.size.map((value, axis) => (max[axis]! - min[axis]!) * value) as Entity['size'],
    }));
  });
}
