/**
 * Size of an industrial conveyor (lot TAPIS-1): its length along the way it carries, its width
 * across, its height from the floor. Its foot stays where it stands and its middle stays put, so
 * a conveyor changed in the inspector does not jump; the model (kit `conveyor`) follows in metres.
 */
import type { Entity } from './room';

type Conveyor = Extract<NonNullable<Entity['mechanism']>, { type: 'conveyor' }>;

/** Limits of the sheet, in metres. */
export const CONVEYOR_LIMITS = {
  length: [0.5, 8],
  width: [0.3, 1.5],
  height: [0.15, 1.2],
} as const;

export interface ConveyorSize { readonly length: number; readonly width: number; readonly height: number }

/** Ready sizes of the sheet: from a small feeder to a long line, at R-01's height or a bench's. */
export const CONVEYOR_FORMATS: readonly { readonly id: string; readonly label: string; readonly size: ConveyorSize }[] = [
  { id: 'small', label: 'Petit', size: { length: 1, width: 0.4, height: 0.4 } },
  { id: 'standard', label: 'Standard', size: { length: 2, width: 0.6, height: 0.4 } },
  { id: 'long', label: 'Ligne longue', size: { length: 4, width: 0.6, height: 0.4 } },
  { id: 'wide', label: 'Large', size: { length: 2, width: 1, height: 0.4 } },
  { id: 'bench', label: 'Établi', size: { length: 2, width: 0.6, height: 0.8 } },
];

/** An industrial conveyor of the catalogue (Industrie › Convoyeur): a conveyor drawn by the kit model. */
export const isIndustrialConveyor = (entity: Entity) => entity.mechanism?.type === 'conveyor' && entity.model === 'conveyor' && !entity.shape;

const round = (value: number) => Math.round(value * 1000) / 1000;
const clamp = (value: number, [low, high]: readonly [number, number]) => Math.min(high, Math.max(low, value));

/** Index of the size along the way the conveyor carries (0 for x, 2 for z). */
export const runAxis = (entity: Entity): 0 | 2 => (entity.mechanism as Conveyor).axis === 'z' ? 2 : 0;

export function conveyorSize(entity: Entity): ConveyorSize {
  const along = runAxis(entity);
  const [x, y, z] = entity.size;
  return along === 0 ? { length: x, width: z, height: y } : { length: z, width: x, height: y };
}

/** The ready size the conveyor has now, if any. */
export const conveyorFormat = (entity: Entity) => {
  const now = conveyorSize(entity);
  return CONVEYOR_FORMATS.find(format => (Object.keys(now) as (keyof ConveyorSize)[]).every(key => Math.abs(format.size[key] - now[key]) < 0.005));
};

/** The conveyor at a new size (each value within the sheet's limits), standing where it stood. */
export function withConveyorSize(entity: Entity, change: Partial<ConveyorSize>): Entity {
  const along = runAxis(entity);
  const now = conveyorSize(entity);
  const length = round(clamp(change.length ?? now.length, CONVEYOR_LIMITS.length));
  const width = round(clamp(change.width ?? now.width, CONVEYOR_LIMITS.width));
  const height = round(clamp(change.height ?? now.height, CONVEYOR_LIMITS.height));
  const size: [number, number, number] = along === 0 ? [length, height, width] : [width, height, length];
  const foot = entity.position[1] - entity.size[1] / 2;
  const position: [number, number, number] = [entity.position[0], round(foot + height / 2), entity.position[2]];
  return { ...entity, size, position };
}

/** The conveyor turned a quarter round: it carries along the other axis, its length kept. */
export function withConveyorTurned(entity: Entity): Entity {
  const mechanism = entity.mechanism as Conveyor;
  const size: [number, number, number] = [entity.size[2], entity.size[1], entity.size[0]];
  return { ...entity, size, mechanism: { ...mechanism, axis: mechanism.axis === 'x' ? 'z' : 'x' } };
}
