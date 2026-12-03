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
}

export interface KitSpec {
  readonly size: Vec3;
  readonly color: string;
  readonly mechanism?: Mechanism;
  /** Rising direction of a ramp (entity `slope`). */
  readonly slope?: '+x' | '-x' | '+z' | '-z';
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
