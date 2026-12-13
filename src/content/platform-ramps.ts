/**
 * Ramps tied to a platform (lot PF-4, docs/92): « Ajouter une rampe » on a side of the platform
 * lays a walkable slope from the floor to its deck; the ramp keeps the platform as its `parent`
 * and follows its height when the platform changes. Plain ramps (`shape: 'ramp'`): nothing new
 * in the engine.
 */
import type { Entity, Room } from './room';
import { formBase } from './forms';
import { deckTop } from './platform-anchors';

export type RampSide = 'north' | 'south' | 'west' | 'east';
export type Slope = NonNullable<Entity['slope']>;

/** Each side of a platform (north = −z), and the way a ramp there rises (towards the platform). */
export const RAMP_SIDES: Readonly<Record<RampSide, { axis: 0 | 2; sign: 1 | -1; slope: Slope; label: string }>> = {
  north: { axis: 2, sign: -1, slope: '+z', label: 'Nord' },
  south: { axis: 2, sign: 1, slope: '-z', label: 'Sud' },
  west: { axis: 0, sign: -1, slope: '+x', label: 'Ouest' },
  east: { axis: 0, sign: 1, slope: '-x', label: 'Est' },
};
/** Rise per metre a ramp may have (room.ts refuses more than 30 cm per metre). */
export const RAMP_STEEPNESS = [
  { value: 0.15, label: 'Douce', title: '15 cm par mètre : longue, facile' },
  { value: 0.25, label: 'Normale', title: '25 cm par mètre' },
  { value: 0.3, label: 'Raide', title: '30 cm par mètre : la plus courte que R-01 monte' },
] as const;
export const DEFAULT_STEEPNESS = 0.25;

const round = (value: number) => Math.round(value * 1000) / 1000;

/** The side of the platform a ramp rising that way stands on. */
export const sideOfSlope = (slope: Slope) => (Object.keys(RAMP_SIDES) as RampSide[]).find(side => RAMP_SIDES[side].slope === slope)!;

/** The axis a ramp's length lies along. */
export const runAxis = (slope: Slope): 0 | 2 => slope[1] === 'x' ? 0 : 2;

/** Rise per metre of a ramp. */
export const steepnessOf = (ramp: Pick<Entity, 'size' | 'slope'>) => ramp.size[1] / Math.max(0.01, ramp.size[runAxis(ramp.slope ?? '+z')]);

function freeId(room: Pick<Room, 'entities'>, prefix: string) {
  let serial = 1;
  while (room.entities.some(entity => entity.id === `${prefix}-${serial}`)) serial++;
  return `${prefix}-${serial}`;
}

/** Floor height under a platform (its lowest point minus what it lifts off it). */
const floorOf = (platform: Entity) => platform.position[1] - platform.size[1] / 2 - (platform.form ? formBase(platform.form) : 0);
/** Top of what a ramp reaches: a platform's deck, or the top of a plain block. */
const topOf = (platform: Entity) => platform.form?.shape === 'platform' ? deckTop(platform) : platform.position[1] + platform.size[1] / 2;

/**
 * The ramp placed against `side` of `platform`: from the floor to its top, `steepness` rise per
 * metre, `width` wide (the side's length, 1,2 m at most), centred at `across` on the other axis.
 */
function placed(platform: Entity, side: RampSide, steepness: number, width: number, across?: number): Pick<Entity, 'position' | 'size' | 'slope'> {
  const { axis, sign, slope } = RAMP_SIDES[side];
  const other = axis === 0 ? 2 : 0;
  const floor = floorOf(platform);
  const height = Math.max(0.02, round(topOf(platform) - floor));
  const run = round(Math.max(0.1, height / Math.min(0.3, steepness)));
  const size: [number, number, number] = [0, height, 0];
  size[axis] = run;
  size[other] = round(width);
  const position: [number, number, number] = [0, round(floor + height / 2), 0];
  position[axis] = round(platform.position[axis] + sign * (platform.size[axis] / 2 + run / 2));
  position[other] = round(across ?? platform.position[other]);
  return { position, size, slope };
}

/** A new ramp up to `platform` from its `side`, tied to it. */
export function rampFor(room: Pick<Room, 'entities'>, platform: Entity, side: RampSide, steepness = DEFAULT_STEEPNESS): Entity {
  const { axis } = RAMP_SIDES[side];
  const other = axis === 0 ? 2 : 0;
  const human = (platform.form?.params.scale ?? 0) >= 1;
  const width = Math.max(0.4, Math.min(platform.size[other], human ? 1.2 : 0.8));
  return {
    id: freeId(room, 'rampe'), label: `Rampe de « ${platform.label} »`, color: '#8a9aa3', solid: false, shape: 'ramp',
    ...placed(platform, side, steepness, width), parent: platform.id,
  } as Entity;
}

/** The ramps tied to a platform (a ramp whose parent it is). */
export const rampsOf = (room: Pick<Room, 'entities'>, id: string) => room.entities.filter(entity => entity.parent === id && entity.shape === 'ramp' && entity.slope);

/**
 * The room with the ramps tied to `id` fitted to it again (its height, its place): each keeps
 * its side, steepness, width and place along the side.
 */
export function withLinkedRamps(room: Room, id: string): Room {
  const platform = room.entities.find(entity => entity.id === id);
  const ramps = rampsOf(room, id);
  if (!platform || !ramps.length) return room;
  const fitted = new Map(ramps.map(ramp => {
    const side = sideOfSlope(ramp.slope!);
    const other = RAMP_SIDES[side].axis === 0 ? 2 : 0;
    return [ramp.id, { ...ramp, ...placed(platform, side, steepnessOf(ramp), ramp.size[other], ramp.position[other]) }];
  }));
  return { ...room, entities: room.entities.map(entity => fitted.get(entity.id) ?? entity) };
}

/** A ramp turned to rise towards `slope`, standing where it stood (length and width kept). */
export function withSlope(ramp: Entity, slope: Slope): Entity {
  const before = runAxis(ramp.slope ?? '+z');
  const after = runAxis(slope);
  const size: [number, number, number] = before === after ? [...ramp.size] : [ramp.size[2], ramp.size[1], ramp.size[0]];
  return { ...ramp, slope, size };
}

/** A ramp at a new rise per metre (`steepness`) or height, its low end kept in place. */
export function withRampShape(ramp: Entity, change: { steepness?: number; height?: number; width?: number }): Entity {
  const slope = ramp.slope ?? '+z';
  const axis = runAxis(slope);
  const other = axis === 0 ? 2 : 0;
  const rising = slope[0] === '+' ? 1 : -1;
  const height = round(Math.max(0.02, change.height ?? ramp.size[1]));
  const steepness = Math.min(0.3, change.steepness ?? steepnessOf(ramp));
  const run = round(Math.max(0.1, height / steepness));
  const low = ramp.position[axis] - rising * ramp.size[axis] / 2;
  const size: [number, number, number] = [...ramp.size];
  size[1] = height;
  size[axis] = run;
  if (change.width !== undefined) size[other] = round(change.width);
  const position: [number, number, number] = [...ramp.position];
  position[1] = round(ramp.position[1] - ramp.size[1] / 2 + height / 2);
  position[axis] = round(low + rising * run / 2);
  return { ...ramp, size, position };
}

/**
 * The platform a free ramp leans on (answer 727): one whose side its high end touches (within
 * 30 cm), with the side the ramp stands on. The ramp then takes the platform's height.
 */
export function platformAtTop(room: Pick<Room, 'entities'>, ramp: Entity): { platform: Entity; side: RampSide } | undefined {
  if (!ramp.slope) return undefined;
  const side = sideOfSlope(ramp.slope);
  const { axis, sign } = RAMP_SIDES[side];
  const other = axis === 0 ? 2 : 0;
  const high = ramp.position[axis] - sign * ramp.size[axis] / 2;
  let best: { platform: Entity; side: RampSide; gap: number } | undefined;
  for (const platform of room.entities) {
    if (platform.id === ramp.id || platform.form?.shape !== 'platform' || platform.route) continue;
    const face = platform.position[axis] + sign * platform.size[axis] / 2;
    const gap = Math.abs(face - high);
    if (gap > 0.3 || Math.abs(platform.position[other] - ramp.position[other]) > platform.size[other] / 2) continue;
    if (!best || gap < best.gap) best = { platform, side, gap };
  }
  return best && { platform: best.platform, side: best.side };
}

/** A free ramp tied to the platform it leans on, fitted to its height and side. */
export function hooked(ramp: Entity, platform: Entity, side: RampSide): Entity {
  const other = RAMP_SIDES[side].axis === 0 ? 2 : 0;
  return { ...ramp, ...placed(platform, side, steepnessOf(ramp), ramp.size[other], ramp.position[other]), parent: platform.id };
}
