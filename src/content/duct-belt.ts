/**
 * A conveyor belt along a duct's floor (lot TAPIS-37, note 37 of greg, docs/122): « un conduit à
 * tapis roulant qui monte, descend et tourne avec un virage relevé ». Pure; floor-plan-ducts.ts
 * calls it with what it knows of the duct (no import cycle).
 *
 * - On each flat piece of a side, a thin belt (a conveyor of the engine) lies on its floor.
 * - On a climb the duct's own ramp or stairs carry the belt (they become the conveyor).
 * - At a corner both belts cover the corner square, so R-01 is carried round it (like the belts
 *   of Plateformes, PF-6); their tops differ by 4 mm so the chevrons never flicker.
 * - The turn is banked (« virage relevé »): along the two outer walls of the corner square, a
 *   strip of floor rises towards the wall. R-01, thrown outwards by the belt, rides up on it and
 *   comes round. Two small ramps a corner: no new mesh, no shader.
 */
import { subtractAll, type Point, type Rect } from './plan-rects';
import { ductName } from './duct-name';
import type { Entity } from './room';
import type { BeltLook } from './conveyor-look';

const EPS = 1e-6;
const round = (value: number) => Math.round(value * 1000) / 1000;

/** Speeds offered in the duct tool (m/s); the sign of `ducts[].belt` is the way it runs. */
export const DUCT_BELT_SPEEDS = { slow: 0.5, normal: 0.8, fast: 1.4 } as const;
/** Thickness of a belt (m): one side 12 mm, the next 16 mm (their corner never flickers). */
export const DUCT_BELT_THICK = [0.012, 0.016] as const;
/** The banked strip of a turn: how far from the wall it starts (m) and how high it rises there. */
export const DUCT_BANK = { depth: 0.2, rise: 0.05 } as const;
/** Colour of the belt's frame (what shows round the chevrons). */
const FRAME = '#3a4146';

type Side = { readonly from: Point; readonly to: Point; readonly axis: 'x' | 'z' };

export interface BeltClimb { readonly rect: Rect }

/** What the duct tells about itself (floor-plan-ducts.ts). */
export interface DuctBeltInput {
  readonly id: string;
  /** m/s along the duct: positive from its first point to its last. */
  readonly speed: number;
  /** Speed of each side without a sign (lot CONDUITS-9); a side past it runs at `speed`. */
  readonly sideSpeeds?: readonly number[] | undefined;
  /** Design of the belt (lot TAPIS-2; absent: chevrons). */
  readonly look?: BeltLook | undefined;
  readonly sides: readonly Side[];
  /** Half the inside width. */
  readonly half: number;
  /** Where side `index` climbs, if it does. */
  readonly climb: (index: number) => BeltClimb | undefined;
  /** Height of the inside floor along side `index` at `along`, off its climb. */
  readonly level: (index: number, along: number) => number;
  /** Height of the floor's top over that level (the metal plate of a duct on the ground). */
  readonly plate: (level: number) => number;
  /** Where no belt lies: holes, a way out by stairs, another duct's inside at a junction. */
  readonly cuts: readonly Rect[];
}

const sign = (side: Side) => Math.sign(side.axis === 'x' ? side.to[0] - side.from[0] : side.to[1] - side.from[1]) as 1 | -1;
const turns = (sides: readonly Side[], a: number, b: number) => a >= 0 && b < sides.length && sides[a]!.axis !== sides[b]!.axis;

/** Way a belt carries along side `index` (+1 towards +x or +z). */
export const beltWay = (sides: readonly Side[], index: number, speed: number) => (sign(sides[index]!) * (speed < 0 ? -1 : 1)) as 1 | -1;

/** The inside of a side, the corner squares at both its bends included. */
function insideOf(sides: readonly Side[], index: number, half: number): Rect {
  const side = sides[index]!;
  const way = sign(side);
  const [a, b] = side.axis === 'x' ? [side.from[0], side.to[0]] : [side.from[1], side.to[1]];
  const across = side.axis === 'x' ? side.from[1] : side.from[0];
  const start = turns(sides, index - 1, index) ? a - way * half : a;
  const end = turns(sides, index, index + 1) ? b + way * half : b;
  const [low, high] = [Math.min(start, end), Math.max(start, end)];
  return side.axis === 'x'
    ? { x: round(low), z: round(across - half), width: round(high - low), depth: round(half * 2) }
    : { x: round(across - half), z: round(low), width: round(half * 2), depth: round(high - low) };
}

/** The belts, and the banked strips of its turns. */
export function ductBeltEntities(input: DuctBeltInput): Entity[] {
  const { id, speed, sides, half } = input;
  if (Math.abs(speed) < 0.05 || !sides.length) return [];
  const entities: Entity[] = [];
  let count = 0;
  const speedOf = (index: number) => input.sideSpeeds?.[index] ?? Math.abs(speed);
  sides.forEach((side, index) => {
    const axis = side.axis;
    const way = beltWay(sides, index, speed);
    // A side without belt (lot CONDUITS-9): its plain floor.
    if (speedOf(index) < 0.05) return;
    const thick = DUCT_BELT_THICK[index % 2]!;
    const climb = input.climb(index);
    const pieces = subtractAll([insideOf(sides, index, half)], [...input.cuts, ...(climb ? [climb.rect] : [])]);
    for (const rect of pieces) {
      const length = axis === 'x' ? rect.width : rect.depth;
      if (length < 0.05) continue;
      const middle = axis === 'x' ? rect.x + rect.width / 2 : rect.z + rect.depth / 2;
      const level = input.level(index, middle);
      const base = round(level + input.plate(level));
      entities.push({
        id: `plan-duct-${id}-belt-${++count}`, label: `Tapis roulant · conduit ${ductName(id)}`, structure: 'floor', solid: true, color: FRAME,
        position: [round(rect.x + rect.width / 2), round(base + thick / 2), round(rect.z + rect.depth / 2)], size: [rect.width, thick, rect.depth],
        mechanism: { type: 'conveyor', axis, speed: round(way * speedOf(index)), acceleration: 2, on: true, ...(input.look ? { look: input.look } : {}) },
      } as Entity);
    }
  });
  // Banked turns: at each corner, a strip rising towards the wall R-01 is carried into (ahead of
  // the side it comes from) and towards the outer wall behind the side it leaves by.
  let bank = 0;
  for (let index = 0; index + 1 < sides.length; index++) {
    if (!turns(sides, index, index + 1) || speedOf(index) < 0.05 || speedOf(index + 1) < 0.05) continue;
    const [inSide, outSide] = speed > 0 ? [sides[index]!, sides[index + 1]!] : [sides[index + 1]!, sides[index]!];
    const corner = sides[index]!.to;
    const comeWay = beltWay(sides, speed > 0 ? index : index + 1, speed);
    const goWay = beltWay(sides, speed > 0 ? index + 1 : index, speed);
    const level = input.level(index, sides[index]!.axis === 'x' ? corner[0] : corner[1]);
    const base = round(level + input.plate(level) + DUCT_BELT_THICK[1]);
    const strip = (along: 'x' | 'z', towards: 1 | -1, outside: 1 | -1) => {
      // A strip against the wall across `along`, on the `towards` side of the corner, rising to it;
      // only on the outer half of the square (`outside`), so that the turn hugs the outer corner
      // and R-01 coming up the side is on its belt before it meets the bank.
      const centre = along === 'x' ? corner[0] : corner[1];
      const across = along === 'x' ? 2 : 0;
      const middle = (along === 'x' ? corner[1] : corner[0]) + outside * half / 2;
      const position: [number, number, number] = [0, round(base + DUCT_BANK.rise / 2), 0];
      const size: [number, number, number] = [0, DUCT_BANK.rise, 0];
      position[along === 'x' ? 0 : 2] = round(centre + towards * (half - DUCT_BANK.depth / 2));
      position[across] = round(middle);
      size[along === 'x' ? 0 : 2] = DUCT_BANK.depth;
      size[across] = round(half);
      entities.push({
        id: `plan-duct-${id}-bank-${++bank}`, label: `Virage relevé · conduit ${ductName(id)}`, structure: 'floor', solid: false, shape: 'ramp',
        slope: `${towards > 0 ? '+' : '-'}${along}`, color: FRAME, position, size,
      } as Entity);
    };
    // Ahead of the way in: the wall it would run into, towards the outer corner.
    strip(inSide.axis, comeWay, (-goWay) as 1 | -1);
    // Behind the way out: the outer wall of the side it came from, towards the outer corner.
    strip(outSide.axis, (-goWay) as 1 | -1, comeWay);
  }
  return entities;
}

/** The conveyor a climb's ramp or stairs carry (the belt goes up or down with them). */
export function climbConveyor(sides: readonly Side[], index: number, speed: number, look?: BeltLook) {
  if (Math.abs(speed) < 0.05) return undefined;
  return { type: 'conveyor' as const, axis: sides[index]!.axis, speed: round(beltWay(sides, index, speed) * Math.abs(speed)), acceleration: 2, on: true, ...(look ? { look } : {}) };
}

/** Speed of a duct's belt on side `index` (lot CONDUITS-9), signed like `belt`: its side's own, or `belt`'s. */
export const sideBelt = (duct: { readonly belt?: number | undefined; readonly beltSides?: readonly number[] | undefined }, index: number) =>
  Math.sign(duct.belt ?? 0) * (duct.beltSides?.[index] ?? Math.abs(duct.belt ?? 0));

/** Whether a duct carries a belt. */
export const hasBelt = (duct: { readonly belt?: number | undefined }) => Math.abs(duct.belt ?? 0) >= 0.05 - EPS;
