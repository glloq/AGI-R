import type { FITTING_SIDES, FittingKind } from './fitting-kinds';
import type { Entity } from './room';
import { visualQuarterTurns } from './room-edit';

/**
 * Where the options of a machine are on it (docs/172): all the game needs of them, to draw them and
 * to stop R-01 at a cabinet. The points in the room and what is plugged in them: `fittings.ts`.
 */

type V3 = [number, number, number];
export type FittingSide = (typeof FITTING_SIDES)[number];
export type PortKind = Exclude<FittingKind, 'cabinet'>;
export interface Fitting { readonly kind: FittingKind; readonly side?: FittingSide | undefined }
export const sideOf = ({ kind, side }: Fitting): FittingSide => side ?? (kind === 'extract' ? 'top' : 'back');

/** Whether this machine takes options: it works on the pieces of a line and has the kit's look. */
export const fittable = (entity: Pick<Entity, 'model' | 'mechanism'>) => !!entity.model && (entity.mechanism?.type === 'part-station' || entity.mechanism?.type === 'part-source');

/** Where a point is on its side, in shares of the box from its middle (along x; up, or along z on the top). */
const SPOTS: Record<PortKind, readonly [number, number]> = {
  power: [0.1, -0.28], air: [0.2, -0.28], water: [0.3, -0.28], gas: [0.4, -0.28], extract: [0.28, 0.3],
};

export const NORMALS: Record<FittingSide, V3> = { front: [0, 0, 1], back: [0, 0, -1], top: [0, 1, 0] };

/** Where an option is on a machine of this size, in its own frame (its centre at 0), and the way it looks. */
export function fittingPlace(fitting: Fitting, [w, h, d]: Readonly<V3>): { at: V3; normal: V3 } {
  const side = sideOf(fitting);
  if (fitting.kind === 'cabinet') return { at: [-0.25 * w, -0.08 * h, side === 'front' ? d / 2 : -d / 2], normal: NORMALS[side] };
  const [x, up] = SPOTS[fitting.kind];
  return { at: side === 'top' ? [x * w, h / 2, (fitting.kind === 'extract' ? -0.2 : -0.35) * d] : [x * w, up * h, side === 'front' ? d / 2 : -d / 2], normal: NORMALS[side] };
}

/** The closed cabinet of a machine of this size: width, height, and how far it stands out (m). */
export const cabinetSize = ([w, h]: Readonly<V3>): V3 => [Math.min(0.5, 0.4 * w), Math.min(0.85, 0.6 * h), 0.16];

export type Box = Pick<Entity, 'model' | 'mechanism' | 'size' | 'position' | 'yaw' | 'angle' | 'tilt'> & { readonly fittings?: readonly Fitting[] | undefined };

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

/** What the options add to the collisions of a machine: its cabinet, as wide as it is drawn. */
export function fittingBodies(entity: Entity): Entity[] {
  const cabinet = fittable(entity) ? entity.fittings?.find(item => item.kind === 'cabinet') : undefined;
  if (!cabinet || !entity.solid || entity.angle) return [entity];
  const local = own(entity);
  const size = cabinetSize(local);
  const { at, normal } = fittingPlace(cabinet, local);
  const box = placed(entity, at.map((value, axis) => value + normal[axis]! * size[2] / 2) as V3, normal);
  const swapped = visualQuarterTurns(entity) % 2 === 1;
  return [entity, { id: `${entity.id}#cabinet`, label: entity.label, shape: 'box', color: entity.color, solid: true, position: box.at, size: swapped ? [size[2], size[1], size[0]] : size } as Entity];
}
