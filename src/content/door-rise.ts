import { storeyCount, storeyElevation, storeyPlan } from './floor-plan-storeys';
import { inRoom } from './room-rects';
import type { Entity, FloorPlan } from './room';

/*
 * docs/219: a door that rises goes up behind the wall over it. In a level of several storeys that wall
 * may be missing: a passage right above it, or one large room over two smaller ones. The leaf then
 * stood in the way upstairs. It opens another way there: down into the ground, else along its wall.
 */

type Vec3 = [number, number, number];
type PlanDoor = FloorPlan['doors'][number];
/** A piece of wall, as `planSegments` of floor-plan.ts cuts them. */
interface Segment { readonly axis: 'x' | 'z'; readonly line: number; readonly from: number; readonly to: number; readonly door?: PlanDoor }
/** What floor-plan.ts, which builds with this file, lends it. */
interface Walls<S extends Segment> { segments(plan: FloorPlan): readonly S[]; base(door: PlanDoor, segments: readonly S[]): number }
const NEAR = 0.1;

/** What stands at (along, y) of the line of a wall of one storey: a wall, an opening, a room on both sides, or nothing. */
function seen<S extends Segment>(walls: Walls<S>, plan: FloorPlan, segments: readonly S[], axis: 'x' | 'z', line: number, along: number, low: number, high: number): 'wall' | 'open' | 'none' {
  const over = segments.filter(item => item.axis === axis && Math.abs(item.line - line) < NEAR && along > item.from - 1e-6 && along < item.to + 1e-6);
  const door = over.find(item => item.door)?.door;
  if (door) {
    const base = walls.base(door, segments);
    return low < base + door.height - 0.02 && high > base + 0.02 ? 'open' : 'wall';
  }
  if (over.length) return 'wall';
  return plan.rooms.some(room => (axis === 'x' ? inRoom(room, along, line) : inRoom(room, line, along))) ? 'open' : 'none';
}

/** The plan's doors that rise, those with nothing to hide them upstairs opening another way. */
export function withClearRises<S extends Segment>(whole: FloorPlan, entities: Entity[], walls: Walls<S>): Entity[] {
  const count = storeyCount(whole);
  if (count < 2) return entities;
  const storeys = Array.from({ length: count }, (_, storey) => {
    const plan = storeyPlan(whole, storey);
    return { plan, floor: storeyElevation(whole, storey), segments: walls.segments(plan) };
  });
  return entities.map(entity => {
    const door = entity.mechanism;
    if (entity.structure !== 'door' || door?.type !== 'door' || door.travel[1] <= 0) return entity;
    const found = whole.doors.find(item => `plan-door-${item.id}` === entity.id);
    if (!found) return entity;
    const storey = found.storey ?? 0;
    const [axis, k] = entity.size[0] > entity.size[2] ? ['x', 0] as const : ['z', 2] as const;
    const line = entity.position[2 - k]!, middle = entity.position[k]!, width = entity.size[k]!;
    const top = entity.position[1] + door.travel[1] + entity.size[1] / 2;
    /** Whether a leaf between these heights, `aside` along the wall, shows on a storey. */
    const shows = (at: number, low: number, high: number, aside = 0) => {
      const { plan, floor, segments } = storeys[at]!;
      return [-0.45, 0, 0.45].some(part => seen(walls, plan, segments, axis, line, middle + aside + part * width, low - floor, high - floor) === 'open');
    };
    const above = storeys.some(({ floor }, at) => at > storey && floor < top - 0.05 && shows(at, floor, top));
    if (!above) return entity;
    const turned = (travel: Vec3): Entity => ({ ...entity, mechanism: { ...door, travel } });
    // Into the ground: nothing is under the lowest storey.
    const foot = entity.position[1] - entity.size[1] / 2;
    if (storey === 0 && foot < 0.05) return turned([0, -Math.round((entity.size[1] + 0.01) * 1000) / 1000, 0]);
    // Along the wall, on the side where there is a wall to hide it.
    const step = width * 0.95;
    const hidden = (side: number) => [0.6, 0.95].every(part => seen(walls, storeys[storey]!.plan, storeys[storey]!.segments, axis, line, middle + side * step * part, foot - storeys[storey]!.floor, foot + entity.size[1] - storeys[storey]!.floor) === 'wall');
    const side = hidden(1) || !hidden(-1) ? 1 : -1;
    const travel: Vec3 = [0, 0, 0];
    travel[k] = Math.round(side * step * 1000) / 1000;
    return turned(travel);
  });
}
