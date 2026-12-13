/**
 * Where a platform holds (lot PF-1, docs/92): the nearest wall its brackets go against, the
 * ceiling its rods hang from. Plain boxes of the room (walls and ceilings of the floor plan or
 * drawn by hand); nothing here runs in the game.
 */
import type { Entity, Room } from './room';
import { formBase, withFormChange } from './forms';

const round = (value: number) => Math.round(value * 1000) / 1000;

/** Quarter turn that sends a platform's back (+z) along each way: +z, +x, −z, −x. */
const BACKS: readonly { yaw: number; axis: 0 | 2; sign: 1 | -1 }[] = [
  { yaw: 0, axis: 2, sign: 1 }, { yaw: 1, axis: 0, sign: 1 }, { yaw: 2, axis: 2, sign: -1 }, { yaw: 3, axis: 0, sign: -1 },
];

/** A wall: named so by the floor plan, or a tall thin solid box (rooms drawn by hand). */
const isWall = (box: Entity) => box.structure === 'wall'
  || (box.structure === undefined && !box.mechanism && !box.form && box.solid !== false && box.size[1] >= 1.2 && Math.min(box.size[0], box.size[2]) <= 0.4);
/** A ceiling: named so, or a wide flat box with no mechanism (looked for above the deck only). */
const isCeiling = (box: Entity) => box.structure === 'ceiling'
  || (box.structure === undefined && !box.mechanism && !box.form && box.size[1] <= 0.4 && box.size[0] >= 1 && box.size[2] >= 1);

/** Height of a platform's deck top in the room (lot PF-1): its floor plus `h`. */
export function deckTop(entity: Entity) {
  const form = entity.form!;
  return entity.position[1] - entity.size[1] / 2 - formBase(form) + (form.params.h ?? 0.3);
}

/**
 * The nearest wall face behind which the deck can hold: a wall box at the deck's height that faces
 * the platform's middle, and how far its face is.
 */
export function nearestWall(room: Pick<Room, 'entities'>, entity: Entity) {
  const top = deckTop(entity);
  let best: { yaw: number; axis: 0 | 2; sign: 1 | -1; face: number; distance: number } | undefined;
  for (const wall of room.entities) {
    if (wall.id === entity.id || !isWall(wall)) continue;
    if (wall.position[1] - wall.size[1] / 2 > top || wall.position[1] + wall.size[1] / 2 < top - 0.05) continue;
    for (const back of BACKS) {
      const other = back.axis === 0 ? 2 : 0;
      // The platform's middle must face the wall along the other axis.
      if (Math.abs(entity.position[other] - wall.position[other]) > wall.size[other] / 2) continue;
      const face = wall.position[back.axis] - back.sign * wall.size[back.axis] / 2;
      const distance = (face - entity.position[back.axis]) * back.sign;
      if (distance < -0.05) continue;
      if (!best || distance < best.distance) best = { ...back, face, distance };
    }
  }
  return best;
}

/** The platform turned with its back to the nearest wall and moved against it; unchanged without one. */
export function againstWall(room: Pick<Room, 'entities'>, entity: Entity): Entity {
  const wall = nearestWall(room, entity);
  if (!wall) return entity;
  const turned = ((entity.yaw ?? 0) - wall.yaw) % 2 !== 0;
  const size: [number, number, number] = turned ? [entity.size[2], entity.size[1], entity.size[0]] : [...entity.size];
  const position: [number, number, number] = [...entity.position];
  position[wall.axis] = round(wall.face - wall.sign * size[wall.axis] / 2);
  const { yaw: _yaw, ...rest } = entity;
  void _yaw;
  return { ...rest, ...(wall.yaw ? { yaw: wall.yaw } : {}), size, position };
}

/** Height of the ceiling over a point (lowest ceiling box above `from`), if any. */
export function ceilingOver(room: Pick<Room, 'entities'>, at: readonly number[], from: number) {
  let low: number | undefined;
  for (const box of room.entities) {
    if (!isCeiling(box)) continue;
    if (Math.abs(at[0]! - box.position[0]) > box.size[0] / 2 || Math.abs(at[2]! - box.position[2]) > box.size[2] / 2) continue;
    const bottom = box.position[1] - box.size[1] / 2;
    if (bottom > from + 0.05 && (low === undefined || bottom < low)) low = bottom;
  }
  return low;
}

/** Rods long enough to reach the ceiling over the platform (1 m when the room has none drawn). */
export function withCeilingRods(room: Pick<Room, 'entities'>, entity: Entity): Entity {
  const top = deckTop(entity);
  const ceiling = ceilingOver(room, entity.position, top);
  const up = ceiling === undefined ? 1 : Math.max(0.05, Math.min(8, round(ceiling - top)));
  return withFormChange(entity, { param: ['up', up] });
}
