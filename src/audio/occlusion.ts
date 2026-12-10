import type { Entity, Room } from '../content/room';
import { rayBox, rayTurnedBox } from '../runtime/editor-pick';
import { soundGainAt } from './reach';

type Point = Entity['position'];

/**
 * What a wall or a closed door lets through when the source says nothing (greg, answer 151,
 * docs/74): 20 %, the next room is still faintly heard; an open door lets everything through.
 */
export const DEFAULT_SOUND_TRANSMISSION = { wall: 0.2, openDoor: 1 } as const;

/** Walls without a `structure`: those of `createClosedRoom` (industrial finish) and of older levels (by name). */
const LEGACY_WALL_ID = /^(?:wall(?:-|$)|(?:north|south|east|west)$)/;

/** The solid pieces that stand between a source and the robot: walls, lintels and doors. */
export function soundBarriers(entities: Room['entities']) {
  return entities.filter(entity => entity.solid && (
    entity.structure === 'wall' || entity.structure === 'lintel' || entity.structure === 'door' ||
    entity.mechanism?.type === 'door' ||
    (entity.structure === undefined && (entity.finish === 'industrial-wall' || LEGACY_WALL_ID.test(entity.id)))
  ));
}

/**
 * The loudness of `source` heard at `listener`: its gain, its reach, then each barrier crossed by
 * the straight path. Computed once per trigger, never per tick. A barrier the source sits in (a
 * button or a speaker set into a wall) does not hide it.
 */
export function spatialSoundGain(
  source: Entity, listener: Point, barriers: readonly Entity[], isOpen: (door: Entity) => boolean, position = source.position,
  onBarrier?: (entity: Entity, transmission: number, open: boolean) => void,
) {
  let gain = soundGainAt(position, listener, source.soundGain ?? 1, source.soundReach);
  if (!gain || !barriers.length) return gain;
  const direction: Point = [listener[0] - position[0], listener[1] - position[1], listener[2] - position[2]];
  if (direction.every(value => value === 0)) return gain;
  const wall = source.soundTransmission?.wall ?? DEFAULT_SOUND_TRANSMISSION.wall;
  const openDoor = source.soundTransmission?.openDoor ?? DEFAULT_SOUND_TRANSMISSION.openDoor;
  for (const barrier of barriers) {
    if (source.id === barrier.id) continue;
    const hit = barrier.angle ? rayTurnedBox(position, direction, barrier) : rayBox(position, direction, barrier.position, barrier.size);
    if (hit === undefined || hit <= 1e-6 || hit >= 1 - 1e-6) continue;
    const open = barrier.mechanism?.type === 'door' && isOpen(barrier);
    const transmission = open ? openDoor : wall;
    onBarrier?.(barrier, transmission, open);
    gain *= transmission;
    if (gain === 0) return 0;
  }
  return gain;
}
