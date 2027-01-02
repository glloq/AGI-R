import type { Entity, RouteData } from '../content/room';
import { isWear, type FloorLine } from '../content/route-schema';
import { wearStrip } from './floor-wear';
import { wornPaths, type WornPath } from './floor-wear-joints';
import { layerAt, WEAR_LAYERS, WearCells, weldCells } from './floor-wear-cells';
import type * as terrain from '../runtime/terrain';

/**
 * The robot's ground rules (`runtime/terrain.ts`), handed in by the caller: the view, which has
 * them already. Imported here, they would leave the game's first download for a chunk of their
 * own, shared with this module loaded on demand (measured: +0.2 kB gz).
 */
export type GroundRules = Pick<typeof terrain, 'BASE_FLOOR' | 'STEP_HEIGHT' | 'isSlope' | 'stairSteps' | 'surfaceUnder'>;

/**
 * Floor lines (v55, docs/54, ADR 0129): flat bands of colour generated from the points of a route,
 * without Three.js (tested in Node). Every shape of a style (band, dash, stripe, arrow) is a convex
 * polygon in the frame of the path — `s` along it, `o` across it (m) — mapped onto the
 * ground through mitred corners. The ground under the path is cut where its support changes (a
 * ramp, a tread of stairs, a low step); each piece is a plane, and a change of height becomes a
 * vertical band on the riser. Everything is computed once when a room is built: no texture, no
 * per-frame work, one mesh for every line of the level.
 */

type P2 = readonly [number, number];

/** Height of a line above the surface it is painted on (m), besides the material's depth offset. */
export const LINE_LIFT = 0.002;
/** Dashes and gaps (m), stretched so that a dashed line starts and ends with a dash. */
export const DASH = 0.3;
export const GAP = 0.2;
/** Width of a hazard stripe along the line (m), at 45°. */
export const STRIPE = 0.2;
/** Distance between two arrows along a line (m). */
export const ARROW_SPACING = 2;
/** Sharpest corner mitred in full; sharper ones are clamped (the band thins at a hairpin). */
const MITER_LIMIT = 4;

/** sRGB colours of the palette (docs/54 § 5.2) and of the black hazard stripes. */
export const ROUTE_HEX = {
  yellow: '#f2c230', white: '#e6e6df', red: '#d23a2e', green: '#2fa65a', blue: '#2f74d0', orange: '#ee7a22', black: '#1d1d1d',
} as const;
/** What a wear looks like where only one colour can be shown (lists, plan). */
export const WEAR_HEX = '#85807a';

const linear = (hex: string): [number, number, number] => {
  const channel = (offset: number) => {
    const value = Number.parseInt(hex.slice(offset, offset + 2), 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  };
  return [channel(1), channel(3), channel(5)];
};

/** A convex polygon in the path's frame, with its colour (linear RGB). */
interface Shape { readonly points: readonly P2[]; readonly color: readonly [number, number, number] }

/** A piece of ground under one segment of the path: one plane between `s0` and `s1`. */
interface Piece {
  readonly segment: number;
  readonly s0: number;
  readonly s1: number;
  readonly key: string;
  readonly height: (x: number, z: number) => number;
  readonly normal: readonly [number, number, number];
  /** A piece painted on a moving support (a hatch): its id; drawn with it, not with the level. */
  readonly mover?: string;
}

/** The path of a route: its points, unit directions and left normals, corner mitres, lengths. */
interface Path {
  readonly points: readonly P2[];
  readonly directions: readonly P2[];
  readonly miters: readonly P2[];
  readonly starts: readonly number[];
  readonly length: number;
}

function pathOf(points: readonly P2[]): Path {
  const directions: P2[] = [];
  const starts = [0];
  for (let i = 1; i < points.length; i++) {
    const [ax, az] = points[i - 1]!;
    const [bx, bz] = points[i]!;
    const length = Math.hypot(bx - ax, bz - az);
    directions.push(length > 0 ? [(bx - ax) / length, (bz - az) / length] : [1, 0]);
    starts.push(starts[i - 1]! + length);
  }
  const normal = ([dx, dz]: P2): P2 => [dz, -dx];
  const miters = points.map((_, i): P2 => {
    const before = directions[i - 1];
    const after = directions[i];
    if (!before || !after) return normal((before ?? after)!);
    const a = normal(before);
    const b = normal(after);
    const sum: P2 = [a[0] + b[0], a[1] + b[1]];
    const length = Math.hypot(sum[0], sum[1]);
    if (length < 1e-6) return a;
    const unit: P2 = [sum[0] / length, sum[1] / length];
    const scale = Math.min(MITER_LIMIT, 1 / Math.max(1e-6, unit[0] * b[0] + unit[1] * b[1]));
    return [unit[0] * scale, unit[1] * scale];
  });
  return { points, directions, miters, starts, length: starts.at(-1)! };
}

/** Ground position of the path's frame point (s, o) on segment `segment`. */
function place(path: Path, segment: number, s: number, o: number): P2 {
  const a = path.points[segment]!;
  const b = path.points[segment + 1]!;
  const ma = path.miters[segment]!;
  const mb = path.miters[segment + 1]!;
  const length = path.starts[segment + 1]! - path.starts[segment]!;
  const f = length > 0 ? (s - path.starts[segment]!) / length : 0;
  const ax = a[0] + o * ma[0];
  const az = a[1] + o * ma[1];
  return [ax + (b[0] + o * mb[0] - ax) * f, az + (b[1] + o * mb[1] - az) * f];
}

/** Keeps the part of a convex polygon with `s` between `from` and `to` (Sutherland–Hodgman). */
function clip(points: readonly P2[], from: number, to: number): P2[] {
  const half = (input: readonly P2[], inside: (s: number) => boolean, edge: number) => {
    const output: P2[] = [];
    input.forEach((current, index) => {
      const previous = input[(index + input.length - 1) % input.length]!;
      const inCurrent = inside(current[0]);
      if (inCurrent !== inside(previous[0])) {
        const t = (edge - previous[0]) / (current[0] - previous[0]);
        output.push([edge, previous[1] + (current[1] - previous[1]) * t]);
      }
      if (inCurrent) output.push(current);
    });
    return output;
  };
  const lower = half(points, s => s >= from, from);
  return lower.length < 3 ? [] : half(lower, s => s <= to, to);
}

/** Range of `o` where a convex polygon crosses the line `s = at`, if it does. */
function crossing(points: readonly P2[], at: number): [number, number] | undefined {
  let low = Infinity;
  let high = -Infinity;
  points.forEach((current, index) => {
    const next = points[(index + 1) % points.length]!;
    if ((current[0] - at) * (next[0] - at) > 0 || current[0] === next[0]) return;
    const o = current[1] + (next[1] - current[1]) * (at - current[0]) / (next[0] - current[0]);
    low = Math.min(low, o);
    high = Math.max(high, o);
  });
  return high - low > 1e-6 ? [low, high] : undefined;
}

/** The part of [0, length] outside the arrows: a band stops under each arrow head. */
function subtract(from: number, to: number, gaps: readonly (readonly [number, number])[]) {
  const kept: [number, number][] = [];
  let start = from;
  for (const [a, b] of gaps) {
    if (b <= start || a >= to) continue;
    if (a > start) kept.push([start, Math.min(a, to)]);
    start = Math.max(start, b);
  }
  if (start < to) kept.push([start, to]);
  return kept;
}

/** Arrow heads along the path, each within one segment and a width away from its corners. */
function arrowsOf(route: FloorLine, path: Path): { from: number; to: number; reversed: boolean }[] {
  if (route.arrows === 'none') return [];
  const size = Math.max(0.12, route.width * 2.5);
  const margin = route.width;
  const last = path.points.length - 2;
  const segmentAt = (s: number) => {
    let segment = 0;
    while (segment < last && path.starts[segment + 1]! <= s) segment++;
    return segment;
  };
  // Room before and after an arrow on its segment: none needed at the ends of the line.
  const clearFrom = (segment: number) => (segment > 0 ? path.starts[segment]! + margin : 0);
  const clearTo = (segment: number) => (segment < last ? path.starts[segment + 1]! - margin : path.length);
  const wanted: number[] = [];
  if (path.length < ARROW_SPACING * 0.75) wanted.push((path.length - size) / 2);
  else for (let at = ARROW_SPACING / 2; at + size <= path.length; at += ARROW_SPACING) wanted.push(at);
  const arrows: { from: number; to: number; reversed: boolean }[] = [];
  for (const start of wanted) {
    let segment = segmentAt(Math.max(0, start));
    let from = Math.max(start, clearFrom(segment));
    // Straddling a corner: moved to the start of the next segment, dropped if it does not fit.
    if (from + size > clearTo(segment)) {
      if (++segment > last) continue;
      from = clearFrom(segment);
      if (from + size > clearTo(segment)) continue;
    }
    if (from < 0 || (arrows.length && from < arrows.at(-1)!.to + margin)) continue;
    arrows.push({ from, to: from + size, reversed: route.arrows === 'both' && arrows.length % 2 === 1 });
  }
  return arrows;
}

/** The polygons of a route's style, in the path's frame. */
export function routeShapes(route: FloorLine): Shape[] {
  const path = pathOf(route.points);
  const half = route.width / 2;
  const color = linear(ROUTE_HEX[route.style === 'hazard' ? 'yellow' : route.color]);
  const arrows = arrowsOf(route, path);
  const gaps = arrows.map(arrow => [arrow.from, arrow.to] as const);
  const shapes: Shape[] = [];
  const band = (from: number, to: number, low: number, high: number, tint = color) => {
    for (const [a, b] of subtract(from, to, gaps)) shapes.push({ points: [[a, low], [b, low], [b, high], [a, high]], color: tint });
  };
  if (route.style === 'solid') band(0, path.length, -half, half);
  else if (route.style === 'double') {
    band(0, path.length, -half, -half / 3);
    band(0, path.length, half / 3, half);
  } else if (route.style === 'dashed') {
    // n dashes and n - 1 gaps, stretched to the length: the line starts and ends with a dash.
    const count = Math.max(1, Math.round((path.length + GAP) / (DASH + GAP)));
    const unit = path.length / (count * DASH + (count - 1) * GAP);
    for (let i = 0; i < count; i++) band(i * (DASH + GAP) * unit, (i * (DASH + GAP) + DASH) * unit, -half, half);
  } else {
    // Stripes at 45° from before the start to after the end: the ground pieces cut them square.
    const black = linear(ROUTE_HEX.black);
    let index = 0;
    for (let a = -route.width; a < path.length + route.width; a += STRIPE, index++) {
      const tint = index % 2 ? black : color;
      const stripe: P2[] = [[a - half, -half], [a + STRIPE - half, -half], [a + STRIPE + half, half], [a + half, half]];
      for (const [from, to] of subtract(-route.width, path.length + route.width, gaps)) {
        const kept = clip(stripe, from, to);
        if (kept.length >= 3) shapes.push({ points: kept, color: tint });
      }
    }
  }
  for (const arrow of arrows) {
    const base = arrow.reversed ? arrow.to : arrow.from;
    const tip = arrow.reversed ? arrow.from : arrow.to;
    if (route.head === 'chevron') {
      // An open chevron: two arms as thick as the band, each a parallelogram (convex).
      const arm = (tip - base) * 0.4;
      shapes.push({ points: [[base, -route.width], [base + arm, -route.width], [tip, 0], [tip - arm, 0]], color });
      shapes.push({ points: [[base, route.width], [tip - arm, 0], [tip, 0], [base + arm, route.width]], color });
    } else shapes.push({ points: [[base, -route.width], [base, route.width], [tip, 0]], color });
  }
  return shapes;
}

/**
 * What a line can be painted on: ramps, stairs and low solid props that the robot steps onto, and
 * moving supports (`movers`, docs/54 § 4.3): flat lids lying on the ground that swing or slide.
 */
export interface Terrain { readonly supports: readonly Entity[]; readonly movers: readonly Entity[]; readonly rules: GroundRules }

/** Most moving supports with a line per level: each is one more draw (docs/54 § 4.3). */
export const MAX_MOVERS = 4;
/** A moving support is flat (10 cm thick at most) and lies low (its top 25 cm above the floor at most). */
const MOVER = { thickness: 0.1, top: 0.25 } as const;

/**
 * Whether an entity is a moving support a line can be painted on: a flat leaf lying on the ground
 * that swings or slides (a floor hatch, a sliding cover), turned by quarter turns only. Something
 * pushed or carried is never one: a line passes under it.
 */
export function isMover(entity: Entity, rules: Pick<GroundRules, 'BASE_FLOOR'>) {
  const type = entity.mechanism?.type;
  if ((type !== 'door' && type !== 'slider') || entity.grippable || entity.angle) return false;
  const top = entity.position[1] + entity.size[1] / 2;
  return entity.size[1] <= MOVER.thickness + 1e-9 && top <= rules.BASE_FLOOR + MOVER.top + 1e-9;
}

const footprintHas = (entity: Entity, [x, z]: P2) =>
  Math.abs(x - entity.position[0]) < entity.size[0] / 2 - 1e-6 && Math.abs(z - entity.position[2]) < entity.size[2] / 2 - 1e-6;

/**
 * The supports of a room's ground, as authored: ramps and stairs, and the solid props without a
 * mechanism low enough to be stepped onto from the floor, a ramp or another step. A moving thing
 * (a plate, a pushed block) is never a support: a line passes under it.
 */
export function terrainOf(entities: readonly Entity[], rules: GroundRules): Terrain {
  const { BASE_FLOOR, STEP_HEIGHT, isSlope } = rules;
  const slopes = entities.filter(entity => isSlope(entity) && entity.slope);
  let reach = Math.max(BASE_FLOOR, ...slopes.map(entity => entity.position[1] + entity.size[1] / 2)) + STEP_HEIGHT;
  const solids = entities.filter(entity => entity.solid && !entity.mechanism && !entity.structure && !isSlope(entity))
    .map(entity => ({ entity, top: entity.position[1] + entity.size[1] / 2 }))
    .filter(item => item.top > BASE_FLOOR + 1e-6)
    .sort((a, b) => a.top - b.top);
  const steps: Entity[] = [];
  for (const { entity, top } of solids) {
    if (top > reach + 1e-9) break;
    steps.push(entity);
    reach = Math.max(reach, top + STEP_HEIGHT);
  }
  return { supports: [...slopes, ...steps], movers: entities.filter(entity => isMover(entity, rules)), rules };
}

/**
 * What the lines are painted on, told in a word: the same word means the same mesh. The Lab asks it
 * after each edit, so that an object moved away from every line builds none of them again. A step
 * counts from where one of the lines comes near it (its footprint taken as a disc, whatever its turn).
 */
export function groundKey(routes: readonly RouteData[], entities: readonly Entity[], rules: GroundRules): string {
  const lines = routes.filter(route => route.profile === 'floor-line' && Array.isArray(route.points)) as unknown as readonly { readonly points: readonly (readonly number[])[]; readonly width?: number }[];
  if (!lines.length) return '';
  const boxes = lines.map(({ points, width = 0 }) => {
    const [xs, zs] = [0, 1].map(axis => points.map(point => point[axis]!)) as [number[], number[]];
    const margin = width + 1;
    return [Math.min(...xs) - margin, Math.max(...xs) + margin, Math.min(...zs) - margin, Math.max(...zs) + margin] as const;
  });
  const { supports, movers } = terrainOf(entities, rules);
  const near = supports.filter(entity => {
    if (rules.isSlope(entity)) return true;
    const [x, , z] = entity.position;
    const reach = Math.hypot(entity.size[0], entity.size[2]) / 2;
    return boxes.some(([left, right, back, front]) => x + reach > left && x - reach < right && z + reach > back && z - reach < front);
  });
  return JSON.stringify([near, movers]);
}

/** The movers some line crosses, in order of their ids, at most `MAX_MOVERS`; the others are not painted on. */
function crossedMovers(routes: readonly FloorLine[], movers: readonly Entity[]): Entity[] {
  const crossed = movers.filter(entity => routes.some(route => route.points.some((point, i) => {
    if (i === 0) return false;
    const previous = route.points[i - 1]!;
    // Sampled every 2 cm: a lid is far wider than that.
    const steps = Math.max(1, Math.ceil(Math.hypot(point[0] - previous[0], point[1] - previous[1]) / 0.02));
    for (let k = 0; k <= steps; k++) {
      const t = k / steps;
      if (footprintHas(entity, [previous[0] + (point[0] - previous[0]) * t, previous[1] + (point[1] - previous[1]) * t])) return true;
    }
    return false;
  })));
  return crossed.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)).slice(0, MAX_MOVERS);
}

const UP = [0, 1, 0] as const;

/** The plane of a support, given its height at a point inside it. */
function planeOf(entity: Entity, top: number): Omit<Piece, 'segment' | 's0' | 's1'> {
  if (entity.shape !== 'ramp' || !entity.slope) return { key: `${entity.id}:${top.toFixed(4)}`, height: () => top, normal: UP };
  const axis = entity.slope[1] === 'x' ? 0 : 2;
  const rising = entity.slope[0] === '+' ? 1 : -1;
  const run = entity.size[axis];
  const rise = entity.size[1];
  const low = entity.position[axis] - rising * run / 2;
  const bottom = entity.position[1] - rise / 2;
  const length = Math.hypot(run, rise);
  const normal: [number, number, number] = [0, run / length, 0];
  normal[axis] = -rising * rise / length;
  return { key: entity.id, height: (px, pz) => bottom + ((axis === 0 ? px : pz) - low) * rising / run * rise, normal };
}

/**
 * The ground of a piece of path, like `groundAt` (runtime/terrain.ts) for a robot coming in at
 * `floor`: among the supports under the middle of the piece, the highest one whose surface, where
 * the piece starts, is within a step of that floor. A ramp is climbed from its foot, never from
 * its side; a tall prop is never climbed (the line passes under it).
 */
function groundPlane(terrain: Terrain, middle: P2, entry: P2, floor: number): Omit<Piece, 'segment' | 's0' | 's1'> {
  const { BASE_FLOOR, STEP_HEIGHT, surfaceUnder } = terrain.rules;
  let best: { plane: Omit<Piece, 'segment' | 's0' | 's1'>; height: number } | undefined;
  for (const entity of terrain.supports) {
    const top = surfaceUnder(entity, entity.position as [number, number, number], middle[0], middle[1], 0);
    if (top === undefined || top <= BASE_FLOOR) continue;
    const plane = planeOf(entity, top);
    const height = plane.height(entry[0], entry[1]);
    if (height > floor + STEP_HEIGHT + 1e-9) continue;
    if (!best || height > best.height + 1e-9) best = { plane, height };
  }
  return best?.plane ?? { key: 'base', height: () => BASE_FLOOR, normal: UP };
}

/** Where a segment crosses the edges of the supports and the treads of stairs (fractions 0..1). */
function breaksOf(terrain: Terrain, a: P2, b: P2): number[] {
  const breaks = new Set<number>([0, 1]);
  const dx = b[0] - a[0];
  const dz = b[1] - a[1];
  const cut = (value: number, axis: 0 | 1, low: number, high: number) => {
    const delta = axis === 0 ? dx : dz;
    if (Math.abs(delta) < 1e-9) return;
    const t = (value - a[axis]) / delta;
    if (t <= 1e-6 || t >= 1 - 1e-6) return;
    const other = a[1 - axis]! + (axis === 0 ? dz : dx) * t;
    if (other >= low - 1e-6 && other <= high + 1e-6) breaks.add(t);
  };
  for (const entity of [...terrain.supports, ...terrain.movers]) {
    const [cx, , cz] = entity.position;
    const [w, h, d] = entity.size;
    for (const edge of [cx - w / 2, cx + w / 2]) cut(edge, 0, cz - d / 2, cz + d / 2);
    for (const edge of [cz - d / 2, cz + d / 2]) cut(edge, 1, cx - w / 2, cx + w / 2);
    if (entity.shape !== 'stairs' || !entity.slope) continue;
    const axis = entity.slope[1] === 'x' ? 0 : 1;
    const run = axis === 0 ? w : d;
    const centre = axis === 0 ? cx : cz;
    const steps = terrain.rules.stairSteps(h);
    for (let k = 1; k < steps; k++) {
      const edge = centre - run / 2 + k * run / steps;
      if (axis === 0) cut(edge, 0, cz - d / 2, cz + d / 2);
      else cut(edge, 1, cx - w / 2, cx + w / 2);
    }
  }
  return [...breaks].sort((x, y) => x - y);
}

/** The ground pieces under a path, in order, carrying the robot's floor from piece to piece. */
function piecesOf(path: Path, terrain: Terrain): Piece[] {
  const pieces: Piece[] = [];
  const [x0, z0] = path.points[0]!;
  const { BASE_FLOOR, isSlope, surfaceUnder } = terrain.rules;
  // A line may start on a ramp or stairs: its floor is their surface there.
  let floor = Math.max(BASE_FLOOR, ...terrain.supports.filter(isSlope)
    .map(entity => surfaceUnder(entity, entity.position as [number, number, number], x0, z0, 0) ?? -Infinity));
  for (let segment = 0; segment + 1 < path.points.length; segment++) {
    const a = path.points[segment]!;
    const b = path.points[segment + 1]!;
    const s = path.starts[segment]!;
    const length = path.starts[segment + 1]! - s;
    const breaks = breaksOf(terrain, a, b);
    for (let i = 0; i + 1 < breaks.length; i++) {
      const t0 = breaks[i]!;
      const t1 = breaks[i + 1]!;
      const tm = (t0 + t1) / 2;
      const at = (t: number): P2 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
      // On a moving support: painted on its lid, with it; the floor beyond is the one before.
      const mover = terrain.movers.find(entity => footprintHas(entity, at(tm)));
      if (mover) {
        const top = mover.position[1] + mover.size[1] / 2;
        const last = pieces.at(-1);
        if (last && last.segment === segment && last.mover === mover.id) pieces[pieces.length - 1] = { ...last, s1: s + t1 * length };
        else pieces.push({ segment, s0: s + t0 * length, s1: s + t1 * length, key: `mover:${mover.id}`, height: () => top, normal: UP, mover: mover.id });
        continue;
      }
      const plane = groundPlane(terrain, at(tm), at(t0), floor);
      const end = at(t1);
      floor = plane.height(end[0], end[1]);
      const last = pieces.at(-1);
      if (last && last.segment === segment && last.key === plane.key) pieces[pieces.length - 1] = { ...last, s1: s + t1 * length };
      else pieces.push({ segment, s0: s + t0 * length, s1: s + t1 * length, ...plane });
    }
  }
  return pieces;
}

/** Positions, normals, linear colours and indices of the lines; one draw for all of them. */
export interface LineMesh {
  readonly positions: Float32Array;
  readonly normals: Float32Array;
  readonly colors: Float32Array;
  /** 1 where the paint may be chipped, 0 on a line kept as new. */
  readonly worn?: Float32Array;
  readonly indices: Uint16Array | Uint32Array;
  readonly triangles: number;
}

class Builder {
  readonly positions: number[] = [];
  readonly normals: number[] = [];
  readonly colors: number[] = [];
  readonly worn: number[] = [];
  /** The line being added is as new. */
  fresh = false;
  readonly indices: number[] = [];

  /** A convex polygon (3D), facing `normal`, fanned from its first vertex. */
  polygon(points: readonly (readonly [number, number, number])[], normal: readonly [number, number, number], color: readonly [number, number, number]) {
    if (points.length < 3) return;
    const first = this.positions.length / 3;
    for (const point of points) {
      this.positions.push(point[0], point[1], point[2]);
      this.normals.push(normal[0], normal[1], normal[2]);
      this.colors.push(color[0], color[1], color[2]);
      this.worn.push(this.fresh ? 0 : 1);
    }
    // Wound to face `normal`, whichever way the polygon was listed.
    const a = points[0]!;
    let facing = 0;
    for (let i = 1; i + 1 < points.length && Math.abs(facing) < 1e-12; i++) {
      const p = points[i]!;
      const q = points[i + 1]!;
      const u = [p[0] - a[0], p[1] - a[1], p[2] - a[2]];
      const v = [q[0] - a[0], q[1] - a[1], q[2] - a[2]];
      facing = (u[1]! * v[2]! - u[2]! * v[1]!) * normal[0] + (u[2]! * v[0]! - u[0]! * v[2]!) * normal[1] + (u[0]! * v[1]! - u[1]! * v[0]!) * normal[2];
    }
    for (let i = 1; i + 1 < points.length; i++) {
      if (facing >= 0) this.indices.push(first, first + i, first + i + 1);
      else this.indices.push(first, first + i + 1, first + i);
    }
  }

  mesh(): LineMesh {
    const count = this.positions.length / 3;
    return {
      positions: new Float32Array(this.positions),
      normals: new Float32Array(this.normals),
      colors: new Float32Array(this.colors),
      worn: new Float32Array(this.worn),
      indices: count > 65535 ? new Uint32Array(this.indices) : new Uint16Array(this.indices),
      triangles: this.indices.length / 3,
    };
  }
}

/**
 * Adds one route: its shapes cut by the ground pieces, and their risers. A piece on a moving
 * support goes to that support's builder; the line stops at the edge of the lid (no riser).
 */
function addRoute(builderOf: (mover?: string) => Builder, route: FloorLine, terrain: Terrain) {
  const path = pathOf(route.points);
  if (path.length <= 0) return;
  const shapes = routeShapes(route);
  const pieces = piecesOf(path, terrain);
  for (const piece of pieces) {
    for (const shape of shapes) {
      const kept = clip(shape.points, piece.s0, piece.s1);
      if (kept.length < 3) continue;
      builderOf(piece.mover).polygon(kept.map(([s, o]) => {
        const [x, z] = place(path, piece.segment, s, o);
        return [x, piece.height(x, z) + LINE_LIFT, z];
      }), piece.normal, shape.color);
    }
  }
  // Risers: where the ground changes height between two pieces, the band climbs the vertical face.
  for (let i = 0; i + 1 < pieces.length; i++) {
    const before = pieces[i]!;
    const after = pieces[i + 1]!;
    if (before.mover || after.mover) continue;
    const at = before.s1;
    const [cx, cz] = place(path, before.segment, at, 0);
    const rise = after.height(cx, cz) - before.height(cx, cz);
    if (Math.abs(rise) < 1e-4) continue;
    const [dx, dz] = path.directions[after.segment]!;
    // The face looks down the step: backwards when climbing, forwards when going down.
    const toward = rise > 0 ? -1 : 1;
    const normal = [dx * toward, 0, dz * toward] as const;
    for (const shape of shapes) {
      const range = crossing(shape.points, at);
      if (!range) continue;
      const corners = range.map(o => place(path, after.segment, at, o));
      builderOf().polygon([
        ...corners.map(([x, z]) => [x + normal[0] * LINE_LIFT, before.height(x, z) + LINE_LIFT, z + normal[2] * LINE_LIFT] as const),
        ...corners.reverse().map(([x, z]) => [x + normal[0] * LINE_LIFT, after.height(x, z) + LINE_LIFT, z + normal[2] * LINE_LIFT] as const),
      ], normal, shape.color);
    }
  }
}

/** The wear of a level: its cells, and the wears over each of them (`WEAR_LAYERS`). */
export interface WearMesh {
  readonly positions: Float32Array;
  readonly normals: Float32Array;
  /** One array per layer: place in the picture and darkness (0 for a layer not used). */
  readonly layers: readonly Float32Array[];
  /** One array per layer: its colour, as the square roots of its linear values. */
  readonly tints: readonly Uint8Array[];
  /** Whether a wear has a colour: the others only darken the floor, and need no light. */
  readonly tinted: boolean;
  readonly indices: Uint32Array;
  readonly triangles: number;
}

/** The cells of a moving support, or of the level, plane by plane. */
type WornGround = Map<string, { readonly piece: Piece; readonly cells: WearCells }>;

/** Adds a wear (docs/149): its strip cut by the ground pieces. The face of a step takes none: nobody walks there. */
function addWear(groundOf: (mover?: string) => WornGround, { route, path: points, fades, from }: WornPath, terrain: Terrain) {
  const path = pathOf(points);
  if (path.length <= 0) return;
  const strip = wearStrip(route, path.length, fades, from);
  const color = route.tint ? linear(route.tint) : [0, 0, 0] as const;
  for (const piece of piecesOf(path, terrain)) {
    const ground = groundOf(piece.mover);
    let plane = ground.get(piece.key);
    if (!plane) ground.set(piece.key, plane = { piece, cells: new WearCells() });
    for (const quad of strip.quads) {
      const kept = clip(quad, piece.s0, piece.s1).map(([s, o]) => {
        const { u, v, alpha } = strip.at(s, o);
        return { at: place(path, piece.segment, s, o), shown: [u, v, alpha] as const };
      });
      const first = kept[0];
      for (let i = 1; first && i + 1 < kept.length; i++) plane.cells.add([first.at, kept[i]!.at, kept[i + 1]!.at], [first.shown, kept[i]!.shown, kept[i + 1]!.shown], color);
    }
  }
}

function wearMesh(ground: WornGround): WearMesh {
  const positions: number[] = [];
  const normals: number[] = [];
  const layers = Array.from({ length: WEAR_LAYERS }, (): number[] => []);
  const tints = Array.from({ length: WEAR_LAYERS }, (): number[] => []);
  const indices: number[] = [];
  let tinted = false;
  for (const { piece, cells } of ground.values()) for (const [index, { points, added }] of weldCells(cells.cells).entries()) {
    if (points.length < 3) continue;
    const cell = cells.cells[index]!;
    const first = positions.length / 3;
    // Corners added along its edges: fanned from its middle, so that each of them is really used.
    const middle: P2 = [points.reduce((sum, point) => sum + point[0], 0) / points.length, points.reduce((sum, point) => sum + point[1], 0) / points.length];
    for (const [x, z] of added ? [middle, ...points] : points) {
      positions.push(x, piece.height(x, z) + LINE_LIFT, z);
      normals.push(...piece.normal);
      for (let k = 0; k < WEAR_LAYERS; k++) {
        const layer = cell.layers[k];
        const [u, v, alpha] = layer ? layerAt(layer, x, z) : [0, 0, 0];
        layers[k]!.push(u, v, Math.max(0, alpha));
        const color = layer?.color ?? [0, 0, 0];
        tinted ||= color.some(value => value > 0);
        tints[k]!.push(...color.map(value => Math.round(Math.sqrt(value) * 255)));
      }
    }
    // Wound the other way round than on the plan: x to the right and z down, seen from above.
    for (let i = 1; i + 1 < points.length + (added ? 1 : 0); i++) indices.push(first, first + i + 1, first + i);
    if (added) indices.push(first, first + 1, first + points.length);
  }
  return {
    positions: new Float32Array(positions), normals: new Float32Array(normals), layers: layers.map(values => new Float32Array(values)), tints: tints.map(values => new Uint8Array(values)),
    tinted, indices: new Uint32Array(indices), triangles: indices.length / 3,
  };
}

/**
 * A mesh of lines and, for each moving support some line crosses, the mesh painted on it (as
 * authored); the wear of the level apart, and on those supports: another material.
 */
export interface LinesMesh extends LineMesh {
  readonly movers: readonly { readonly id: string; readonly mesh: LineMesh }[];
  readonly wear: WearMesh;
  readonly wearMovers: readonly { readonly id: string; readonly mesh: WearMesh }[];
}

/**
 * The mesh of every floor line of a room, on the ground its entities make (as authored), and the
 * pieces painted on its moving supports, one mesh each, in the level's frame at the supports' rest.
 */
export function floorLinesMesh(routes: readonly FloorLine[], entities: readonly Entity[], rules: GroundRules): LinesMesh {
  const lines = routes.filter(route => route.profile === 'floor-line');
  const all = terrainOf(entities, rules);
  const terrain = { ...all, movers: crossedMovers(lines, all.movers) };
  const builder = new Builder();
  const builders = new Map(terrain.movers.map(entity => [entity.id, new Builder()]));
  const builderOf = (mover?: string) => (mover ? builders.get(mover)! : builder);
  for (const route of lines) if (!isWear(route)) {
    for (const item of [builder, ...builders.values()]) item.fresh = route.fresh === true;
    addRoute(builderOf, route, terrain);
  }
  const worn: WornGround = new Map();
  const wornMovers = new Map(terrain.movers.map((entity): [string, WornGround] => [entity.id, new Map()]));
  for (const route of wornPaths(lines.filter(isWear))) addWear(mover => (mover ? wornMovers.get(mover)! : worn), route, terrain);
  const movers = [...builders].map(([id, item]) => ({ id, mesh: item.mesh() })).filter(item => item.mesh.triangles > 0);
  const wearMovers = [...wornMovers].map(([id, item]) => ({ id, mesh: wearMesh(item) })).filter(item => item.mesh.triangles > 0);
  return { ...builder.mesh(), movers, wear: wearMesh(worn), wearMovers };
}

/** Length of a route along its points (m). */
export const routeLength = (route: Pick<FloorLine, 'points'>) => pathOf(route.points).length;
