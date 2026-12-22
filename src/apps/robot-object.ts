import { startCapsule, tidyHeading } from './robot-settings';
import { robotDimensions } from '../runtime/robot';
import { ROBOT_MODES } from '../runtime/robot-body';
import { startRobotMode } from '../content/robot-modes';
import { turnEntity } from '../content/room-edit';
import type { Entity, Room } from '../content/room';

/**
 * R-01 as an object of the 3D editor (greg 2026-12-22): chosen, moved and turned with the same box,
 * the same handles and the same keys as any other. It is no entity of the room: the editor works on
 * a stand-in made from the level's start, and what became of it is written back as `spawn` and
 * `spawnHeading`. In a level that starts in a capsule, the capsule itself is that object.
 */
export const ROBOT_OBJECT = '@robot';

/** Footprint of R-01 facing −Z (m): the tracks across, the gripper to the back along. */
const FOOTPRINT = { width: 0.42, depth: 0.5 } as const;

/** Height of R-01 in its start mode, at its normal size (m). */
const standing = (room: Pick<Room, 'settings'>) => robotDimensions.height + ROBOT_MODES[startRobotMode(room.settings?.robotModes)].neck.rest;

/** What stands for R-01 in the editor: its start capsule, or `ROBOT_OBJECT`. */
export const robotObjectId = (room: Pick<Room, 'entities'>) => startCapsule(room)?.id ?? ROBOT_OBJECT;

/** The stand-in of a direct start; undefined when a capsule is what holds R-01. */
export function robotObject(room: Pick<Room, 'entities' | 'spawn' | 'spawnHeading' | 'robotScale' | 'settings'>): Entity | undefined {
  if (startCapsule(room)) return undefined;
  const scale = room.robotScale ?? 1;
  const tidy = (value: number) => Math.round(value * scale * 1000) / 1000;
  const height = tidy(standing(room));
  const [x, y, z] = room.spawn;
  const upright = { id: ROBOT_OBJECT, label: 'Robot R‑01', position: [x, y + height / 2, z], size: [tidy(FOOTPRINT.width), height, tidy(FOOTPRINT.depth)], color: '#000000', solid: false } as Entity;
  return room.spawnHeading ? turnEntity(upright, room.spawnHeading) : upright;
}

/** The room without the stand-in, its place and turn written as R-01's start. */
export function withRobotObject(room: Room): Room {
  const object = room.entities.find(entity => entity.id === ROBOT_OBJECT);
  if (!object) return room;
  const { spawnHeading: _before, ...rest } = room;
  void _before;
  const heading = tidyHeading((object.yaw ?? 0) * 90 + (object.angle ?? 0));
  const [x, y, z] = object.position;
  const tidy = (value: number) => Math.round(value * 1000) / 1000 || 0;
  return {
    ...rest,
    entities: room.entities.filter(entity => entity !== object),
    spawn: [tidy(x), tidy(y - object.size[1] / 2), tidy(z)],
    ...(heading ? { spawnHeading: heading } : {}),
  };
}
