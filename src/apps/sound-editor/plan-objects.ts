import type { PlanObject } from '../plan/render';
import { inFootprint, isFloorZone } from '../../content/floor-cover';
import { floorFamily, laidOnFloor } from '../../content/material-sounds';
import type { Entity, Room } from '../../content/room';
import { FAMILY_COLOURS } from './ground-noise';

/** As tall as a wall: what the sound rule also asks of a piece of decor to hold a sound back. */
export const TALL_OBJECT = 1.5;
/** As high as this at most, something that stops nothing lies on the floor (a rug, a puddle, a plate): m. */
const FLAT = 0.12;

const sloped = (entity: Entity) => entity.shape === 'ramp' || entity.shape === 'stairs' || entity.shape === 'curve';
/** What the tracks are heard on, over the floor of the room: zones, rugs, plates, belts, ramps (docs/237). */
export const heardUnder = (entity: Entity) => isFloorZone(entity) || laidOnFloor(entity) || entity.mechanism?.type === 'conveyor' || sloped(entity);
/** All that lies on the floor: these, and what is too thin to change the noise (a puddle, an arrow, a sign). */
export const onTheGround = (entity: Entity) => heardUnder(entity) ||
  (!entity.solid && entity.structure === undefined && entity.mechanism?.type !== 'zone' && entity.size[1] <= FLAT);

/** The bottom of an entity is on this storey, whose floor is at `floor` and the next one's at `ceiling`. */
const onStorey = ({ position, size }: Entity, floor: number, ceiling: number) => {
  const bottom = position[1] - size[1] / 2;
  return bottom >= floor - 0.3 && bottom < ceiling - 0.3;
};
/** Thin things also hang or lie on the furniture: only the ones on the floor are ground. */
const lies = (entity: Entity, floor: number) => sloped(entity) || entity.solid || entity.position[1] - entity.size[1] / 2 <= floor + 0.1;

/**
 * What stands on one storey, for the plan (lots SO-U10 and docs/237), as the rectangle of its box
 * seen from above: first what lies on the floor (zones, rugs, belts, plates), then every solid
 * thing that is not part of the building. Shown only: the plan of the sounds moves none of them.
 * `tall` tells the ones that stand as high as a wall from the low ones.
 */
export function planObjects(room: Room, floor: number, ceiling = Infinity): PlanObject[] {
  const ground: PlanObject[] = [], standing: PlanObject[] = [];
  for (const entity of room.entities) {
    const flat = onTheGround(entity);
    // The stairs and ramps of the building are drawn by the plan itself.
    if ((entity.structure !== undefined && !isFloorZone(entity) && entity.mechanism?.type !== 'conveyor') || !(entity.solid || flat)) continue;
    if (!onStorey(entity, floor, ceiling) || (flat && !lies(entity, floor))) continue;
    const { position: [x, y, z], size: [width, height, depth] } = entity;
    const shown = { x, z, width, depth, angle: entity.angle ?? 0, color: entity.surface?.tint ?? (isFloorZone(entity) ? FAMILY_COLOURS[floorFamily(entity)] : entity.color ?? '#9aa0a4'), tall: y + height / 2 - floor >= TALL_OBJECT };
    if (flat) ground.push({ ...shown, tall: false, flat: true });
    else standing.push(shown);
  }
  return [...ground, ...standing];
}

/** The storey's things that a click on the plan can choose, the topmost first (docs/237). */
const RANKS = [
  (entity: Entity) => entity.solid && entity.structure === undefined && !onTheGround(entity),
  (entity: Entity) => entity.structure === 'wall' || entity.structure === 'pillar' || entity.structure === 'door' || entity.mechanism?.type === 'door',
  onTheGround,
  (entity: Entity) => entity.structure === 'floor',
];

/** What a click at (x, z) chooses on a storey: an object, a wall, what lies on the floor, else the floor itself. */
export function pickOnPlan(room: Room, x: number, z: number, floor: number, ceiling = Infinity): Entity | undefined {
  let best: Entity | undefined, rank = RANKS.length, measure = 0;
  for (const entity of room.entities) {
    const own = RANKS.findIndex(fits => fits(entity));
    if (own < 0 || own > rank || !onStorey(entity, floor, ceiling) || (own === 2 && !lies(entity, floor))) continue;
    const { position: [cx, cy, cz], size: [width, height, depth], colliders } = entity;
    const [u, v] = inFootprint(entity, x - cx, z - cz);
    if (u < 0 || u > 1 || v < 0 || v > 1) continue;
    if (colliders && entity.structure !== undefined && !colliders.some(({ min, max }) => u >= min[0] && u <= max[0] && v >= min[2] && v <= max[2])) continue;
    // Among objects, the smallest; on the ground, the highest: the one seen on top.
    const size = own === 2 || own === 3 ? -(cy + height / 2) : width * depth;
    if (own < rank || size <= measure) { best = entity; rank = own; measure = size; }
  }
  return best;
}
