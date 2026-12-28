import { isPort, type FITTING_SIDES, type FittingKind, type PortKind } from './fitting-kinds';
import type { Entity } from './room';
import { visualQuarterTurns } from './room-edit';

/**
 * Where the options of a machine are on it (docs/172): all the game needs of them, to draw them and
 * to stop R-01 at a cabinet. The points in the room and what is plugged in them: `fittings.ts`.
 */

type V3 = [number, number, number];
export type FittingSide = (typeof FITTING_SIDES)[number];
export type { PortKind };
export interface Fitting { readonly kind: FittingKind; readonly side?: FittingSide | undefined; /** A cabinet that opens (cabinet-inside.ts). */ readonly inside?: true | undefined }
export const sideOf = ({ kind, side }: Fitting): FittingSide => side ?? (kind === 'extract' ? 'top' : kind === 'desk' || kind === 'guard' ? 'front' : 'back');

/** Whether this machine takes options: it works on the pieces of a line and has the kit's look. */
export const fittable = (entity: Pick<Entity, 'model' | 'mechanism'>) => !!entity.model && ['part-station', 'part-source', 'part-arm'].includes(entity.mechanism?.type ?? '');
/** An arm turns over its foot: its options stay low, behind or in front of it, under its beams. */
export const footed = (entity: Pick<Entity, 'mechanism'>) => entity.mechanism?.type === 'part-arm';

/** A belt takes a motor on one of its sides, which holds its points (lot 26); one tilted by hand has none. */
export const driven = (entity: Pick<Entity, 'mechanism' | 'tilt'>) => entity.mechanism?.type === 'conveyor' && !entity.mechanism.curve && !entity.tilt;
/** What a belt is plugged to. */
export const BELT_PORTS = ['power', 'data'] as const satisfies readonly PortKind[];
/** The motor of a belt: along it, up, and how far it stands out (m). */
export const MOTOR: V3 = [0.3, 0.16, 0.13];
/** The middle of that motor, near the end the belt goes to (the high one of a slope), and the way out of it, in the frame of the belt. */
export function motorPlace([w, h, d]: Readonly<V3>, axis: 'x' | 'z', side: FittingSide, slope?: Entity['slope']): { at: V3; normal: V3 } {
  const [run, across] = axis === 'x' ? [w, d] : [d, w];
  const way = side === 'front' ? 1 : -1;
  const near = Math.max(0, run / 2 - 0.35), along = slope?.startsWith('-') ? -near : near, out = way * (across + MOTOR[2]) / 2;
  // Under the band where it is, and never lower than the foot of a slope.
  const y = slope ? Math.max((MOTOR[1] - h) / 2, h * near / run - 0.13) : h / 2 - 0.13;
  return axis === 'x' ? { at: [along, y, out], normal: [0, 0, way] } : { at: [out, y, along], normal: [way, 0, 0] };
}
/** A point of a belt, on the face of its motor. */
export function beltPlace({ kind, side }: Fitting, size: Readonly<V3>, axis: 'x' | 'z', slope?: Entity['slope']): { at: V3; normal: V3 } {
  const { at, normal } = motorPlace(size, axis, side ?? 'back', slope);
  const face = at.map((value, k) => value + normal[k]! * MOTOR[2] / 2) as V3;
  face[axis === 'x' ? 0 : 2] += kind === 'data' ? -0.08 : 0.07;
  return { at: face, normal };
}

/** Where a point is on its side, in shares of the box from its middle (along x; up, or along z on the top). */
const SPOTS: Record<PortKind, readonly [number, number]> = {
  power: [0.1, -0.28], air: [0.2, -0.28], water: [0.3, -0.28], gas: [0.4, -0.28], extract: [0.28, 0.3],
  // Under the others and between them, so that what goes up from one passes beside the next; the water that leaves is the lowest.
  data: [0.05, -0.36], vacuum: [0.15, -0.36], oil: [0.25, -0.36], drain: [0.36, -0.42],
};

/** On an arm: along the back of its foot, and how high (m). */
const FOOT_SPOTS: Record<PortKind, number> = { power: 0.12, air: 0.22, water: 0.32, gas: 0.42, extract: 0.28, data: 0.17, vacuum: 0.27, oil: 0.37, drain: 0.42 };
export const FOOT_HIGH = 0.17;

export const NORMALS: Record<FittingSide | 'left' | 'right', V3> = { left: [-1, 0, 0], right: [1, 0, 0], front: [0, 0, 1], back: [0, 0, -1], top: [0, 1, 0] };

/** Where an option is on a machine of this size, in its own frame (its centre at 0), and the way it looks. */
export function fittingPlace(fitting: Fitting, [w, h, d]: Readonly<V3>, foot = false): { at: V3; normal: V3 } {
  const side = sideOf(fitting);
  if (foot) {
    // The cabinet on the left of the foot; on the right, a box with the points side by side.
    const front = side === 'front';
    const [, tall] = cabinetSize([w, h, d], true);
    return { at: [fitting.kind === 'cabinet' ? -0.24 * w : (isPort(fitting.kind) ? FOOT_SPOTS[fitting.kind] : 0) * w, (fitting.kind === 'cabinet' ? tall / 2 : FOOT_HIGH) - h / 2, front ? d / 2 : -d / 2], normal: NORMALS[front ? 'front' : 'back'] };
  }
  if (fitting.kind === 'cabinet') return { at: [-0.25 * w, -0.08 * h, side === 'front' ? d / 2 : -d / 2], normal: NORMALS[side] };
  // The foot of its pole, clear of the cabinet and above the points.
  if (fitting.kind === 'beacon') return { at: [0.45 * w, -0.17 * h, side === 'front' ? d / 2 : -d / 2], normal: NORMALS[side] };
  // On the floor before the machine: a desk by its corner, a guard all along.
  if (!isPort(fitting.kind)) return { at: [fitting.kind === 'desk' ? 0.32 * w : 0, -h / 2, side === 'back' ? -d / 2 : d / 2], normal: NORMALS[side === 'back' ? 'back' : 'front'] };
  const [x, up] = SPOTS[fitting.kind];
  return { at: side === 'top' ? [x * w, h / 2, (fitting.kind === 'extract' ? -0.2 : -0.35) * d] : [x * w, up * h, side === 'front' ? d / 2 : -d / 2], normal: NORMALS[side] };
}

/** The closed cabinet of a machine of this size: width, height, and how far it stands out (m). */
export const cabinetSize = ([w, h]: Readonly<V3>, foot = false): V3 => (foot ? [Math.min(0.5, 0.46 * w), Math.min(0.75, 0.42 * h), 0.18] : [Math.min(0.5, 0.4 * w), Math.min(0.85, 0.6 * h), 0.16]);

export type Box = Pick<Entity, 'model' | 'mechanism' | 'slope' | 'size' | 'position' | 'yaw' | 'angle' | 'tilt'> & { readonly fittings?: readonly Fitting[] | undefined };

export const round = (value: number) => Math.round(value * 1e4) / 1e4;
export function placed(entity: Box, at: Readonly<V3>, normal: Readonly<V3>) {
  const turn = visualQuarterTurns(entity) * Math.PI / 2 + (entity.angle ?? 0) * Math.PI / 180;
  const c = Math.cos(turn), s = Math.sin(turn);
  const spin = ([x, y, z]: Readonly<V3>): V3 => [x * c + z * s, y, z * c - x * s];
  const out = spin(at);
  return { at: out.map((value, axis) => round(value + entity.position[axis]!)) as V3, normal: spin(normal).map(round) as V3 };
}
/** The box in the object's own axes: a quarter turn swaps its sides. */
export const own = (entity: Box): V3 => (visualQuarterTurns(entity) % 2 ? [entity.size[2], entity.size[1], entity.size[0]] : [...entity.size] as V3);

/** The foot of a desk: how wide it is, how high its screen, and how far it stands out (m). */
export const DESK: V3 = [0.26, 1.34, 0.32];
/** How deep the plate of a cabinet that opens is, with its frame on the machine (m). */
export const PLATE = 0.035;
/** The strip on the right of its door, that holds the latch (m). */
export const STRIP = 0.075;
/** What the options add to the collisions of a machine: its cabinet and its desk, as wide as they are drawn. */
export function fittingBodies(entity: Entity): Entity[] {
  const stands = fittable(entity) ? (entity.fittings ?? []).filter(item => item.kind === 'cabinet' || item.kind === 'desk') : [];
  if (!stands.length || !entity.solid || entity.angle) return [entity];
  const local = own(entity);
  const foot = footed(entity);
  const swapped = visualQuarterTurns(entity) % 2 === 1;
  return [entity, ...stands.map(item => {
    const [w, h, d] = item.kind === 'desk' ? DESK : cabinetSize(local, foot);
    // One that opens stops R-01 at its door, then at its plate.
    const size: V3 = [w, h, item.inside ? PLATE : d];
    const { at, normal } = fittingPlace(item, local, foot);
    const box = placed(entity, [at[0], at[1] + (item.kind === 'desk' ? size[1] / 2 : 0), at[2] + normal[2] * size[2] / 2], normal);
    return { id: `${entity.id}#${item.kind}`, label: entity.label, shape: 'box', color: entity.color, solid: true, position: box.at, size: swapped ? [size[2], size[1], size[0]] : [...size] } as Entity;
  })];
}
