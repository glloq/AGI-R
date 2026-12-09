import { insertPrefab } from '../../../src/content/prefabs';
import { createClosedRoom } from '../../../src/content/room-builder';
import { type Entity, type Room } from '../../../src/content/room';
import { roomSchema } from '../../../src/content/room-migrations';

/**
 * Robotic cell (ADR 0065, docs/asset-bras-robotique.md): a room of 7 × 6 m. Against the north wall,
 * the robot arm shipped with the game stands in its cell of bars; the button it can press is out of
 * R-01's reach. In the north-east corner, a closet closed by an office door whose outer button is
 * gone: only the arm, set to « Bouton » from the selector outside its cell, holds it open. Inside,
 * the plate R-01 must reach (and the inner button to come out).
 */
export function robotArmRoom(): Room {
  const shell = createClosedRoom('robot-arm-lab', 'Cellule robotisée', { width: 7, depth: 6, height: 2.4 });
  let room: Room = { ...shell, spawn: [0, 0, 1.5] };
  room = insertPrefab(room, 'robot-arm-cell', [-1.5, 0, -3]);
  room = insertPrefab(room, 'door-office', [2.5, 0, -1.2]);
  const part = (entity: Record<string, unknown>) => entity as unknown as Entity;
  // The closet: its west wall from the north wall to the door's bay.
  const closet = part({ id: 'closet-wall', label: 'Cloison du réduit', position: [1.44, 1.2, -2.1], size: [0.12, 2.4, 1.8], color: '#536a76', solid: true, finish: 'industrial-wall' });
  const goal = part({ id: 'goal', label: 'Plaque du réduit', position: [2.5, 0.01, -2.3], size: [0.5, 0.02, 0.5], color: '#75d9af', solid: false, mechanism: { type: 'plate' } });
  const lights = [[-1.5, -1], [1.5, 1]].map(([x, z], k) => part({ id: `ceiling-${k + 1}`, label: `Plafonnier ${k + 1}`, position: [x, 2.33, z], size: [0.5, 0.12, 0.5],
    color: '#fff1db', solid: false, mechanism: { type: 'light', kind: 'point', style: 'ceiling', intensity: 4, range: 7, on: true } }));
  // The outer opening button is taken off: the arm presses for it.
  const entities = room.entities.filter(entity => entity.id !== 'door-office-1-front');
  const links = room.links.filter(link => link.from !== 'door-office-1-front');
  return roomSchema.parse({
    ...room, lighting: { ambient: 1.1, sun: false },
    entities: [...entities, closet, goal, ...lights],
    links: [...links, { from: 'robot-arm-cell-1-pressed', to: 'door-office-1-open', input: 'a' }],
  });
}
