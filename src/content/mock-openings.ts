import { roomAtPoint } from './floor-plan';
import type { Entity, Room } from './room';

/**
 * « Une fausse ouverture devant une vraie pièce » (greg, 2026-12-27): a door or a hatch placed as decor,
 * nothing opening it, on a wall that has a real room or duct of the plan behind it. It promises a way
 * the level does not give. The « Portes » and « Conduits » tools know the rooms; a decor object does
 * not, so the level check says it. Pure.
 */
const OPENINGS: ReadonlySet<string> = new Set([
  'swing-door', 'porthole-door', 'wooden-door', 'bulkhead-door', 'cold-room-door', 'vault-door', 'glass-door', 'fire-door', 'barn-door',
  'elevator-doors', 'airlock-door', 'rollup-door', 'portcullis', 'robot-flap', 'vent-cover', 'pass-through-hatch', 'wall-hatch',
]);
/** How far behind and before the opening a place is looked for (m): past a wall and its plinth. */
const REACH = 0.4;

export interface MockOpening {
  readonly entity: Entity;
  /** Name of the room or id of the duct behind. */
  readonly behind: string;
  readonly kind: 'room' | 'duct';
}

/** The shut openings of the decor that stand before a real room or duct. */
export function mockOpenings(room: Pick<Room, 'entities' | 'floorPlan' | 'reactions' | 'animations'>): MockOpening[] {
  const plan = room.floorPlan;
  if (!plan) return [];
  let moved: string | undefined;
  return room.entities.flatMap((entity): MockOpening[] => {
    if (!entity.model || !OPENINGS.has(entity.model) || entity.mechanism || entity.structure || entity.parent) return [];
    const [x, y, z] = entity.position, [w, h, d] = entity.size;
    const across = w >= d, wide = Math.max(w, d) * 0.4;
    // Something of the level moves it: a real door of another kind.
    moved ??= JSON.stringify([room.reactions, room.animations]);
    if (moved.includes(`"${entity.id}"`)) return [];
    const at = (side: number, along: number): [number, number] => (across ? [x + along, z + side * REACH] : [x + side * REACH, z + along]);
    const foot = y - h / 2;
    const roomsOf = (side: number) => [-wide, 0, wide].map(along => roomAtPoint(plan, at(side, along)[0], y, at(side, along)[1]));
    const [one, two] = [roomsOf(-1), roomsOf(1)];
    // The room it stands in, then what is on the other side of its wall.
    const own = roomAtPoint(plan, x, y, z) ?? one[1] ?? two[1];
    if (!own) return [];
    const front = one[1]?.id === own.id ? -1 : 1;
    const beside = (front < 0 ? two : one).find(Boolean);
    if (beside) return beside.id === own.id ? [] : [{ entity, behind: beside.label, kind: 'room' }];
    const [bx, bz] = at(-front, 0);
    const duct = foot > 0.6 ? undefined : plan.ducts.find(({ points }) => points.slice(1).some((to, index) => {
      const from = points[index]!, [dx, dz] = [to[0] - from[0], to[1] - from[1]];
      const t = Math.min(1, Math.max(0, ((bx - from[0]) * dx + (bz - from[1]) * dz) / (dx * dx + dz * dz || 1)));
      return Math.hypot(bx - from[0] - t * dx, bz - from[1] - t * dz) < 0.4;
    }));
    return duct ? [{ entity, behind: duct.id, kind: 'duct' }] : [];
  });
}
