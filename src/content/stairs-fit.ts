import { FACE, holds, riseOf, seatedCage, shafts, sideOf, type Side } from './core-doors';
import { stairsShape, storeyCount, storeyElevation } from './floor-plan-storeys';
import { intersection, type Rect } from './plan-rects';
import type { FloorPlan } from './room';
import { roomRects } from './room-rects';

/*
 * What joins two storeys follows their height (docs/256, greg 2027-01-01: « gérer les cas où on change
 * la hauteur des pièces avec les escaliers »). A higher storey takes longer flights: a stairwell in its
 * shaft grows away from its way in, or turns once more where a room stands there; a « grand escalier
 * droit » grows its room at the end left free; stairs set in a room slide along it to arrive inside.
 * Every path that changes the plan goes through here (`checkFloorPlan`, `rebuiltByPlan`). Pure; a plan
 * whose stairs fit comes back as it is.
 */

type Stairs = FloorPlan['stairs'][number];
type Room = FloorPlan['rooms'][number];
const round = (value: number) => Math.round(value * 1000) / 1000;
const storeyOf = (item: { readonly storey?: number | undefined }) => item.storey ?? 0;
const EPS = 1e-3;
const isCage = (stairs: Stairs) => stairs.steps === 'spiral' || stairs.steps === 'switchback';
/** What R-01 needs before the foot of stairs and past their top; the least where the room has no more. */
const AHEAD = [0.9, 0.5, 0.3] as const;
/** Headroom under a turn of a stairwell. */
const HEADROOM = { human: 2.1, robot: 1.4 } as const;
const MOST_TURNS = 4;

/** The turns a stairwell may take instead, as many first: half turns go by two, or it would come out at the other end. */
const turnsFor = (item: Stairs, rise: number) => {
  const now = item.turns ?? 2;
  const double = item.steps === 'switchback';
  const least = HEADROOM[item.climber === 'human' ? 'human' : 'robot'];
  return Array.from({ length: MOST_TURNS - now + 1 }, (_, more) => now + more).filter(turns => turns === now || ((!double || (turns - now) % 2 === 0) && (double ? 2 * rise / (turns + 1) : rise / turns) >= least));
};

const overlap = (a: Rect, b: Rect) => { const common = intersection(a, b); return common !== undefined && common.width > EPS && common.depth > EPS; };
/** Whether a core's rooms may take that rectangle: nothing of another room in it, on any of its storeys. */
const free = (plan: FloorPlan, core: string, rect: Rect) => {
  const storeys = new Set(plan.rooms.filter(room => room.core === core).map(storeyOf));
  return !plan.rooms.some(room => room.core !== core && storeys.has(storeyOf(room)) && roomRects(room).some(part => overlap(part, rect)));
};
/** The openings of a core's rooms on one side of them. */
const onSide = (plan: FloorPlan, core: string, rect: Rect, side: Side) => {
  const storeys = new Set(plan.rooms.filter(room => room.core === core).map(storeyOf));
  return plan.doors.filter(door => storeys.has(storeyOf(door)) && sideOf(rect, door) === side);
};
/** `rect` with one size changed, one of its two sides staying where it is. */
const sized = (rect: Rect, along: 'x' | 'z', size: number, keepLow: boolean): Rect => (along === 'x'
  ? { ...rect, x: keepLow ? rect.x : round(rect.x + rect.width - size), width: round(size) }
  : { ...rect, z: keepLow ? rect.z : round(rect.z + rect.depth - size), depth: round(size) });
const only = ({ x, z, width, depth }: Rect): Rect => ({ x, z, width, depth });
/** A core's rooms given another rectangle, the openings on a wall that moves going with it. */
function withCoreRect(plan: FloorPlan, core: string, from: Rect, to: Rect): FloorPlan {
  const moved = new Map((['west', 'east', 'north', 'south'] as const).flatMap(side => onSide(plan, core, from, side).map(door => [door, side] as const)));
  return {
    ...plan,
    rooms: plan.rooms.map(room => (room.core === core ? { ...room, ...to } : room)),
    doors: plan.doors.map(door => {
      const side = moved.get(door);
      if (!side) return door;
      return side === 'west' ? { ...door, x: to.x } : side === 'east' ? { ...door, x: round(to.x + to.width) } : side === 'north' ? { ...door, z: to.z } : { ...door, z: round(to.z + to.depth) };
    }),
  };
}

/** The size a shaft needs for its flights as they are. */
function shaftNeeds(plan: FloorPlan, rect: Rect, flights: readonly Stairs[]) {
  const shapes = flights.map(item => seatedCage(rect, item, riseOf(plan, item)).shape.inside);
  return { width: round(Math.max(...shapes.map(shape => shape.width)) + 2 * FACE), depth: round(Math.max(...shapes.map(shape => shape.depth)) + 2 * FACE) };
}

/** Stairwells in their shaft. */
function shaftsFitted(plan: FloorPlan, before?: FloorPlan): FloorPlan {
  let next = plan;
  const were = new Map((before ? shafts(before) : []).map(core => [core.id, core]));
  for (const core of shafts(plan)) {
    const rect = only(core.rect);
    // Its turns follow the height too, as few as may be: an extra one goes once the storey comes down.
    const flights = before ? core.stairs.map(item => ({ ...item, turns: 1 })) : core.stairs;
    const need = shaftNeeds(plan, rect, flights);
    const was = were.get(core.id);
    const had = was && before ? shaftNeeds(before, was.rect, was.stairs) : undefined;
    // Made to measure before: it comes back to measure when the storey comes down again.
    const snug = had !== undefined && was !== undefined && Math.abs(was.rect.width - had.width) < 0.02 && Math.abs(was.rect.depth - had.depth) < 0.02
      && Math.abs(was.rect.width - rect.width) < EPS && Math.abs(was.rect.depth - rect.depth) < EPS;
    const front = seatedCage(rect, core.stairs[0]!, riseOf(plan, core.stairs[0]!)).shape.front;
    if (!front) continue;
    let to = rect;
    for (const [along, size, now] of [['x', need.width, rect.width], ['z', need.depth, rect.depth]] as const) {
      if (size < now + EPS && !(snug && size < now - EPS)) continue;
      // Its landing stays where it is: the other side moves.
      const keepLow = along === 'x' ? front.x + front.width / 2 <= rect.x + rect.width / 2 : front.z + front.depth / 2 <= rect.z + rect.depth / 2;
      const moving: Side = along === 'x' ? (keepLow ? 'east' : 'west') : (keepLow ? 'south' : 'north');
      if (size < now && onSide(next, core.id, rect, moving).length) continue;
      to = sized(to, along, size, keepLow);
    }
    if (to === rect && flights === core.stairs) continue;
    if (to === rect || free(next, core.id, to)) {
      if (to !== rect) next = withCoreRect(next, core.id, rect, to);
      if (flights.some((item, index) => item.turns !== (core.stairs[index]!.turns ?? 2))) next = { ...next, stairs: next.stairs.map(item => (item.core === core.id ? { ...item, turns: 1 } : item)) };
      continue;
    }
    // A room stands where it would grow: once more round in the same shaft, as long as one passes under it.
    const turned = new Map<string, number>();
    for (const item of flights) {
      const rise = riseOf(plan, item);
      const turns = turnsFor(item, rise).find(count => holds(rect, seatedCage(rect, { ...item, turns: count }, rise).shape));
      if (turns !== undefined) turned.set(item.id, turns);
    }
    if (turned.size === core.stairs.length) next = { ...next, stairs: next.stairs.map(item => (turned.has(item.id) && turned.get(item.id) !== (item.turns ?? 2) ? { ...item, turns: turned.get(item.id)! } : item)) };
  }
  return next;
}

/** « Grands escaliers droits »: their room as long as their flights, every flight at the same distance from its end. */
function straightCoresFitted(plan: FloorPlan, before?: FloorPlan): FloorPlan {
  let next = plan;
  const cores = new Set(plan.stairs.flatMap(item => (item.core !== undefined && !isCage(item) ? [item.core] : [])));
  for (const core of cores) {
    const room = plan.rooms.find(item => item.core === core);
    const flights = plan.stairs.filter(item => item.core === core);
    if (!room || room.parts?.length || flights.some(isCage)) continue;
    const rect = only(room);
    const along = flights[0]!.direction[1] as 'x' | 'z';
    const [low, size] = along === 'x' ? [rect.x, rect.width] : [rect.z, rect.depth];
    const gap = (item: Stairs) => (item.direction[0] === '+' ? item[along] - low : low + size - item[along]);
    const needs = (whole: FloorPlan, items: readonly Stairs[], gaps: (item: Stairs) => number) => round(Math.max(...items.map(item => stairsShape(whole, item).run + 2 * gaps(item))));
    const need = needs(plan, flights, gap);
    const oldFlights = before?.stairs.filter(item => item.core === core) ?? [];
    const oldRoom = before?.rooms.find(item => item.core === core);
    const oldSize = oldRoom && (along === 'x' ? oldRoom.width : oldRoom.depth);
    const snug = before !== undefined && oldFlights.length > 0 && oldSize !== undefined && Math.abs(oldSize - size) < EPS && Math.abs(needs(before, oldFlights, gap) - oldSize) < 0.02;
    // As drawn longer than it needs, it only grows when a flight no longer arrives inside.
    const reaches = flights.every(item => stairsShape(plan, item).run + 2 * gap(item) <= size + 0.02);
    if (reaches && !(snug && need < size - EPS)) continue;
    const grown = [true, false].map(keepLow => ({ keepLow, to: sized(rect, along, need, keepLow) })).find(({ keepLow, to }) => {
      const moving: Side = along === 'x' ? (keepLow ? 'east' : 'west') : (keepLow ? 'south' : 'north');
      return need > size ? free(next, core, to) : !onSide(next, core, rect, moving).length;
    });
    if (!grown) continue;
    const [from, length] = along === 'x' ? [grown.to.x, grown.to.width] : [grown.to.z, grown.to.depth];
    next = withCoreRect(next, core, rect, grown.to);
    next = { ...next, stairs: next.stairs.map(item => (item.core === core ? { ...item, [along]: round(item.direction[0] === '+' ? from + gap(item) : from + length - gap(item)) } : item)) };
  }
  return next;
}

const inRoom = (rooms: readonly Room[], x: number, z: number) => rooms.find(room => roomRects(room).some(part => x > part.x + EPS && x < part.x + part.width - EPS && z > part.z + EPS && z < part.z + part.depth - EPS));

/** Stairs and stairwells set in a room: slid to stand in it below and arrive in one above. */
function looseFitted(plan: FloorPlan, before: FloorPlan): FloorPlan {
  const stairs = plan.stairs.map(item => {
    if (item.shaft || (item.core !== undefined && !isCage(item)) || storeyOf(item) + 1 >= storeyCount(plan)) return item;
    const old = before.stairs.find(other => other.id === item.id);
    const risen = old !== undefined && Math.abs(stairsShape(before, old).rise - stairsShape(plan, item).rise) > EPS;
    const below = plan.rooms.filter(room => storeyOf(room) === storeyOf(item));
    const above = plan.rooms.filter(room => storeyOf(room) === storeyOf(item) + 1);
    const home = inRoom(below, item.x, item.z);
    if (!home) return item;
    const shape = stairsShape(plan, item);
    if (shape.cage) {
      const fits = (rect: Rect) => [[rect.x, rect.z], [rect.x + rect.width, rect.z], [rect.x, rect.z + rect.depth], [rect.x + rect.width, rect.z + rect.depth]]
        .every(([x, z]) => { const [cx, cz] = [x! + (x! > rect.x ? -0.01 : 0.01), z! + (z! > rect.z ? -0.01 : 0.01)]; return inRoom(below, cx, cz) && inRoom(above, cx, cz); });
      const good = (stairs: Stairs) => { const made = stairsShape(plan, stairs); return fits(made.rect) && inRoom(below, stairs.x, stairs.z) !== undefined && inRoom(above, ...made.top) !== undefined; };
      if (good(item)) return item;
      for (const turns of turnsFor(item, shape.rise)) {
        const tried = turns === (item.turns ?? 2) ? item : { ...item, turns };
        const made = stairsShape(plan, tried);
        // Its walls, its way in and where it comes out.
        const [xs, zs] = [[made.rect.x, made.rect.x + made.rect.width, item.x, made.top[0]], [made.rect.z, made.rect.z + made.rect.depth, item.z, made.top[1]]];
        const rect = { x: Math.min(...xs), z: Math.min(...zs), width: Math.max(...xs) - Math.min(...xs), depth: Math.max(...zs) - Math.min(...zs) };
        for (const own of roomRects(home)) for (const over of above.flatMap(roomRects)) {
          const both = intersection(own, over);
          if (!both || both.width < rect.width - EPS || both.depth < rect.depth - EPS) continue;
          const [x, z] = [Math.min(both.x + both.width - rect.width, Math.max(both.x, rect.x)), Math.min(both.z + both.depth - rect.depth, Math.max(both.z, rect.z))];
          const moved = { ...tried, x: round(item.x + x - rect.x), z: round(item.z + z - rect.z) };
          if (good(moved)) return moved;
        }
      }
      return item;
    }
    const along = shape.alongX ? 'x' : 'z';
    const at = (foot: number, off: number): [number, number] => (shape.alongX ? [foot + shape.sign * off, item.z] : [item.x, foot + shape.sign * off]);
    const stands = (foot: number, ahead: number) => inRoom(below, ...at(foot, -ahead)) === home && inRoom(below, ...at(foot, 0)) === home && inRoom(above, ...at(foot, shape.run + ahead)) !== undefined && inRoom(above, ...at(foot, shape.run)) !== undefined;
    const arrives = inRoom(above, ...shape.top) !== undefined;
    // Left as the author set it while it arrives, unless the storey's height just took away the place to step off.
    if (arrives && !(risen && old && !stands(item[along], AHEAD[0]))) return item;
    for (const ahead of AHEAD) {
      for (let back = 0; back <= shape.run; back += 0.05) {
        const foot = round(item[along] - shape.sign * back);
        if (stands(foot, ahead)) return back ? { ...item, [along]: foot } : item;
      }
    }
    return item;
  });
  return stairs.some((item, index) => item !== plan.stairs[index]) ? { ...plan, stairs } : plan;
}

/** The rooms of a core no higher than a storey the author fixed lower: they have no top of their own. */
function coreRoomsLowered(plan: FloorPlan): FloorPlan {
  const lower = (room: Room) => {
    const fixed = room.core === undefined ? undefined : plan.storeys?.[storeyOf(room)]?.height;
    return fixed !== undefined && (room.height ?? plan.height) + (room.elevation ?? 0) > fixed + EPS ? round(fixed - (room.elevation ?? 0)) : undefined;
  };
  return plan.rooms.some(room => lower(room) !== undefined) ? { ...plan, rooms: plan.rooms.map(room => { const height = lower(room); return height === undefined ? room : { ...room, height }; }) } : plan;
}

/** The plan with what climbs from storey to storey fitted to their heights. `before`: the plan it was. */
export function fittedStairs(plan: FloorPlan, before?: FloorPlan): FloorPlan {
  if (storeyCount(plan) < 2 || (!plan.stairs.length && !plan.rooms.some(room => room.core !== undefined))) return plan;
  const was = before && Array.from({ length: storeyCount(plan) }, (_, storey) => storey).some(storey => storey < storeyCount(before) && Math.abs(storeyElevation(plan, storey) - storeyElevation(before, storey)) > EPS) ? before : undefined;
  const cores = straightCoresFitted(shaftsFitted(coreRoomsLowered(plan), was), was);
  // Stairs the author drags or draws out of a room are refused, not slid back: only a storey's height moves them.
  return was ? looseFitted(cores, was) : cores;
}
