import type { Entity } from './room';
import type { Flight } from './floor-plan-stair-trims';

/*
 * Walls that stand under a flight of stairs open underneath (greg 2027-01-01, docs/255): their top
 * follows the slope of its underside instead of stopping in steps (holes) or going through it.
 */

/** Thickness under the nosing line of an open flight: the engine's `OPEN_UNDERSIDE` (runtime/terrain.ts, a test keeps them equal). */
export const FLIGHT_UNDERSIDE = 0.12;
/** How far the top of a wall goes into the flight: no light between them. */
const LAP = 0.01;
/** The tallest rise of one slanted piece (`shear` stops at 4 m). */
const PIECE_RISE = 3.9;
const EPS = 1e-4;

const round = (value: number) => Math.round(value * 10000) / 10000;

/** Height of the underside of the flight over its storey's floor, `distance` from its foot. */
export const underside = ({ rise, run }: Pick<Flight, 'rise' | 'run'>, distance: number) => Math.max(0, distance / run * rise - FLIGHT_UNDERSIDE);
/** How far from the foot the underside reaches a height. */
export const undersideReach = ({ rise, run }: Pick<Flight, 'rise' | 'run'>, height: number) => (height + FLIGHT_UNDERSIDE) / rise * run;

type Placed = Pick<Entity, 'position' | 'size'> & { shear?: NonNullable<Entity['shear']> };

/**
 * What stands of a wall along the flight between two distances from its foot, from `low` to `high`
 * (over the storey's floor; no limit when absent) and never over the underside: a triangle or a trapezoid, then a plain
 * box where the underside is over `high`. `across`: the wall's place and thickness across the flight.
 */
export function wallAlong(flight: Flight, across: { readonly at: number; readonly thick: number }, from: number, to: number, low: number, high = Infinity): Placed[] {
  const { rect, alongX, sign, bottom } = flight;
  const foot = alongX ? (sign > 0 ? rect.x : rect.x + rect.width) : (sign > 0 ? rect.z : rect.z + rect.depth);
  const top = (distance: number) => Math.min(high, underside(flight, distance) + LAP);
  const placed = (a: number, b: number): Placed => {
    const [start, end] = [top(a), top(b)];
    const along = round(foot + sign * (a + b) / 2);
    const [length, tall, rise] = [round(b - a), round(end - low), round(sign * (end - start))];
    const y = round(bottom + low + tall / 2);
    return {
      position: alongX ? [along, y, across.at] : [across.at, y, along],
      size: alongX ? [length, tall, across.thick] : [across.thick, tall, length],
      ...(Math.abs(rise) > EPS ? { shear: { axis: alongX ? 'x' as const : 'z' as const, rise: 0, top: rise } } : {}),
    };
  };
  const start = Math.max(from, undersideReach(flight, low - LAP));
  const bend = Math.min(to, Math.max(start, undersideReach(flight, high - LAP)));
  const pieces: Placed[] = [];
  const count = Math.max(1, Math.ceil((top(bend) - top(start)) / PIECE_RISE));
  for (let k = 0; k < count; k++) {
    const [a, b] = [start + (bend - start) * k / count, start + (bend - start) * (k + 1) / count];
    if (b - a > 0.01) pieces.push(placed(a, b));
  }
  if (to - bend > 0.01 && bend >= start) pieces.push(placed(bend, to));
  return pieces;
}

/** A wall of the plan: a room's, an interior one, or what stands over an opening. */
const PLAN_WALL = /^plan-(?:wall|partition|lintel)-/;

/**
 * The walls of the plan that stand under an open flight, cut to its underside: those whose middle is
 * in it (a wall along its side, shared with the next room or closing the stairwell, stays whole).
 */
export function wallsUnderFlight(flight: Flight, entities: readonly Entity[]): Entity[] {
  const { rect, alongX, sign, bottom, rise, run } = flight;
  const along = alongX ? 0 : 2;
  const [near, far] = alongX ? [rect.x, rect.x + rect.width] : [rect.z, rect.z + rect.depth];
  const [side0, side1] = alongX ? [rect.z, rect.z + rect.depth] : [rect.x, rect.x + rect.width];
  const used = new Set(entities.map(entity => entity.id));
  /** The next name of a piece: another number of its wall (a wall of the plan keeps the form of its name). */
  const nameOf = (id: string) => {
    const parts = /^(plan-(?:wall-|partition-.+-))(\d+)(-e\d+)?$/.exec(id);
    for (let number = parts ? Number(parts[2]) + 1 : 2; ; number++) {
      const name = parts ? `${parts[1]}${number}${parts[3] ?? ''}` : `${id}-p${number}`;
      if (used.has(name)) continue;
      used.add(name);
      return name;
    }
  };
  return entities.flatMap(entity => {
    if (!PLAN_WALL.test(entity.id) || (entity.structure !== 'wall' && entity.structure !== 'lintel') || entity.colliders || entity.shear) return [entity];
    const [position, size] = [entity.position, entity.size];
    const [low, high] = [position[1] - size[1] / 2 - bottom, position[1] + size[1] / 2 - bottom];
    if (low > rise - 0.01 || high < 0.01) return [entity];
    const [a0, a1] = [position[along] - size[along] / 2, position[along] + size[along] / 2];
    const other = 2 - along;
    const [c0, c1] = [position[other]! - size[other]! / 2, position[other]! + size[other]! / 2];
    const lengthwise = size[along] >= size[other]!;
    const pieces: Placed[] = [];
    if (lengthwise) {
      if (position[other]! < side0 + 0.01 || position[other]! > side1 - 0.01) return [entity];
      // Where the underside is over it, the wall stands whole, in one piece with what goes on past the flight.
      const clear = Math.min(run, undersideReach(flight, high - LAP));
      const [from, to] = [Math.max(a0, sign > 0 ? near : far - clear), Math.min(a1, sign > 0 ? near + clear : far)];
      if (to - from < 0.02) return [entity];
      const box = (start: number, end: number): Placed => {
        const [at, span] = [[...position] as [number, number, number], [...size] as [number, number, number]];
        at[along] = (start + end) / 2;
        span[along] = end - start;
        return { position: at, size: span };
      };
      if (from - a0 > 0.005) pieces.push(box(a0, from));
      const [d0, d1] = sign > 0 ? [from - near, to - near] : [far - to, far - from];
      pieces.push(...wallAlong(flight, { at: position[other]!, thick: size[other]! }, d0, d1, low, high));
      if (a1 - to > 0.005) pieces.push(box(to, a1));
    } else {
      const middle = sign > 0 ? position[along] - near : far - position[along];
      if (middle < 0.01 || middle > run - 0.01) return [entity];
      const [from, to] = [Math.max(c0, side0), Math.min(c1, side1)];
      if (to - from < 0.02) return [entity];
      // Its flat top at the underside over its face towards the top: the other face goes a little into the flight.
      const top = Math.min(high, underside(flight, Math.min(run, middle + size[along] / 2)));
      const box = (start: number, end: number, tall: number): Placed => {
        const [at, span] = [[...position] as [number, number, number], [...size] as [number, number, number]];
        at[other] = (start + end) / 2;
        span[other] = end - start;
        at[1] = bottom + (low + tall) / 2;
        span[1] = tall - low;
        return { position: at, size: span };
      };
      if (high - top < EPS) return [entity];
      if (from - c0 > 0.005) pieces.push(box(c0, from, high));
      if (top - low > 0.02) pieces.push(box(from, to, top));
      if (c1 - to > 0.005) pieces.push(box(to, c1, high));
    }
    return pieces.map((piece, index) => ({ ...entity, id: index ? nameOf(entity.id) : entity.id, ...piece }) as Entity);
  });
}
