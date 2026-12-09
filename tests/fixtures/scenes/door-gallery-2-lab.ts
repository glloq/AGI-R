import { doorPrefabs2 } from '../../../src/content/door-prefabs-2';
import { turnedPrefab } from '../../../src/content/door-prefabs';
import { insertPrefab } from '../../../src/content/prefabs';
import { createClosedRoom } from '../../../src/content/room-builder';
import { type Entity, type Room } from '../../../src/content/room';
import { roomSchema } from '../../../src/content/room-migrations';

/** North row (front to the hall, +z) and south row (turned, front to −z), west to east. */
export const DOOR_GALLERY_2_NORTH = ['door-airlock', 'door-elevator', 'door-portcullis', 'barrier-gate', 'door-drawbridge', 'door-photocell'] as const;
export const DOOR_GALLERY_2_SOUTH = ['hatch-tilt', 'door-fuse', 'door-key', 'door-pattern', 'door-crate', 'door-scanner'] as const;
const ROW = 2;
const columns = [-5, -3, -1, 1, 3, 5];

/**
 * Second gallery of doors (lot 24, docs/engine/28, ADR 0066): the same hall as the first one, 12 ×
 * 12 m cut by two walls of six bays. North: interlocked airlock, lift doors, portcullis raised at
 * the handwheel, lifting barrier, drawbridge lowered by a lever, door opened by R-01's lamp on a
 * photocell. South: tilting hatch, fuse, key in a floor cache, buttons in order, crate on a plate,
 * frontal scanner.
 */
export function doorGallery2Room(): Room {
  const shell = createClosedRoom('door-gallery-2-lab', 'Galerie des portes 2', { width: 12, depth: 12, height: 2.4 });
  let room: Room = { ...shell, spawn: [0, 0, 0] };
  DOOR_GALLERY_2_NORTH.forEach((key, k) => { room = insertPrefab(room, key, [columns[k]!, 0, -ROW]); });
  DOOR_GALLERY_2_SOUTH.forEach((key, k) => { room = insertPrefab(room, key, [columns[k]!, 0, ROW], turnedPrefab(doorPrefabs2[key]!)); });
  const part = (entity: Record<string, unknown>) => entity as unknown as Entity;
  const lights = [[-3, 0], [3, 0], [0, -4], [0, 4]].map(([x, z], k) => part({ id: `ceiling-${k + 1}`, label: `Plafonnier ${k + 1}`, position: [x, 2.33, z], size: [0.5, 0.12, 0.5],
    color: '#fff1db', solid: false, mechanism: { type: 'light', kind: 'point', style: 'ceiling', intensity: 4, range: 7, on: true } }));
  return roomSchema.parse({ ...room, lighting: { ambient: 1.1, sun: false }, entities: [...room.entities, ...lights] });
}
