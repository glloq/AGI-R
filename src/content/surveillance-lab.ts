import { insertPrefab } from './prefabs';
import { createClosedRoom } from './room-builder';
import { type Entity, type Room } from './room';
import { roomSchema } from './room-migrations';

/** The three bays of the north wall, west to east. */
export const SURVEILLANCE_BAYS = ['camera-corridor', 'camera-breaker', 'printer-code'] as const;
const ROW = -1.5;
const columns = [-3, 0, 3];

/**
 * Surveillance and printing (lot 25, docs/engine/29): a 10 × 8 m hall closed to the north by a wall
 * of three doors. West: a camera sweeps the doorway, R-01 must slip through while it looks away.
 * Middle: a fixed camera watches the doorway until the breaker beside it cuts its power. East:
 * the printer prints the code of the digicode door.
 */
export function surveillanceRoom(): Room {
  const shell = createClosedRoom('surveillance-lab', 'Surveillance et impression', { width: 10, depth: 8, height: 2.6 });
  let room: Room = { ...shell, spawn: [0, 0, 2.5] };
  SURVEILLANCE_BAYS.forEach((key, k) => { room = insertPrefab(room, key, [columns[k]!, 0, ROW]); });
  const part = (entity: Record<string, unknown>) => entity as unknown as Entity;
  // The rest of the north wall, between and beside the bays.
  const fillers = [[-5, -4], [-2, -1], [1, 2], [4, 5]].map(([x0, x1], k) => part({
    id: `wall-${k + 1}`, label: 'Mur', position: [(x0! + x1!) / 2, 1.2, ROW], size: [x1! - x0!, 2.4, 0.12], color: '#536a76', solid: true, finish: 'industrial-wall',
  }));
  const lights = [[-3, 1], [3, 1], [0, 2.5], [0, -3]].map(([x, z], k) => part({ id: `ceiling-${k + 1}`, label: `Plafonnier ${k + 1}`, position: [x, 2.53, z], size: [0.5, 0.12, 0.5],
    color: '#fff1db', solid: false, mechanism: { type: 'light', kind: 'point', style: 'ceiling', intensity: 4, range: 7, on: true } }));
  return roomSchema.parse({ ...room, lighting: { ambient: 1.1, sun: false }, entities: [...room.entities, ...fillers, ...lights] });
}
