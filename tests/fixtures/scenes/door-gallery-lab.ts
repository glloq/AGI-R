import { doorPrefabs, turnedPrefab } from '../../../src/content/door-prefabs';
import { insertPrefab, prefabLibrary } from '../../../src/content/prefabs';
import { createClosedRoom } from '../../../src/content/room-builder';
import { type Entity, type Room } from '../../../src/content/room';
import { roomSchema } from '../../../src/content/room-migrations';

/** North row (front to the hall, +z) and south row (turned, front to −z), west to east. */
export const DOOR_GALLERY_NORTH = ['door-office', 'door-double', 'door-auto-glass', 'door-barn', 'door-cell', 'door-vault'] as const;
export const DOOR_GALLERY_SOUTH = ['door-bulkhead', 'door-rollup', 'door-fire', 'door-gate', 'door-cold-room', 'robot-flap'] as const;
const ROW = 2;
const columns = [-5, -3, -1, 1, 3, 5];

/**
 * Gallery of animated doors (lot 23, docs/engine/28): a closed room of 12 × 12 m cut by two walls
 * of six door bays each, 2 m from its middle. R-01 starts in the hall between them; every door
 * opens onto a strip along the north or south wall and closes behind it, sliding, rolling up or
 * turning on its hinges, with its own control: opening buttons, switches, presence detector,
 * access card, digicode, timed buttons, fire alarm.
 */
export function doorGalleryRoom(): Room {
  const shell = createClosedRoom('door-gallery-lab', 'Galerie des portes', { width: 12, depth: 12, height: 2.4 });
  let room: Room = { ...shell, spawn: [0, 0, 0] };
  DOOR_GALLERY_NORTH.forEach((key, k) => { room = insertPrefab(room, key, [columns[k]!, 0, -ROW]); });
  DOOR_GALLERY_SOUTH.forEach((key, k) => {
    room = insertPrefab(room, key, [columns[k]!, 0, ROW], turnedPrefab(doorPrefabs[key] ?? prefabLibrary[key]!));
  });
  const part = (entity: Record<string, unknown>) => entity as unknown as Entity;
  // The robot flap's partition is 1.8 m wide: two posts close its bay.
  const posts = [-1, 1].map(side => part({ id: `flap-post-${side < 0 ? 'west' : 'east'}`, label: 'Montant de la cloison', position: [5 + side * 0.95, 1.2, ROW],
    size: [0.1, 2.4, 0.12], color: '#536a76', solid: true, finish: 'industrial-wall' }));
  const lights = [[-3, 0], [3, 0], [0, -4], [0, 4]].map(([x, z], k) => part({ id: `ceiling-${k + 1}`, label: `Plafonnier ${k + 1}`, position: [x, 2.33, z], size: [0.5, 0.12, 0.5],
    color: '#fff1db', solid: false, mechanism: { type: 'light', kind: 'point', style: 'ceiling', intensity: 4, range: 7, on: true } }));
  return roomSchema.parse({ ...room, lighting: { ambient: 1.1, sun: false }, entities: [...room.entities, ...posts, ...lights] });
}
