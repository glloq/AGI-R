import type { Entity } from './room';

/**
 * « Coller à la surface » (lot CONSTRUIRE-1, greg's note 9): the selection set down on what is
 * under it (an object's top, else the floor), then pushed flush against the nearest wall within
 * reach. Boxes are read as their outline seen from above (a turned object by its bounding square).
 * Pure, tested in Node.
 */

export type Box = { min: [number, number, number]; max: [number, number, number] };
const REACH = 0.6;
const round = (value: number) => Math.round(value * 1000) / 1000;

export function boxOf(item: Pick<Entity, 'position' | 'size'> & { angle?: number | undefined }): Box {
  const angle = ((item.angle ?? 0) % 180 + 180) % 180;
  let [sx, sz] = [item.size[0], item.size[2]];
  const sy = item.size[1];
  if (Math.abs(angle - 90) < 1e-6) [sx, sz] = [sz, sx];
  else if (angle > 1e-6) sx = sz = Math.hypot(sx, sz);
  const [x, y, z] = item.position;
  return { min: [x - sx / 2, y - sy / 2, z - sz / 2], max: [x + sx / 2, y + sy / 2, z + sz / 2] };
}
/** A wall: marked so, or a tall thin solid (old rooms carry no `structure`). */
export const isWall = (other: Entity) =>
  other.structure === 'wall' || (other.size[1] >= 1.5 && Math.min(other.size[0], other.size[2]) <= 0.3 && Math.max(other.size[0], other.size[2]) >= 1);
const overlaps = (a: Box, b: Box, axis: 0 | 2) => a.min[axis] < b.max[axis] - 1e-6 && a.max[axis] > b.min[axis] + 1e-6;

/** The new position of `item` among `others` (undefined: nothing to stick to). */
export function stuckPosition(item: Entity, others: readonly Entity[]): [number, number, number] | undefined {
  const box = boxOf(item);
  const solid = others.filter(other => other.id !== item.id && other.solid !== false && other.parent !== item.id);
  // Down: the highest top under the object's footprint, not above its bottom.
  let floor = -Infinity;
  for (const other of solid) {
    const below = boxOf(other);
    if (!overlaps(box, below, 0) || !overlaps(box, below, 2)) continue;
    if (below.max[1] <= box.min[1] + 1e-3 && below.max[1] > floor) floor = below.max[1];
  }
  const position: [number, number, number] = [item.position[0], item.position[1], item.position[2]];
  if (Number.isFinite(floor)) position[1] = round(position[1] - (box.min[1] - floor));
  // Then against the nearest wall within reach, along X or Z.
  const rested = boxOf({ ...item, position });
  let best: { axis: 0 | 2; shift: number } | undefined;
  for (const wall of solid.filter(isWall)) {
    const w = boxOf(wall);
    if (w.max[1] <= rested.min[1] || w.min[1] >= rested.max[1]) continue;
    for (const axis of [0, 2] as const) {
      const across = axis === 0 ? 2 : 0;
      if (!overlaps(rested, w, across)) continue;
      const gaps = [w.min[axis] - rested.max[axis], rested.min[axis] - w.max[axis]];
      const shift = gaps[0]! >= -1e-6 && gaps[0]! <= REACH ? gaps[0]! : gaps[1]! >= -1e-6 && gaps[1]! <= REACH ? -gaps[1]! : undefined;
      if (shift !== undefined && (!best || Math.abs(shift) < Math.abs(best.shift))) best = { axis, shift };
    }
  }
  if (best) position[best.axis] = round(position[best.axis] + best.shift);
  return position.every((value, axis) => Math.abs(value - item.position[axis]!) < 1e-6) ? undefined : position;
}
