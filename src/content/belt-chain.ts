/**
 * Floor belts laid by points (lot PF-6, docs/92): a belt goes on from its end towards a side,
 * as a new straight piece tied to it (`parent`), turning at right angles like a real conveyor
 * line. Each piece is a plain conveyor (the engine carries R-01 along each); at a corner the new
 * piece covers the end of the previous one, so R-01 is carried round it.
 */
import { withBeltStyle, type BeltStyle } from './conveyor-look';
import type { Entity, Room } from './room';
import { RAMP_SIDES, type RampSide } from './platform-ramps';

type Conveyor = Extract<NonNullable<Entity['mechanism']>, { type: 'conveyor' }>;
const round = (value: number) => Math.round(value * 1000) / 1000;

/** A belt laid on the floor (the « Tapis roulant » of Plateformes): a thin conveyor, or a sloped piece of its line (answer 704). */
export const isFloorBelt = (entity: Entity) => entity.mechanism?.type === 'conveyor'
  && ((!entity.shape && entity.size[1] <= 0.12) || (entity.shape === 'ramp' && entity.slope !== undefined && entity.parent !== undefined));

/** Thickness of a flat piece of belt (the « Tapis roulant » of the catalogue). */
const BELT = 0.06;
/** Rise per metre of a sloped piece of belt (answer 704), within the belts' limit (60 cm per metre). */
export const BELT_SLOPE = 0.3;
/** How far a sloped piece starts over the flat piece before it (R-01's radius and a little). */
const SLOPE_LAP = 0.25;

/** Height of the surface where a piece of belt ends (where the next one starts). */
export function endTop(belt: Entity) {
  const top = belt.position[1] + belt.size[1] / 2;
  if (belt.shape !== 'ramp') return top;
  const { axis, sign } = flowOf(belt);
  const rising = belt.slope === `${sign > 0 ? '+' : '-'}${axis === 0 ? 'x' : 'z'}`;
  return rising ? top : top - belt.size[1];
}

/** The way a belt carries: its axis and sign (+1 towards +x or +z). */
export function flowOf(belt: Entity): { axis: 0 | 2; sign: 1 | -1 } {
  const mechanism = belt.mechanism as Conveyor;
  return { axis: mechanism.axis === 'x' ? 0 : 2, sign: mechanism.speed < 0 ? -1 : 1 };
}

/** The side a belt flows towards. */
export function sideOfFlow(belt: Entity): RampSide {
  const { axis, sign } = flowOf(belt);
  return (Object.keys(RAMP_SIDES) as RampSide[]).find(side => RAMP_SIDES[side].axis === axis && RAMP_SIDES[side].sign === sign)!;
}

/** Every piece of the line a belt belongs to, from its first piece to its last. */
export function beltLine(room: Pick<Room, 'entities'>, belt: Entity): Entity[] {
  const byId = new Map(room.entities.map(entity => [entity.id, entity]));
  let first = belt;
  for (let depth = 0; depth < 64; depth++) {
    const parent = first.parent ? byId.get(first.parent) : undefined;
    if (!parent || !isFloorBelt(parent)) break;
    first = parent;
  }
  const line = [first];
  for (let depth = 0; depth < 64; depth++) {
    const last = line[line.length - 1]!;
    const next = room.entities.find(entity => entity.parent === last.id && isFloorBelt(entity));
    if (!next) break;
    line.push(next);
  }
  return line;
}

function freeId(room: Pick<Room, 'entities'>, prefix: string) {
  let serial = 1;
  while (room.entities.some(entity => entity.id === `${prefix}-${serial}`)) serial++;
  return `${prefix}-${serial}`;
}

/** What a piece laid after `belt` obeys (TAPIS-4): the belt it obeys, or `belt` itself when it starts the line. */
function leadAfter(room: Pick<Room, 'entities'>, belt: Entity): { lead?: string } {
  const lead = (belt.mechanism as Conveyor).lead ?? (beltLine(room, belt)[0] === belt ? belt.id : undefined);
  return lead === undefined ? {} : { lead };
}

/**
 * The next piece after `belt`, `length` long, towards `side` (straight on or a quarter turn;
 * never back). Same width, height, speed and look.
 */
export function extendBelt(room: Pick<Room, 'entities'>, belt: Entity, side: RampSide, length = 1.5, climb: 'up' | 'down' | undefined = undefined): Entity | undefined {
  const flow = flowOf(belt);
  const to = RAMP_SIDES[side];
  if (to.axis === flow.axis && to.sign !== flow.sign) return undefined;
  // Sloped pieces and what follows them go straight on (a turn on a slope is no belt).
  if ((climb || belt.shape === 'ramp') && to.axis !== flow.axis) return undefined;
  if (climb) return slopedPiece(room, belt, length, climb);
  const mechanism = belt.mechanism as Conveyor;
  const across = flow.axis === 0 ? 2 : 0;
  const width = belt.size[across];
  const end = belt.position[flow.axis] + flow.sign * belt.size[flow.axis] / 2;
  const size: [number, number, number] = [0, belt.size[1], 0];
  const position: [number, number, number] = [0, belt.position[1], 0];
  if (to.axis === flow.axis) {
    // Straight on: from the end, the same line.
    size[to.axis] = round(length);
    size[across] = width;
    position[to.axis] = round(end + to.sign * length / 2);
    position[across] = belt.position[across];
  } else {
    // A quarter turn: the new piece covers the last square of the previous one.
    size[to.axis] = round(length + width);
    size[flow.axis] = width;
    position[flow.axis] = round(end - flow.sign * width / 2);
    position[to.axis] = round(belt.position[to.axis] - to.sign * width / 2 + to.sign * (length + width) / 2);
  }
  const speed = Math.abs(mechanism.speed);
  // After a slope, a flat piece at the height the slope ends.
  if (belt.shape === 'ramp') {
    size[1] = BELT;
    position[1] = round(endTop(belt) - BELT / 2);
  }
  const { shape: _shape, slope: _slope, ...flat } = belt;
  void _shape; void _slope;
  return {
    ...flat, id: freeId(room, 'tapis'), label: belt.label, position, size, parent: belt.id, solid: true,
    mechanism: { ...mechanism, ...leadAfter(room, belt), axis: to.axis === 0 ? 'x' : 'z', speed: round(to.sign * speed) },
  } as Entity;
}

/** A sloped piece straight on from `belt`, rising or going down `BELT_SLOPE` per metre (answer 704). */
function slopedPiece(room: Pick<Room, 'entities'>, belt: Entity, length: number, climb: 'up' | 'down'): Entity | undefined {
  const { axis, sign } = flowOf(belt);
  const across = axis === 0 ? 2 : 0;
  const start = endTop(belt);
  const rise = round((length + (belt.shape === 'ramp' ? 0 : Math.min(SLOPE_LAP, belt.size[flowOf(belt).axis] / 2))) * BELT_SLOPE);
  const bottom = climb === 'up' ? start : start - rise;
  if (bottom < -1e-6) return undefined;
  // It starts a little over the end of the previous piece: R-01, lifted by the slope's foot,
  // is already over the sloped piece when it leaves the flat one.
  const lap = belt.shape === 'ramp' ? 0 : Math.min(SLOPE_LAP, belt.size[axis] / 2);
  const end = belt.position[axis] + sign * belt.size[axis] / 2 - sign * lap;
  const size: [number, number, number] = [0, rise, 0];
  size[axis] = round(length + lap);
  size[across] = belt.size[across];
  const position: [number, number, number] = [0, round(bottom + rise / 2), 0];
  position[axis] = round(end + sign * (length + lap) / 2);
  position[across] = belt.position[across];
  const towards = (climb === 'up' ? sign : -sign) > 0 ? '+' : '-';
  return {
    ...belt, id: freeId(room, 'tapis'), position, size, parent: belt.id, solid: false, shape: 'ramp', slope: `${towards}${axis === 0 ? 'x' : 'z'}`,
    mechanism: { ...(belt.mechanism as Conveyor), ...leadAfter(room, belt) },
  } as Entity;
}

/** The whole line in another design (lot TAPIS-2). */
export function withLineStyle(room: Room, belt: Entity, change: BeltStyle): Room {
  const ids = new Set(beltLine(room, belt).map(item => item.id));
  return { ...room, entities: room.entities.map(entity => (ids.has(entity.id) ? { ...entity, mechanism: withBeltStyle(entity.mechanism as Conveyor, change) } as Entity : entity)) };
}

/** The whole line at a new speed (its direction kept), or running the other way (`reverse`). */
export function withLineSpeed(room: Room, belt: Entity, change: { speed?: number; reverse?: boolean }): Room {
  const ids = new Set(beltLine(room, belt).map(item => item.id));
  return {
    ...room, entities: room.entities.map(entity => {
      if (!ids.has(entity.id)) return entity;
      const mechanism = entity.mechanism as Conveyor;
      const sign = (mechanism.speed < 0 ? -1 : 1) * (change.reverse ? -1 : 1);
      return { ...entity, mechanism: { ...mechanism, speed: round(sign * (change.speed ?? Math.abs(mechanism.speed))) } } as Entity;
    }),
  };
}
