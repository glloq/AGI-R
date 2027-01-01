import type { Entity } from './room';

/**
 * What a slanted piece of a duct stops (CONDUITS-31, greg 2027-01-01 « j'ai la place pour passer
 * dessous mais la collision m'en empêche, pareil au-dessus »). The engine only collides upright
 * boxes: a wall or a slab that climbs is a row of short ones along its slope, never one box from
 * its lowest point to its highest. Made from the shape as drawn, at each start: nothing is saved.
 */

type Slanted = Pick<Entity, 'position' | 'size' | 'shear'>;
type Knots = readonly (readonly [number, number])[];

/** Longest slice along the slope (m), and how many a piece may have. */
const SLICE = { run: 0.12, most: 40 } as const;
/** A slice stands at most this much over its lower end (m): less than a step of R-01, which drives over it on the roof. */
const SLICE_RISE = 0.06;
/** Thickness of what closes a slope from below (m): under the plate that carries R-01 inside. */
const SLAB = 0.02;
/** How far a duct's wall goes on each side of its roof (m). */
const WALL = 0.05;

/** The underside and the top of a slanted box, from one end (0) to the other (1), in world heights. */
function outline({ position, size, shear }: Slanted) {
  const { rise, top = rise, bends } = shear!;
  const line = (start: number, climb: number, turns: Knots = []) => {
    const knots: Knots = [[0, 0], ...turns, [1, 1]];
    const at = (along: number) => {
      const next = Math.max(1, knots.findIndex(knot => knot[0] >= along - 1e-9));
      const [from, to] = [knots[next - 1]!, knots[next]!];
      return start + climb * (from[1] + (to[1] - from[1]) * (along - from[0]) / Math.max(1e-9, to[0] - from[0]));
    };
    return { at, cuts: knots.map(knot => knot[0]) };
  };
  const [low, high] = [position[1] - size[1] / 2, position[1] + size[1] / 2];
  return { under: line(low + Math.max(0, -rise), rise, bends?.bottom), over: line(high - Math.max(0, top), top, bends?.top) };
}

const axisOf = (entity: Slanted) => (entity.shear!.axis === 'x' ? 0 : 2);

/** The part of a piece between two places along it, from `low` to `high`. */
function part<T extends Slanted>(entity: T, from: number, to: number, low: number, high: number) {
  const axis = axisOf(entity);
  const position = [...entity.position] as [number, number, number];
  const size = [...entity.size] as [number, number, number];
  position[axis] = entity.position[axis] + ((from + to) / 2 - 0.5) * entity.size[axis];
  size[axis] = (to - from) * entity.size[axis];
  position[1] = (low + high) / 2;
  size[1] = high - low;
  return { position, size };
}

/** The boxes that follow a slanted box; `slab`: what closes it from below only. */
export function slantSlices(entity: Slanted, slab = false) {
  const { under, over } = outline(entity);
  const cuts = [...new Set([...under.cuts, ...over.cuts])].sort((a, b) => a - b);
  const length = entity.size[axisOf(entity)];
  return cuts.slice(1).flatMap((to, index) => {
    const from = cuts[index]!;
    // A steep one is cut shorter: its steps stay low.
    const count = Math.max(1, Math.min(SLICE.most, Math.ceil(Math.max((to - from) * length / SLICE.run, Math.abs(under.at(to) - under.at(from)) / 0.12) - 1e-6)));
    return Array.from({ length: count }, (_, step) => {
      const [a, b] = [from + (to - from) * step / count, from + (to - from) * (step + 1) / count];
      const low = Math.min(under.at(a), under.at(b));
      const [one, two] = [over.at(a), over.at(b)];
      return part(entity, a, b, low, slab ? low + SLAB : Math.max(low + SLAB, Math.min(Math.max(one, two), Math.min(one, two) + SLICE_RISE)));
    });
  });
}

/** A sloping roof of a duct, drawn by the plan: no solid, R-01 inside is carried by the slope under it. */
export const isSlantRoof = (entity: Pick<Entity, 'shear' | 'solid' | 'structure' | 'shape'>) => entity.shear !== undefined && !entity.solid && !entity.shape && entity.structure === 'wall';
/** The slab that closes a sloping duct from below. */
export const isSlantSlab = (entity: Pick<Entity, 'shear' | 'solid' | 'structure' | 'shape'>) => entity.shear !== undefined && !entity.solid && !entity.shape && entity.structure === 'floor';

/**
 * The top of a sloping roof, its walls included, for R-01 on it: a ramp along each straight part,
 * a flat box where it is level. Too steep to climb, it slips, as the slope inside does.
 */
export function roofGround(entity: Entity): Entity[] {
  const { over } = outline(entity);
  const axis = axisOf(entity), across = axis === 0 ? 2 : 0;
  return over.cuts.slice(1).map((to, index) => {
    const from = over.cuts[index]!;
    const [a, b] = [over.at(from), over.at(to)];
    const climb = Math.abs(b - a);
    const level = climb < 1e-3;
    const box = part(entity, from, to, level ? a - WALL : Math.min(a, b), Math.max(a, b));
    box.size[across] += 2 * WALL;
    const { shear: _shear, surface: _surface, colliders: _colliders, castShadow: _shadow, ...rest } = entity;
    void _shear; void _surface; void _colliders; void _shadow;
    return {
      ...rest, ...box, id: `${entity.id}#top-${index}`, structure: 'floor',
      ...(level ? { solid: true } : { solid: false, shape: 'ramp', slope: `${b > a ? '+' : '-'}${entity.shear!.axis}`, open: true, ...(climb > box.size[axis] * 0.601 ? { physics: { material: 'oily' } } : {}) }),
    } as Entity;
  });
}
