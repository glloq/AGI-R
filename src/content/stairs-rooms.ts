import { isWindow } from './windows';
import { stairsShape, storeyCount } from './floor-plan-storeys';
import { numberedName } from './numbered-name';
import { intersection, type Rect } from './plan-rects';
import type { FloorPlan } from './room';
import { roomRects } from './room-rects';

/*
 * The stairs set in a room stay in it when its walls move (ETAGES-ESSAI-1, greg 2027-01-01): they go
 * along with a room moved on the ground, and slide as little as may be when a wall would come through
 * them, off the openings when there is room. Stairwells in their own room (`core`) follow their wall
 * already (`core-doors`). Pure; stairs that were across a wall before stay as the author set them.
 */
type Stairs = FloorPlan['stairs'][number];
const EPS = 1e-3;
const STEP = 0.05;
/** What R-01 needs before the foot and past the top, and before an opening (m), the most first. */
const AHEAD = [0.9, 0.5] as const;
const LEAST = 0.3;
const round = (value: number) => Math.round(value * 1000) / 1000;
const storeyOf = (item: { readonly storey?: number | undefined }) => item.storey ?? 0;
const inside = (item: Rect, room: Rect) => item.x >= room.x - EPS && item.z >= room.z - EPS && item.x + item.width <= room.x + room.width + EPS && item.z + item.depth <= room.z + room.depth + EPS;
const across = (a: Rect, b: Rect) => { const both = intersection(a, b); return both !== undefined && both.width > EPS && both.depth > EPS; };
const shifted = (item: Rect, dx: number, dz: number): Rect => ({ ...item, x: item.x + dx, z: item.z + dz });

/** What stairs take up in the room they leave, and in the one they reach. */
function needs(plan: FloorPlan, item: Stairs, ahead: number): { below: Rect; above: Rect } {
  const { rect, top, cage, alongX, sign, run } = stairsShape(plan, item);
  if (cage) {
    const [xs, zs] = [[rect.x, rect.x + rect.width, item.x, top[0]], [rect.z, rect.z + rect.depth, item.z, top[1]]];
    const all = { x: Math.min(...xs), z: Math.min(...zs), width: Math.max(...xs) - Math.min(...xs), depth: Math.max(...zs) - Math.min(...zs) };
    return { below: all, above: all };
  }
  const strip = (from: number, to: number): Rect => (alongX
    ? { x: item.x + Math.min(sign * from, sign * to), z: item.z - item.width / 2, width: to - from, depth: item.width }
    : { x: item.x - item.width / 2, z: item.z + Math.min(sign * from, sign * to), width: item.width, depth: to - from });
  return { below: strip(-ahead, run), above: strip(run, run + ahead) };
}
/** The floor before the openings of a storey, on both sides of their wall. */
const thresholds = (plan: FloorPlan, storey: number, reach: number): Rect[] => plan.doors.filter(door => storeyOf(door) === storey && !isWindow(door))
  .map(door => ({ x: door.x - reach, z: door.z - reach, width: 2 * reach, depth: 2 * reach }));

function slid(plan: FloorPlan, item: Stairs, home: readonly Rect[]): Stairs | undefined {
  const above = plan.rooms.filter(room => storeyOf(room) === storeyOf(item) + 1).flatMap(roomRects);
  const own = stairsShape(plan, item).rect;
  // The other stairs of its storey, and those it would cut the floor of, or that would cut its own.
  const others = plan.stairs.filter(other => other !== item && Math.abs(storeyOf(other) - storeyOf(item)) <= 1).map(other => stairsShape(plan, other).rect).filter(rect => !across(rect, own));
  for (const clear of [...AHEAD.map(reach => [...others, ...thresholds(plan, storeyOf(item), reach)]), []]) for (const ahead of AHEAD) {
    const need = needs(plan, item, ahead);
    let best: { dx: number; dz: number; far: number } | undefined;
    for (const room of home) {
      // From wall to wall, the place it has now among them.
      const places = (from: number, size: number, low: number, length: number) => {
        const [least, most] = [low - from, low + length - from - size];
        if (most < least - EPS) return [];
        return [least, most, ...Array.from({ length: Math.floor((most - least) / STEP) }, (_, index) => least + index * STEP), ...(least <= 0 && most >= 0 ? [0] : [])];
      };
      const zs = places(need.below.z, need.below.depth, room.z, room.depth);
      for (const dx of places(need.below.x, need.below.width, room.x, room.width)) for (const dz of zs) {
        const far = Math.abs(dx) + Math.abs(dz);
        if (best && far >= best.far) continue;
        const [end, body] = [shifted(need.above, dx, dz), shifted(own, dx, dz)];
        if (above.some(part => inside(end, part)) && !clear.some(rect => across(rect, body))) best = { dx, dz, far };
      }
    }
    if (best) return best.far < EPS ? item : { ...item, x: round(item.x + best.dx), z: round(item.z + best.dz) };
  }
  return undefined;
}

/** `after` (a wall or a room moved) with the stairs of its rooms still in them, or why one cannot be. */
export function stairsInRooms(before: FloorPlan, after: FloorPlan): { plan: FloorPlan } | { reason: string } {
  let plan = after;
  for (const item of after.stairs) {
    const old = before.stairs.find(other => other.id === item.id);
    if (!old || item.core !== undefined || storeyOf(item) + 1 >= storeyCount(after)) continue;
    const upper = (whole: FloorPlan) => whole.rooms.filter(room => storeyOf(room) === storeyOf(item) + 1).flatMap(roomRects);
    const holds = (whole: FloorPlan, stairs: Stairs, room: FloorPlan['rooms'][number], ahead: number) => {
      const need = needs(whole, stairs, ahead);
      return roomRects(room).some(part => inside(need.below, part)) && upper(whole).some(part => inside(need.above, part));
    };
    const was = before.rooms.find(room => storeyOf(room) === storeyOf(old) && holds(before, old, room, LEAST));
    const now = was && after.rooms.find(room => room.id === was.id);
    if (!was || !now) continue;
    // Set tighter than R-01 likes by the author, they may stay so.
    const ahead = holds(before, old, was, AHEAD[1]) ? AHEAD[1] : LEAST;
    const moved = Math.abs(was.width - now.width) < EPS && Math.abs(was.depth - now.depth) < EPS ? { ...item, x: round(item.x + now.x - was.x), z: round(item.z + now.z - was.z) } : item;
    const whole = { ...plan, stairs: plan.stairs.map(other => (other.id === item.id ? moved : other)) };
    const put = holds(after, moved, now, ahead) ? moved : slid(whole, moved, roomRects(now)) ?? (holds(after, moved, now, LEAST) ? moved : undefined);
    if (!put) {
      const need = needs(after, item, AHEAD[1]).below;
      return { reason: `${numberedName('Escalier', item.id)} ne tient plus dans la pièce : il lui faut ${[need.width, need.depth].map(value => value.toFixed(2).replace('.', ',')).join(' × ')} m, et une pièce où arriver au-dessus. Déplacez-le ou raccourcissez-le d’abord.` };
    }
    if (put !== item) plan = { ...whole, stairs: whole.stairs.map(other => (other === moved ? put : other)) };
  }
  return { plan };
}

/** What moves with the rooms: the cores (stairwells, lift shafts) reached only through them. */
export type Carried = { readonly cores: ReadonlySet<string>; readonly dx: number; readonly dz: number };
/** The cores all of whose openings `moves` says go along. */
export function coresBehind(plan: FloorPlan, moves: (door: FloorPlan['doors'][number]) => boolean): Set<string> {
  const cores = new Set<string>();
  for (const core of new Set(plan.rooms.flatMap(room => room.core ?? []))) {
    const rooms = plan.rooms.filter(room => room.core === core);
    const doors = plan.doors.filter(door => rooms.some(room => storeyOf(room) === storeyOf(door) && roomRects(room).some(part => onEdge(part, door))));
    if (doors.length && doors.every(moves)) cores.add(core);
  }
  return cores;
}
/** Whether an opening is in a wall of that rectangle. */
export const onEdge = (part: Rect, door: { readonly x: number; readonly z: number }) => {
  const near = (a: number, b: number) => Math.abs(a - b) < 0.05;
  const [alongX, alongZ] = [door.x > part.x - EPS && door.x < part.x + part.width + EPS, door.z > part.z - EPS && door.z < part.z + part.depth + EPS];
  return ((near(door.z, part.z) || near(door.z, part.z + part.depth)) && alongX) || ((near(door.x, part.x) || near(door.x, part.x + part.width)) && alongZ);
};
/** `after` with the cores behind a wall or a room that moved gone along, the size they had; `after` itself when another room is in the way. */
export function withCarried(before: FloorPlan, after: FloorPlan, { cores, dx, dz }: Carried): FloorPlan {
  if (!cores.size) return after;
  const taken = (core: string | undefined) => core !== undefined && cores.has(core);
  const shift = <T extends { x: number; z: number }>(item: T): T => ({ ...item, x: round(item.x + dx), z: round(item.z + dz) });
  const were = new Map(before.rooms.map(room => [room.id, room]));
  const rooms = after.rooms.map(room => {
    const old = taken(room.core) ? were.get(room.id) : undefined;
    return old ? { ...shift(old), ...(old.parts ? { parts: old.parts.map(shift) } : {}) } : room;
  });
  const blocked = rooms.some(room => taken(room.core) && rooms.some(other => other !== room && other.core !== room.core && storeyOf(other) === storeyOf(room)
    && roomRects(other).some(a => roomRects(room).some(b => across(a, b)))));
  if (blocked) return after;
  return { ...after, rooms, stairs: after.stairs.map(item => (taken(item.core) ? shift(item) : item)), ...(after.lifts ? { lifts: after.lifts.map(item => (taken(item.core) ? shift(item) : item)) } : {}) };
}
