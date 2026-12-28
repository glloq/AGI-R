// Level 1: how a room is given its own look on its walls, floor and ceiling (docs/183, « L'habillage »).
// Panels are thin boxes that nothing bumps into; lines, bands and lights are routes, drawn together.
import { createFormPiece, withFormChange } from '../../forms';
import type { Entity } from '../../room';
import type { ProceduralMaterialId } from '../../surface-materials';
import { box, flat, picture, RECTS, WALL, type Place, type Rect, type Way } from './commun';

type Finish = readonly [material: ProceduralMaterialId, tint: string];
type Side = 'north' | 'south' | 'east' | 'west';
/** Side of a point of a route: the normal of the surface it lies on. */
const NORMAL = { west: 1, east: 2, floor: 3, ceiling: 4, north: 5, south: 6 } as const;

/** Where the inner face of a wall of a room (of level 1, or any rectangle) stands, along its own axis. */
export function face(place: Place | Rect, side: Side): number {
  const [x, z, width, depth] = typeof place === 'string' ? RECTS[place] : place;
  return { west: x + WALL / 2, east: x + width - WALL / 2, north: z + WALL / 2, south: z + depth - WALL / 2 }[side];
}
const inward = (side: Side) => (side === 'west' || side === 'north' ? 1 : -1);

/** Cladding on a wall, from `from` to `to` along it and from `low` to `high`: under the signs, nothing bumps into it. */
export function cladding(id: string, label: string, place: Place | Rect, side: Side, [from, to]: readonly [number, number], [low, high]: readonly [number, number], [material, tint]: Finish, thick = 0.01): Entity {
  const at = face(place, side) + inward(side) * (thick / 2 - 0.004), along = (from + to) / 2, y = (low + high) / 2;
  const long = side === 'north' || side === 'south';
  return box(id, label, long ? [along, y, at] : [at, y, along], long ? [to - from, high - low, thick] : [thick, high - low, to - from], tint, { solid: false, surface: { material, tint } });
}
/** A covering laid on the floor. */
export const covering = (id: string, label: string, [x0, x1]: readonly [number, number], [z0, z1]: readonly [number, number], [material, tint]: Finish, y = 0.004): Entity =>
  box(id, label, [(x0 + x1) / 2, y / 2, (z0 + z1) / 2], [x1 - x0, y, z1 - z0], tint, { solid: false, surface: { material, tint } });

type Points = readonly (readonly [x: number, y: number, z: number, on?: number])[];
/** Points along a wall at one height. */
export function along(place: Place | Rect, side: Side, [from, to]: readonly [number, number], y: number): Points {
  const at = face(place, side);
  return side === 'north' || side === 'south' ? [[from, y, at], [to, y, at]] : [[at, y, from], [at, y, to]];
}
/** The same round the corners of a room: one run a wall, each from its first bound to its second. */
export const round = (place: Place | Rect, y: number, runs: readonly (readonly [side: Side, from: number, to: number])[]): Points =>
  runs.flatMap(([side, from, to]) => along(place, side, [from, to], y).map(([x, height, z]) => [x, height, z, NORMAL[side]] as const));
const laid = (points: Points, on: keyof typeof NORMAL) => points.map(([x, y, z, own]) => [x, y, z, own ?? NORMAL[on]]);
/** A band painted on a wall. */
export const band = (id: string, on: Side, points: Points, color: string, radius = 0.03, style?: 'dashes' | 'hazard' | 'arrows') =>
  ({ id, profile: 'barrier', kind: 'paint', color, radius, height: 0.03, solid: false, ...(style ? { style } : {}), points: laid(points, on) });
/** A strip of LEDs, or night lights every `spacing` metres: they glow and light nothing, so they cost no lamp. */
export const glow = (id: string, on: keyof typeof NORMAL, points: Points, color: 'white' | 'warm' | 'blue' | 'green' | 'red' | 'amber', radius = 0.012, spacing?: number) =>
  ({ id, profile: 'glow', kind: spacing ? 'dots' : 'strip', color, radius, ...(spacing ? { spacing } : {}), points: laid(points, on) });
/** A rail held off a wall. */
export const rail = (id: string, on: Side, points: Points, color: string) => ({ id, profile: 'barrier', kind: 'handrail', color, radius: 0.02, height: 1, solid: false, points: laid(points, on) });

/** A sign of the library on a wall or a thing: a shape, a bolt, a star. */
export const symbol = (id: string, label: string, name: string, at: readonly [number, number, number], way: Way, size: number, tint: string): Entity =>
  flat(id, label, at, way, [size, size], { content: 'symbol', symbol: name }, { color: tint });
/** The same on the floor. */
export const floorSymbol = (id: string, label: string, name: string, [x, y, z]: readonly [number, number, number], size: number, tint: string, yaw = 0): Entity =>
  ({ id, label, position: [x, y, z], size: [size, 0.01, size], color: tint, solid: false, ...(yaw ? { yaw } : {}),
    mechanism: { type: 'decal', facing: '+y', content: 'symbol', symbol: name, frame: 'none', clue: false, reveal: 'always' } } as Entity);
/** A cloth hung from the ceiling by two cables, read from both sides: `at` is the middle of the cloth, `ceiling` the height it hangs from. */
export const hung = (id: string, text: string, [x, y, z]: readonly [number, number, number], way: Way, [width, height]: readonly [number, number], ceiling: number, { background, color = '#ffffff' }: { readonly background: string; readonly color?: string }): Entity => {
  const cable = ceiling - y - height / 2, tall = height + cable, across = way === 'east' || way === 'west';
  const made = flat(id, `Bannière · ${text}`, [x, ceiling - tall / 2, z], way, [width, tall], { content: 'text', text, support: 'hanging', cable, textStyle: { font: 'condensed', bold: true, align: 'center', background } }, { color });
  return { ...made, size: across ? [0.03, tall, width] : [width, tall, 0.03] } as Entity;
};
/** A framed picture. */
export const framed = (id: string, label: string, artwork: string, at: readonly [number, number, number], way: Way, size: readonly [number, number], frame: 'wood' | 'metal' | 'thin' = 'wood'): Entity => {
  const made = picture(id, label, artwork, at, way, size);
  return { ...made, mechanism: { ...made.mechanism, frame } } as Entity;
};
/** A form of the library, painted smooth. */
export function form(id: string, label: string, shape: Parameters<typeof createFormPiece>[1], params: Record<string, number>, at: readonly [number, number, number], tint: string, extra: Partial<Entity> = {}): Entity {
  let made = createFormPiece({ entities: [] }, shape, at[0], at[2]);
  for (const [key, value] of Object.entries(params)) made = withFormChange(made, { param: [key, value] });
  return { ...made, id, label, position: [...at], color: tint, solid: false, surface: { material: 'plaster', tint }, ...extra } as Entity;
}

/** A door for show, flat against a wall (its inner face at `at`): a frame, a shut leaf, a plate that says why. Nothing opens it. */
export function mockDoor(id: string, size: 'human' | 'robot', text: string, side: Side, [x, z]: readonly [number, number],
  { width = size === 'human' ? 0.9 : 0.62, height = size === 'human' ? 2.1 : 0.72, model = size === 'human' ? 'swing-door' : 'rollup-door', color = size === 'human' ? '#6f8aa3' : '#d07a2c' } = {}): Entity[] {
  const long = side === 'north' || side === 'south', way: Way = ({ north: 'south', south: 'north', west: 'east', east: 'west' } as const)[side];
  const out = (depth: number) => (long ? [x, z + inward(side) * depth] : [x + inward(side) * depth, z]) as [number, number];
  const slab = (wide: number, tall: number, depth: number): [number, number, number] => (long ? [wide, tall, depth] : [depth, tall, wide]);
  const yaw = { north: 0, south: 2, west: 3, east: 1 }[side];
  const [fx, fz] = out(0.02), [lx, lz] = out(0.03), [sx, sz] = out(0.068);
  return [
    box(`decor-${id}-cadre`, 'Encadrement (porte de décor)', [fx, (height + 0.06) / 2, fz], slab(width + 0.14, height + 0.06, 0.05), '#46505a', { solid: false }),
    { id: `decor-${id}`, label: `Porte de décor · ${text.replaceAll('\n', ' ')}`, position: [lx, height / 2, lz], size: slab(width, height, 0.06), color, solid: false, yaw, model } as Entity,
    flat(`decor-${id}-nom`, `Panneau · ${text.replaceAll('\n', ' ')}`, [sx, size === 'human' ? 1.5 : height * 0.62, sz], way, size === 'human' ? [0.6, 0.24] : [0.46, 0.2],
      { content: 'text', text, textStyle: { font: 'condensed', bold: true, align: 'center', background: '#22262a' } }, { color: '#ffd84d' }),
  ];
}
