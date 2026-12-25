import type { Fitting } from '../../content/fitting-place';
import type { LaidBoard } from '../../content/tables/kinds';
import type { Mechanism } from '../../content/room';
import { rgb, type Mesher, type RGB, type Vec3 } from './mesher';

/**
 * What every kit builder shares: the two meshers it fills, the entity it builds, the common
 * palette and a few placing helpers (docs/38). Builders live in `assets.ts` and the lot files.
 */

export interface KitParts {
  /** Vertex-coloured body sharing one material across the whole kit. */
  readonly body: Mesher;
  /** Functional indicator: rendered with a state material (dim when inactive, emissive when active). */
  readonly light: Mesher;
  /**
   * The handle of a control that turns (lot ACT-2: lever, crank, selector), drawn like the body but
   * turned alone about the centre of the box by the view while its mount stays still. Optional:
   * a model drawn with none turns whole, as before.
   */
  readonly turn?: Mesher;
}

export interface KitSpec {
  readonly size: Vec3;
  readonly color: string;
  readonly mechanism?: Mechanism;
  /** Rising direction of a ramp (entity `slope`). */
  readonly slope?: '+x' | '-x' | '+z' | '-z';
  /** Stairs: the height of a step (entity `riser`, 6 cm when absent). */
  readonly riser?: number;
  /** Ramp or stairs open underneath (entity `open`): a flight on a sloped underside. */
  readonly open?: boolean;
  /** CIRCUIT-3, TABLES-1: what the player laid on a components table or a puzzle table; nothing yet when absent. */
  readonly board?: LaidBoard;
  /** A belt: the points of its motor (docs/172). */
  readonly fittings?: readonly Fitting[] | undefined;
}

export type Builder = (parts: KitParts, spec: KitSpec) => void;

export const steel = rgb('#6c7a83');
export const darkSteel = rgb('#2c343a');
export const black = rgb('#1b1f23');
export const hazard = rgb('#e2b13c');
export const glass = rgb('#b4e3ee');
export const wood = rgb('#8a6440');
export const white = rgb('#e8eef0');
export const paper = rgb('#efe6c8');
export const alarm = rgb('#c0392b');
export const copper = rgb('#c98b12');
export const rust = rgb('#8a4b2a');
export const grass = rgb('#3f8f4a');
export const sand = rgb('#c9b26a');

/** A detail sits this far proud of the face it decorates: two faces on one plane flicker (z-fighting). */
export const skin = 0.002;

export const shades = (color: string) => ({ base: rgb(color), dark: rgb(color, 0.5), light: rgb(color, 1.35) });

/**
 * Boxes placed by their extents in fractions of the entity box: x and z from −0.5 to 0.5, y from 0
 * (floor) to 1 (top). Parts that must touch then share a figure, which is easy to check by eye.
 */
export function fitted([w, h, d]: Vec3) {
  return (m: Mesher, x: readonly [number, number], y: readonly [number, number], z: readonly [number, number], color: RGB) =>
    m.box([(x[0] + x[1]) / 2 * w, ((y[0] + y[1]) / 2 - 0.5) * h, (z[0] + z[1]) / 2 * d],
      [(x[1] - x[0]) * w, (y[1] - y[0]) * h, (z[1] - z[0]) * d], color);
}

/** A square-section bar from `p` to `q` (cables, rods, arms). */
export function rod(m: Mesher, p: Vec3, q: Vec3, half: number, color: RGB) {
  const dir: Vec3 = [q[0] - p[0], q[1] - p[1], q[2] - p[2]];
  const length = Math.hypot(...dir);
  const u: Vec3 = [dir[0] / length, dir[1] / length, dir[2] / length];
  const ref: Vec3 = Math.abs(u[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0];
  const dot = ref[0] * u[0] + ref[1] * u[1] + ref[2] * u[2];
  const raw: Vec3 = [ref[0] - dot * u[0], ref[1] - dot * u[1], ref[2] - dot * u[2]];
  const n = Math.hypot(...raw);
  const v: Vec3 = [raw[0] / n, raw[1] / n, raw[2] / n];
  const t: Vec3 = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
  m.orientedBox([(p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2], [u, v, t], [length / 2, half, half], color);
}

/**
 * Faceted torus in the plane normal to z (a wheel rim, a ring): `segments` convex lofts around the
 * ring, each a `sides`-gon section joined to the next on the shared meridian plane, so the
 * sections meet edge to edge with no overlap. The caps between two sections are hidden faces.
 */
export function torus(m: Mesher, center: Vec3, radius: number, tube: number, segments: number, sides: number, color: RGB) {
  const section = (k: number) => {
    const theta = 2 * Math.PI * k / segments;
    return Array.from({ length: sides }, (_, i): Vec3 => {
      const phi = Math.PI / sides + 2 * Math.PI * i / sides;
      const r = radius + tube * Math.cos(phi);
      return [center[0] + r * Math.cos(theta), center[1] + r * Math.sin(theta), center[2] + tube * Math.sin(phi)];
    });
  };
  for (let k = 0; k < segments; k++) m.loft(section(k), section(k + 1), color);
}

/** A flat quad turned by `angle` about the vertical, at height `y` (cards, patterns on the floor). */
export function flatQuad(m: Mesher, cx: number, cz: number, y: number, hw: number, hd: number, angle: number, color: RGB, diamond = false) {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  const at = (x: number, z: number): Vec3 => [cx + c * x - s * z, y, cz + s * x + c * z];
  if (diamond) m.quad(at(0, -hd), at(hw, 0), at(0, hd), at(-hw, 0), color, [0, 1, 0]);
  else m.quad(at(-hw, -hd), at(hw, -hd), at(hw, hd), at(-hw, hd), color, [0, 1, 0]);
}

/** One flat triangle facing along `outward` (dart sectors, pennants, pictograms). */
export function tri(m: Mesher, a: Vec3, b: Vec3, c: Vec3, color: RGB, outward: Vec3) {
  m.quad(a, b, c, c, color, outward);
}

/** A flat bar in the plane z = `z`, from `p` to `q` (x, y), facing +z: pictograms, handwriting. */
export function stroke(m: Mesher, p: readonly [number, number], q: readonly [number, number], width: number, z: number, color: RGB) {
  const dx = q[0] - p[0];
  const dy = q[1] - p[1];
  const length = Math.hypot(dx, dy);
  const nx = -dy / length * width / 2;
  const ny = dx / length * width / 2;
  m.quad([p[0] + nx, p[1] + ny, z], [q[0] + nx, q[1] + ny, z], [q[0] - nx, q[1] - ny, z], [p[0] - nx, p[1] - ny, z], color, [0, 0, 1]);
}

/** Box between absolute bounds. */
export function slab(m: Mesher, x: readonly [number, number], y: readonly [number, number], z: readonly [number, number], color: RGB) {
  m.box([(x[0] + x[1]) / 2, (y[0] + y[1]) / 2, (z[0] + z[1]) / 2], [x[1] - x[0], y[1] - y[0], z[1] - z[0]], color);
}

/** Caster wheel turning about x, resting on the floor at (x, z). */
export function caster(m: Mesher, x: number, z: number, y0: number, r: number) {
  m.prism([0, y0 + r, z], 0, x - 0.4 * r, x + 0.4 * r, r, 8, black);
}

/** Five-legged base on casters (drip stand, examination lamp); returns the height of its hub top. */
export function starBase(m: Mesher, [w, h, d]: Vec3, color: RGB) {
  const y0 = -h / 2;
  const r = Math.min(0.03, 0.06 * Math.min(w, d), 0.03 * h);
  const half = Math.min(0.012, 0.4 * r);
  const reach = 0.5 * Math.min(w, d) - 1.2 * r;
  const y = y0 + 2 * r + half;
  for (let k = 0; k < 5; k++) {
    const a = Math.PI / 2 + 2 * Math.PI * k / 5;
    const [x, z] = [reach * Math.cos(a), reach * Math.sin(a)];
    rod(m, [0, y, 0], [x, y, z], half, color);
    caster(m, x, z, y0, r);
  }
  m.prism([0, 0, 0], 1, y - half, y + 3 * half, 2.5 * half, 8, color);
  return y + 3 * half;
}

/** Seven-segment strokes of each digit: a top, b and c right, d bottom, e and f left, g middle. */
export const digitSegments: Record<string, string> = {
  0: 'abcdef', 1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc', 5: 'afgcd', 6: 'afgedc', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg',
};
/** The digit `value` in seven-segment strokes, in a cell centred on (x, y), facing +z at depth `z`. */
export function digit(m: Mesher, value: string, x: number, y: number, width: number, height: number, line: number, z: number, color: RGB) {
  const l = x - width / 2;
  const r = x + width / 2;
  const t = y + height / 2;
  const b = y - height / 2;
  const ends: Record<string, [[number, number], [number, number]]> = {
    a: [[l, t], [r, t]], b: [[r, t], [r, y]], c: [[r, y], [r, b]], d: [[l, b], [r, b]],
    e: [[l, y], [l, b]], f: [[l, t], [l, y]], g: [[l, y], [r, y]],
  };
  for (const segment of digitSegments[value] ?? '') {
    const [p, q] = ends[segment]!;
    // Trimmed by half a line so that the bars meet without overlapping (no coplanar overlap).
    const horizontal = p[1] === q[1];
    const trim = line / 2;
    stroke(m, horizontal ? [p[0] + trim, p[1]] : [p[0], p[1] - trim], horizontal ? [q[0] - trim, q[1]] : [q[0], q[1] + trim], line, z, color);
  }
}
