import type { Vec3 } from './points-3d';
import type { Entity } from './room';

type Boxed = Pick<Entity, 'position' | 'size' | 'colliders'>;

/** The boxes an object is made of (`colliders`, fractions of its box), in metres; its whole box without any. */
export function entityBoxes({ position, size, colliders }: Boxed): readonly { readonly position: Vec3; readonly size: Vec3 }[] {
  if (!colliders) return [{ position, size }];
  const axes = (value: (axis: 0 | 1 | 2) => number): Vec3 => [value(0), value(1), value(2)];
  return colliders.map(({ min, max }) => ({
    position: axes(k => position[k] + ((min[k] + max[k]) / 2 - 0.5) * size[k]),
    size: axes(k => (max[k] - min[k]) * size[k]),
  }));
}

/**
 * Where a volume stands: its middle, or the middle of its first box when its middle is in none of
 * them (a zone over an L-shaped room, whose middle may be in the next room).
 */
export function standsAt(entity: Boxed): Vec3 {
  if (!entity.colliders) return entity.position;
  const boxes = entityBoxes(entity);
  const held = boxes.some(box => ([0, 1, 2] as const).every(k => Math.abs(entity.position[k] - box.position[k]) <= box.size[k] / 2 + 1e-9));
  return held ? entity.position : boxes[0]!.position;
}
