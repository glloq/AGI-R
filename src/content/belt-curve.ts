/**
 * Curved belts (docs/223): a quarter of a ring inside the box of its conveyor, about one corner of
 * that box (`mechanism.curve`). Flat, or banked: its outer edge rises towards the middle of the
 * turn and comes back level at both ends, so that it always meets the straight pieces. What it
 * carries goes round the centre, keeping its distance from it. Pure: the simulation, the models
 * and the Lab share it.
 *
 * Inside, `u` goes from the centre towards the turn along x, `w` along z, both positive; the angle
 * grows from u to w. A positive speed carries that way.
 */
import type { Entity } from './room';

type Vec3 = readonly [number, number, number];
type Conveyor = Extract<NonNullable<Entity['mechanism']>, { type: 'conveyor' }>;
export type BeltCurve = NonNullable<Conveyor['curve']>;
type Curved = Pick<Entity, 'size'> & { readonly mechanism?: Entity['mechanism'] };

const QUARTER = Math.PI / 2;
const GRAVITY = 9.81;
/** Sideways grip of R-01's tracks on a belt: past it on a flat turn, it slips outwards. */
const GRIP = 0.6;
/** Steepest bank (degrees), and the highest its outer edge rises along the turn (m per metre). */
export const BANK_MAX = 26;
const BANK_CLIMB = 0.6;

export const curveOf = (entity: { readonly mechanism?: Entity['mechanism'] }): BeltCurve | undefined => (entity.mechanism?.type === 'conveyor' ? entity.mechanism.curve : undefined);

/** Radii of a curve: inner edge, outer edge, middle line. */
export function curveRadii(size: Vec3, curve: BeltCurve) {
  return { inner: curve.inner, outer: size[0], middle: (curve.inner + size[0]) / 2 };
}

/** How high a bank of `degrees` lifts the outer edge of a turn (m), no more than its length allows. */
export function bankRise(inner: number, outer: number, degrees: number) {
  return Math.min((outer - inner) * Math.tan(Math.min(BANK_MAX, Math.max(0, degrees)) * Math.PI / 180), BANK_CLIMB * outer / 2);
}

/** Height of the surface over its inner edge, at the radius `r` and the angle `t`. */
export const bankAt = (inner: number, outer: number, bank: number, r: number, t: number) => bank * (r - inner) / (outer - inner) * Math.sin(2 * t);

/** The centre of the turn and the way the turn lies from it. */
function frame(size: Vec3, curve: BeltCurve, at: Vec3) {
  const [cx, cz] = curve.centre;
  return { x: at[0] + cx * size[0] / 2, z: at[2] + cz * size[2] / 2, u: -cx, w: -cz };
}

/** Top of a curved belt under a footprint (at the point of the belt nearest its middle); undefined beside it. */
export function curveHeight(entity: Curved, at: Vec3, x: number, z: number, halfX: number, halfZ: number): number | undefined {
  const curve = curveOf(entity)!;
  const { size } = entity;
  const from = frame(size, curve, at);
  const u = (x - from.x) * from.u;
  const w = (z - from.z) * from.w;
  const r = Math.max(curve.inner, Math.min(size[0], Math.hypot(u, w)));
  const t = Math.max(0, Math.min(QUARTER, Math.atan2(w, u)));
  const [du, dw] = [Math.abs(u - r * Math.cos(t)), Math.abs(w - r * Math.sin(t))];
  if ((du > 1e-9 || dw > 1e-9) && (du >= halfX || dw >= halfZ)) return undefined;
  const bank = curve.bank ?? 0;
  return at[1] + size[1] / 2 - bank + (bank && bankAt(curve.inner, size[0], bank, r, t));
}

/** How much a banked turn rises per metre along x and z at a point of it. */
export function curveLean(entity: Curved, at: Vec3, x: number, z: number): readonly [number, number] {
  const curve = curveOf(entity)!;
  const bank = curve.bank ?? 0;
  if (!bank) return [0, 0];
  const { size } = entity;
  const from = frame(size, curve, at);
  const u = (x - from.x) * from.u;
  const w = (z - from.z) * from.w;
  const wide = size[0] - curve.inner;
  const r = Math.max(curve.inner, 0.05, Math.min(size[0], Math.hypot(u, w)));
  const t = Math.max(0, Math.min(QUARTER, Math.atan2(w, u)));
  const outwards = bank * Math.sin(2 * t) / wide;
  const along = 2 * bank * (r - curve.inner) / wide * Math.cos(2 * t) / r;
  const [c, s] = [Math.cos(t), Math.sin(t)];
  return [from.u * (outwards * c - along * s), from.w * (outwards * s + along * c)];
}

/** Where `distance` of the belt's middle line takes a point, `out` metres further from the centre; and how much it turns it (radians, as a yaw). */
export function curveStep(entity: Curved, at: Vec3, x: number, z: number, distance: number, out = 0): readonly [dx: number, dz: number, turn: number] {
  const curve = curveOf(entity)!;
  const from = frame(entity.size, curve, at);
  const u = (x - from.x) * from.u;
  const w = (z - from.z) * from.w;
  const angle = distance / curveRadii(entity.size, curve).middle;
  const r = Math.hypot(u, w);
  const grown = r > 1e-6 ? (r + out) / r : 1;
  const [c, s] = [Math.cos(angle), Math.sin(angle)];
  return [from.u * ((u * c - w * s) * grown - u), from.w * ((u * s + w * c) * grown - w), -angle * from.u * from.w];
}

/** A point of the middle line, at the share `share` (0 to 1) of the turn along a positive speed. */
export function curvePoint(entity: Curved, at: Vec3, share: number, radius = curveRadii(entity.size, curveOf(entity)!).middle): readonly [x: number, z: number] {
  const from = frame(entity.size, curveOf(entity)!, at);
  return [from.x + from.u * radius * Math.cos(share * QUARTER), from.z + from.w * radius * Math.sin(share * QUARTER)];
}

/** How far round the turn a point is (0 to 1 along a positive speed), and its distance from the centre. */
export function curvePlace(entity: Curved, at: Vec3, x: number, z: number): readonly [share: number, radius: number] {
  const from = frame(entity.size, curveOf(entity)!, at);
  const u = (x - from.x) * from.u;
  const w = (z - from.z) * from.w;
  return [Math.max(0, Math.min(1, Math.atan2(w, u) / QUARTER)), Math.hypot(u, w)];
}

/** The fastest a turn may run (m/s) without R-01 slipping outwards on it. */
export const holdSpeed = (middle: number, width: number, bank: number) => Math.sqrt(GRAVITY * middle * (GRIP + bank / width));

/** How fast R-01 slips outwards (m/s) on a turn run at `speed`: nothing up to `holdSpeed`. */
export function slipSpeed(entity: Curved, speed: number) {
  const curve = curveOf(entity)!;
  const { inner, outer, middle } = curveRadii(entity.size, curve);
  const excess = speed * speed / middle - GRAVITY * (GRIP + (curve.bank ?? 0) / (outer - inner));
  return excess > 0 ? Math.min(0.8, excess * 0.12) : 0;
}

/** Where the pairs of legs of a curve stand: angles, and the radii of the two legs. */
export function curveStations(size: Vec3, curve: BeltCurve) {
  const { inner, outer, middle } = curveRadii(size, curve);
  const leg = Math.min(0.05, 0.15 * (outer - inner));
  const inset = leg / 2 + 0.04;
  const pairs = Math.max(2, Math.min(4, Math.ceil(middle * QUARTER / 1.6) + 1));
  // A tight turn has no room for legs round its centre: the inner ones start a little further out.
  const radii = [Math.max(inner + inset, 0.12), outer - inset] as const;
  return { leg, radii, angles: Array.from({ length: pairs }, (_, i) => QUARTER * (0.12 + 0.76 * i / (pairs - 1))) };
}
