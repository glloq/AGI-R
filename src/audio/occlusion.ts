import type { Entity, Room } from '../content/room';
import { rayBox, rayTurnedBox } from '../runtime/editor-pick';
import { soundGainAt } from './reach';

type Point = Entity['position'];

/**
 * Whether a door is open: true or false, or the share of its opening (0 closed, 1 open) while its
 * leaf moves (SONS-1, note 61: the next room's sound rises as fast as the door opens, and only
 * falls to its least once the door is shut).
 */
export type DoorOpenness = (door: Entity) => boolean | number;

/**
 * What a wall or a closed door lets through when the source says nothing (greg, answer 151,
 * docs/76): 20 %, the next room is still faintly heard; an open door lets everything through.
 */
export const DEFAULT_SOUND_TRANSMISSION = { wall: 0.2, openDoor: 1, floor: 0.2 } as const;

/** Walls without a `structure`: those of `createClosedRoom` (industrial finish) and of older levels (by name). */
const LEGACY_WALL_ID = /^(?:wall(?:-|$)|(?:north|south|east|west)$)/;

/** A floor is the slab between two storeys when something can stand under it, this far above the lowest floor. */
const SLAB_CLEARANCE = 1.5;

/**
 * A slab between two storeys (lot SO-U10): a floor with a storey under it, or a ceiling (the roof
 * of a room with nothing built on it). The sound of the storey above or below comes through it, or not.
 */
export const isSoundSlab = (barrier: Entity) => barrier.structure === 'floor' || barrier.structure === 'ceiling';

/**
 * The solid pieces that stand between a source and the robot: walls, lintels, doors, and the floors
 * and ceilings between two storeys (plain slabs, not the ground, a raised floor, a step or a duct). A railing is
 * drawn as a wall but lets the sound through: it is not one of them.
 */
export function soundBarriers(entities: Room['entities']) {
  const bottom = (entity: Entity) => entity.position[1] - entity.size[1] / 2;
  const floors = entities.filter(entity => entity.solid && entity.structure === 'floor');
  const ground = Math.min(...floors.map(entity => bottom(entity) + entity.size[1]));
  const barriers = entities.filter(entity => entity.solid && entity.form?.shape !== 'stair-rail' && entity.window?.look !== 'bars' && (
    entity.structure === 'wall' || entity.structure === 'lintel' || entity.structure === 'door' ||
    entity.mechanism?.type === 'door' ||
    (isSoundSlab(entity) && !entity.colliders && entity.size[1] >= 0.05 && entity.size[1] <= 0.5 && bottom(entity) >= ground + SLAB_CLEARANCE) ||
    (entity.structure === undefined && (entity.finish === 'industrial-wall' || LEGACY_WALL_ID.test(entity.id)))
  ));
  return barriers.filter(entity => !isLowGate(entity, barriers));
}

/**
 * Among the pieces of a decor made of several boxes, only those as tall as a wall hold the sound
 * back: it goes over a guard, a skirting or a duct on the floor.
 */
const WALL_PIECE_HEIGHT = 1.5;

/** A gate of a low wall (docs/206), nothing over it: the sound goes over, like over its wall. A low door under a lintel is a door. */
function isLowGate(door: Entity, barriers: readonly Entity[]) {
  if (door.mechanism?.type !== 'door' || door.structure !== undefined || door.size[1] >= WALL_PIECE_HEIGHT) return false;
  const top = door.position[1] + door.size[1] / 2;
  const beside = (other: Entity, axis: 0 | 2) => Math.abs(other.position[axis] - door.position[axis]) < (other.size[axis] + door.size[axis]) / 2 - 0.005;
  return !barriers.some(other => other.id !== door.id && !isSoundSlab(other) && other.position[1] + other.size[1] / 2 > top + 0.3 && beside(other, 0) && beside(other, 2));
}

/** Whether the path from `origin` along `direction` (its whole length) enters a box on the way. */
const enters = (hit: number | undefined) => hit !== undefined && hit > 1e-6 && hit < 1 - 1e-6;

/** The pieces of a compound decor that are walls, as boxes (centre, size): worked out once per decor. */
const wallPieces = new WeakMap<Entity, readonly (readonly [Point, Point])[]>();
function piecesOf(barrier: Entity) {
  let pieces = wallPieces.get(barrier);
  if (!pieces) {
    const { position, size } = barrier;
    pieces = (barrier.colliders ?? []).filter(({ min, max }) => (max[1] - min[1]) * size[1] >= WALL_PIECE_HEIGHT).map(({ min, max }) => [
      position.map((value, axis) => value + ((min[axis]! + max[axis]!) / 2 - 0.5) * size[axis]!) as Point,
      size.map((value, axis) => (max[axis]! - min[axis]!) * value) as Point,
    ] as const);
    wallPieces.set(barrier, pieces);
  }
  return pieces;
}

/**
 * Whether the path goes through `barrier`: through its box, or, for a decor made of several pieces
 * (the walls of a stairwell, the guards of a storey), through one that is a wall and not just
 * through their common box.
 */
function crosses(origin: Point, direction: Point, barrier: Entity) {
  const hit = barrier.angle ? rayTurnedBox(origin, direction, barrier) : rayBox(origin, direction, barrier.position, barrier.size);
  if (!barrier.colliders || barrier.angle) return enters(hit);
  // The source may sit inside the common box (a speaker in a stairwell): only the pieces tell.
  if (hit === undefined || hit >= 1 - 1e-6) return false;
  for (const [centre, extent] of piecesOf(barrier)) if (enters(rayBox(origin, direction, centre, extent))) return true;
  return false;
}

/**
 * The loudness of `source` heard at `listener`: its gain, its reach, then each barrier crossed by
 * the straight path. Computed once per trigger, never per tick. A barrier the source sits in (a
 * button or a speaker set into a wall) does not hide it. A floor and the ceiling under it count
 * once, when they lie between the two heights and the path does not go through an opening (a stairwell).
 */
export function spatialSoundGain(
  source: Entity, listener: Point, barriers: readonly Entity[], isOpen: DoorOpenness, position = source.position,
  onBarrier?: (entity: Entity, transmission: number, open: boolean) => void,
) {
  let gain = soundGainAt(position, listener, source.soundGain ?? 1, source.soundReach);
  if (!gain || !barriers.length) return gain;
  const direction: Point = [listener[0] - position[0], listener[1] - position[1], listener[2] - position[2]];
  if (direction[0] === 0 && direction[1] === 0 && direction[2] === 0) return gain;
  const wall = source.soundTransmission?.wall ?? DEFAULT_SOUND_TRANSMISSION.wall;
  const openDoor = source.soundTransmission?.openDoor ?? DEFAULT_SOUND_TRANSMISSION.openDoor;
  const floor = source.soundTransmission?.floor ?? DEFAULT_SOUND_TRANSMISSION.floor;
  const low = Math.min(position[1], listener[1]);
  const high = Math.max(position[1], listener[1]);
  let slabs: number[] | undefined;
  for (const barrier of barriers) {
    if (source.id === barrier.id) continue;
    if (isSoundSlab(barrier)) {
      // Standing on a slab, or hung under it, is not being behind it: its middle must be between the two.
      const level = barrier.position[1];
      if (level <= low || level >= high || slabs?.some(crossed => Math.abs(crossed - level) < 0.5)) continue;
      const hit = rayBox(position, direction, barrier.position, barrier.size);
      if (hit === undefined || hit <= 1e-6) continue;
      (slabs ??= []).push(level);
      onBarrier?.(barrier, floor, false);
      gain *= floor;
      if (gain === 0) return 0;
      continue;
    }
    if (!crosses(position, direction, barrier)) continue;
    const share = barrier.mechanism?.type === 'door' ? Math.max(0, Math.min(1, Number(isOpen(barrier)))) : 0;
    const open = share >= 1;
    const transmission = wall + (openDoor - wall) * share;
    onBarrier?.(barrier, transmission, open);
    gain *= transmission;
    if (gain === 0) return 0;
  }
  return gain;
}

/**
 * How the sound of `source` reaches `listener`: its loudness, and whether it comes muffled, through
 * a wall or a closed door that holds part of it back (a barrier that lets everything through does
 * not muffle). Once per trigger, as `spatialSoundGain`.
 */
export function soundPath(source: Entity, listener: Point, barriers: readonly Entity[], isOpen: DoorOpenness, position = source.position) {
  let muffled = false;
  const gain = spatialSoundGain(source, listener, barriers, isOpen, position, (_barrier, transmission) => {
    if (transmission < 1) muffled = true;
  });
  return { gain, muffled: muffled && gain > 0 };
}
