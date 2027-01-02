import { isWindow } from './windows';
import { cageShape, CAGE, type CageShape } from './floor-plan-cages';
import { storeyCount, storeyElevation, storeyLabel } from './floor-plan-storeys';
import type { Rect } from './plan-rects';
import type { FloorPlan } from './room';

/*
 * The way into a stairwell in its shaft is an opening of the plan like any other (docs/252, greg
 * 2027-01-01: « on ne peut pas bouger la porte […] il faut que ça soit adapté au système actuel »):
 * the walls are those of its room, and the stairwell turns round inside them to have its landing
 * behind the opening wherever the author slides it. Pure.
 */

type Stairs = FloorPlan['stairs'][number];
type Door = FloorPlan['doors'][number];
type Direction = Stairs['direction'];
export type Side = 'west' | 'east' | 'north' | 'south';
const round = (value: number) => Math.round(value * 1000) / 1000;
const storeyOf = (item: { readonly storey?: number | undefined }) => item.storey ?? 0;
const DIRECTIONS: readonly Direction[] = ['+x', '-x', '+z', '-z'];
const SIDES: readonly Side[] = ['west', 'east', 'north', 'south'];
const INTO: Record<Direction, Side> = { '+x': 'west', '-x': 'east', '+z': 'north', '-z': 'south' };
const alongX = (side: Side) => side === 'north' || side === 'south';
const same = (a: number, b: number, gap = 1e-3) => Math.abs(a - b) <= gap;

/** From the line of a wall to its face, where the stairwell begins. */
export const FACE = 0.075;
type Spec = Pick<Stairs, 'direction' | 'steps' | 'turns' | 'hand' | 'climber' | 'shaft'>;

/** A stairwell against the faces of its room's walls: its way in, and its first lane in the corner beside it. */
export function seatedCage(rect: Rect, spec: Spec, rise: number): { x: number; z: number; shape: CageShape } {
  const { inside } = cageShape({ ...spec, x: 0, z: 0 }, rise);
  const forward = spec.direction[0] === '+';
  const intoX = spec.direction[1] === 'x';
  const turned = spec.hand === 'right' ? -1 : 1;
  // Across, the first lane is on this side (floor-plan-cages.ts, `across`).
  const low = (intoX ? -(forward ? 1 : -1) * turned : (forward ? 1 : -1) * turned) > 0;
  const lowX = intoX ? forward : low;
  const lowZ = intoX ? low : forward;
  const x = round(lowX ? rect.x + FACE - inside.x : rect.x + rect.width - FACE - inside.width - inside.x);
  const z = round(lowZ ? rect.z + FACE - inside.z : rect.z + rect.depth - FACE - inside.depth - inside.z);
  return { x, z, shape: cageShape({ ...spec, x, z }, rise) };
}

/** Whether its flights hold between the walls. */
export const holds = (rect: Rect, { inside }: CageShape) => inside.width <= rect.width - 2 * FACE + 2e-3 && inside.depth <= rect.depth - 2 * FACE + 2e-3;

export const sideOf = (rect: Rect, door: Pick<Door, 'x' | 'z'>): Side | undefined => {
  const inX = door.x > rect.x - 1e-3 && door.x < rect.x + rect.width + 1e-3;
  const inZ = door.z > rect.z - 1e-3 && door.z < rect.z + rect.depth + 1e-3;
  return SIDES.find(side => (alongX(side) ? inX && same(door.z, side === 'north' ? rect.z : rect.z + rect.depth, 0.05) : inZ && same(door.x, side === 'west' ? rect.x : rect.x + rect.width, 0.05)));
};

/**
 * Where an opening `width` wide may have its middle on a side of the shaft: wholly behind it, the
 * landing; as near its middle as the corner allows when it is wider. Undefined where a flight begins.
 */
export function waySpan(rect: Rect, shape: CageShape, side: Side, width: number, wall = 0.15): readonly [number, number] | undefined {
  const { front, inner } = shape;
  if (!front || !inner) return undefined;
  // Beside the first lane, the flight begins right behind the opening: R-01 would meet its side.
  const first = shape.entrance;
  const ahead = alongX(side) === first.width > first.depth;
  const beside = { west: inner[0] - front.x, east: front.x + front.width - inner[0], north: inner[1] - front.z, south: front.z + front.depth - inner[1] }[side];
  if (!ahead && beside < (shape.kind === 'spiral' ? Infinity : Math.max(front.width, front.depth) / 2)) return undefined;
  const reach = FACE + 0.02;
  const touches = side === 'west' ? front.x - rect.x < reach : side === 'east' ? rect.x + rect.width - front.x - front.width < reach
    : side === 'north' ? front.z - rect.z < reach : rect.z + rect.depth - front.z - front.depth < reach;
  if (!touches) return undefined;
  const [from, to, low, high] = alongX(side) ? [front.x, front.x + front.width, rect.x, rect.x + rect.width] : [front.z, front.z + front.depth, rect.z, rect.z + rect.depth];
  // Off the corners, as any opening (floor-plan.ts).
  const [least, most] = [low + wall + 0.01 + width / 2, high - wall - 0.01 - width / 2];
  if (least > most + 1e-6) return undefined;
  const inWall = (value: number) => Math.min(most, Math.max(least, value));
  const [a, b] = [from + width / 2, to - width / 2];
  return a <= b ? [round(inWall(a)), round(inWall(b))] : [round(inWall((from + to) / 2)), round(inWall((from + to) / 2))];
}

const alongOf = (side: Side, door: Pick<Door, 'x' | 'z'>) => (alongX(side) ? door.x : door.z);
const clamp = (value: number, [low, high]: readonly [number, number]) => Math.min(high, Math.max(low, value));

export interface Core { readonly id: string; readonly rect: Rect; readonly stairs: readonly Stairs[]; readonly storeys: ReadonlySet<number> }

/** The stairwells in their own shaft: the same rectangle on every storey, with a flight in it. */
export function shafts(plan: FloorPlan): Core[] {
  if (storeyCount(plan) < 2 || !plan.stairs.some(item => item.shaft && item.core !== undefined)) return [];
  return [...new Set(plan.stairs.flatMap(item => (item.shaft && item.core !== undefined ? [item.core] : [])))].flatMap(id => {
    const rooms = plan.rooms.filter(room => room.core === id);
    const first = rooms[0];
    if (!first || rooms.some(room => room.parts?.length || !same(room.x, first.x) || !same(room.z, first.z) || !same(room.width, first.width) || !same(room.depth, first.depth))) return [];
    return [{ id, rect: first, stairs: plan.stairs.filter(item => item.core === id), storeys: new Set(rooms.map(storeyOf)) }];
  });
}

export const riseOf = (plan: FloorPlan, stairs: Stairs) => storeyElevation(plan, storeyOf(stairs) + 1) - storeyElevation(plan, storeyOf(stairs));
const doorsOf = (plan: FloorPlan, core: Core) => plan.doors.flatMap(door => {
  const side = !isWindow(door) && core.storeys.has(storeyOf(door)) ? sideOf(core.rect, door) : undefined;
  return side ? [{ door, side }] : [];
});

/** How an opening stands to a landing: the place nearest to it there, and how far; undefined on another wall. */
function nearest(plan: FloorPlan, core: Core, shape: CageShape, { door, side }: { door: Door; side: Side }) {
  const span = waySpan(core.rect, shape, side, door.width, plan.wall);
  if (!span) return undefined;
  const at = clamp(alongOf(side, door), span);
  return { at, far: Math.abs(at - alongOf(side, door)) };
}

/**
 * The plan with its stairwells turned to their openings: an opening slid away from the landing, on the
 * same wall or another, turns the stairwell to have its landing behind it, and the openings of the
 * other storeys go to the same place. Every path that changes the plan goes through here
 * (`rebuiltByPlan`), so the tools handle that opening as any other. `before`: the plan it was, which
 * tells the opening taken to another wall when the stairwell need not turn for it.
 */
export function settledCores(plan: FloorPlan, before?: FloorPlan): FloorPlan {
  let next = plan;
  for (const core of shafts(plan)) {
    const model = core.stairs[0]!;
    const seat = (direction: Direction, hand: Stairs['hand']) => core.stairs.map(stairs => ({ stairs, direction, hand, ...seatedCage(core.rect, { ...stairs, direction, hand }, riseOf(plan, stairs)) }));
    const now = seat(model.direction, model.hand);
    if (!now.every(({ shape }) => holds(core.rect, shape))) continue;
    const doors = doorsOf(plan, core);
    const ok = (found: ReturnType<typeof nearest>) => found !== undefined && found.far < 0.13;
    const astray = doors.find(item => !ok(nearest(plan, core, now[0]!.shape, item)));
    const elsewhere = ({ door, side }: { door: Door; side: Side }) => { const was = before?.doors.find(item => item.id === door.id); const old = was && sideOf(core.rect, was); return old !== undefined && old !== side; };
    const led = astray ?? doors.find(elsewhere);
    let seats = now;
    const places = new Map<string, { x: number; z: number }>();
    const put = (side: Side, at: number) => (alongX(side) ? { x: at, z: side === 'north' ? core.rect.z : round(core.rect.z + core.rect.depth) } : { x: side === 'west' ? core.rect.x : round(core.rect.x + core.rect.width), z: at });
    if (astray) {
      // Another opening of that storey already gives onto the landing: the one added beside it does not turn the stairwell.
      const held = doors.some(item => item !== astray && storeyOf(item.door) === storeyOf(astray.door) && ok(nearest(plan, core, now[0]!.shape, item)));
      let best: { seats: typeof now; at: number; score: number } | undefined;
      for (const direction of held ? [model.direction] : DIRECTIONS) for (const hand of held ? [model.hand] : [undefined, 'right'] as const) {
        const made = seat(direction, hand);
        if (!made.every(({ shape }) => holds(core.rect, shape))) continue;
        const found = nearest(plan, core, made[0]!.shape, astray);
        if (!found) continue;
        // The nearest landing; of two as near, the one entered straight on, then the one that turns as before.
        const score = found.far + (INTO[direction] === astray.side ? 0 : 0.02) + (hand === model.hand ? 0 : 0.01);
        if (!best || score < best.score) best = { seats: made, at: found.at, score };
      }
      if (best) {
        seats = best.seats;
        places.set(astray.door.id, put(astray.side, best.at));
      }
    }
    const shape = seats[0]!.shape;
    const lead = led && (places.get(led.door.id) ?? (astray ? undefined : { x: led.door.x, z: led.door.z }));
    // Whether that storey has a room behind the same place: the opening goes there too, one place for every storey.
    const leads = (storey: number) => {
      if (!lead) return false;
      const [x, z] = [lead.x + (led.side === 'west' ? -0.2 : led.side === 'east' ? 0.2 : 0), lead.z + (led.side === 'north' ? -0.2 : led.side === 'south' ? 0.2 : 0)];
      return plan.rooms.some(room => storeyOf(room) === storey && [room, ...(room.parts ?? [])].some(part => x > part.x && x < part.x + part.width && z > part.z && z < part.z + part.depth));
    };
    for (const item of doors) {
      if (places.has(item.door.id)) continue;
      const found = nearest(plan, core, shape, item);
      if (lead && item !== led && item.side !== led.side && storeyOf(item.door) !== storeyOf(led.door) && leads(storeyOf(item.door))) places.set(item.door.id, lead);
      else if (found && (ok(found) || !lead)) { if (found.far > 1e-6) places.set(item.door.id, put(item.side, found.at)); }
      else if (lead && storeyOf(item.door) !== storeyOf(led.door)) places.set(item.door.id, lead);
    }
    const turned = new Map(seats.map(({ stairs, direction, hand, x, z }) => {
      const { hand: _was, ...rest } = stairs;
      void _was;
      return [stairs, { ...rest, direction, x, z, ...(hand === 'right' ? { hand } : {}) } as Stairs] as const;
    }));
    const moved = seats !== now || now.some(({ stairs, x, z }) => !same(stairs.x, x) || !same(stairs.z, z));
    if (!moved && !places.size) continue;
    next = { ...next, stairs: next.stairs.map(item => (moved ? turned.get(item) ?? item : item)), doors: next.doors.map(door => (places.has(door.id) ? { ...door, ...places.get(door.id)! } : door)) };
  }
  return next;
}

/**
 * Where an opening `width` wide dropped near a shaft's wall goes: off its corners (a shaft is narrow,
 * most of its walls is too near one). Undefined away from any shaft, or on a wall too short for it.
 */
export function offCorners(plan: FloorPlan, storey: number, [x, z]: readonly [number, number], width: number, reach: number): readonly [number, number] | undefined {
  for (const { rect, storeys } of shafts(plan)) {
    if (!storeys.has(storey)) continue;
    for (const side of SIDES) {
      const line = { west: rect.x, east: rect.x + rect.width, north: rect.z, south: rect.z + rect.depth }[side];
      const [low, size] = alongX(side) ? [rect.x, rect.width] : [rect.z, rect.depth];
      const [across, along] = alongX(side) ? [z, x] : [x, z];
      const gap = plan.wall + 0.01 + width / 2;
      if (Math.abs(across - line) > reach || along < low || along > low + size || size < 2 * gap) continue;
      const at = clamp(along, [round(low + gap), round(low + size - gap)]);
      return alongX(side) ? [at, line] : [line, at];
    }
  }
  return undefined;
}

/** The openings of a shaft that give onto its flights, not its landing, once settled: in words. */
export function coreDoorProblems(plan: FloorPlan): string[] {
  return shafts(plan).flatMap(core => {
    const model = core.stairs[0]!;
    const { shape } = seatedCage(core.rect, model, riseOf(plan, model));
    if (!holds(core.rect, shape)) return [];
    return doorsOf(plan, core).flatMap(item => {
      const found = nearest(plan, core, shape, item);
      return found && found.far < 0.13 ? [] : [`Cage d’escalier : l’ouverture de « ${storeyLabel(plan, storeyOf(item.door))} » tomberait sur les marches ; placez-la devant le palier, au même endroit qu’aux autres étages.`];
    });
  });
}

/** Where the way into a shaft is laid when nothing opens it yet: in the middle of its landing, on the side it is entered by. */
export function firstWay(rect: Rect, spec: Spec, rise = 2.76): { x: number; z: number; axis: 'x' | 'z'; width: number } {
  const { shape } = seatedCage(rect, spec, rise);
  const side = INTO[spec.direction];
  const front = shape.front!;
  const room = (alongX(side) ? front.width : front.depth) - CAGE.wall;
  const width = spec.steps === 'switchback' ? Math.min(0.9, round(room)) : alongX(side) ? front.width : front.depth;
  const middle = alongX(side) ? front.x + front.width / 2 : front.z + front.depth / 2;
  const at = clamp(round(middle), waySpan(rect, shape, side, width) ?? [middle, middle]);
  return { x: side === 'west' ? rect.x : side === 'east' ? round(rect.x + rect.width) : at, z: side === 'north' ? rect.z : side === 'south' ? round(rect.z + rect.depth) : at, axis: alongX(side) ? 'x' : 'z', width };
}
