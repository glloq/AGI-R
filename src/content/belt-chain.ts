/**
 * Floor belts laid by points (lot PF-6, docs/92): a belt goes on from its end towards a side,
 * as a new straight piece tied to it (`parent`), turning at right angles like a real conveyor
 * line. Each piece is a plain conveyor (the engine carries R-01 along each); at a corner the new
 * piece covers the end of the previous one, so R-01 is carried round it.
 */
import type { Entity, Room } from './room';
import { RAMP_SIDES, type RampSide } from './platform-ramps';

type Conveyor = Extract<NonNullable<Entity['mechanism']>, { type: 'conveyor' }>;
const round = (value: number) => Math.round(value * 1000) / 1000;

/** A belt laid on the floor (the « Tapis roulant » of Plateformes): a thin conveyor. */
export const isFloorBelt = (entity: Entity) => entity.mechanism?.type === 'conveyor' && !entity.shape && entity.size[1] <= 0.12;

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

/**
 * The next piece after `belt`, `length` long, towards `side` (straight on or a quarter turn;
 * never back). Same width, height, speed and look.
 */
export function extendBelt(room: Pick<Room, 'entities'>, belt: Entity, side: RampSide, length = 1.5): Entity | undefined {
  const flow = flowOf(belt);
  const to = RAMP_SIDES[side];
  if (to.axis === flow.axis && to.sign !== flow.sign) return undefined;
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
  return {
    ...belt, id: freeId(room, 'tapis'), label: belt.label, position, size, parent: belt.id,
    mechanism: { ...mechanism, axis: to.axis === 0 ? 'x' : 'z', speed: round(to.sign * speed) },
  } as Entity;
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
