import { insertPrefab } from './prefabs';
import { createClosedRoom } from './room-builder';
import { type Entity, type Room } from './room';
import { roomSchema } from './room-migrations';

/**
 * Basic puzzle objects of lot 22 (docs/38), each one drawn for the mechanism it carries, in one
 * closed room of 8 × 6 m:
 * - north-west, a wall switch lights a UV lamp that reveals the padlock code;
 * - the three wheels of the padlock open the cage that holds a screwdriver;
 * - the safe opens with its digicode (code on the floor, under the robot lamp) and holds a card;
 * - the card goes into the badge reader by the west door;
 * - north-east, a closet behind a partition: a robot flap on a timed button, and a ventilation
 *   grille held by a screw that the screwdriver takes out.
 */
export function puzzleBasicsRoom(): Room {
  const shell = createClosedRoom('puzzle-basics-lab', 'Objets d’énigme de base', { width: 8, depth: 6, height: 2.4 });
  let room: Room = { ...shell, spawn: [0, 0, 1.5] };
  room = insertPrefab(room, 'uv-clue', [-3.3, 0, -3]);
  room = insertPrefab(room, 'combination-padlock', [-2.1, 0, -3]);
  room = insertPrefab(room, 'model-safe', [-0.55, 0, -3]);
  room = insertPrefab(room, 'robot-flap', [1.3, 0, -1.2]);
  room = insertPrefab(room, 'vent-passage', [3.1, 0, -1.2]);
  // The grille's screw takes the screwdriver of the padlock cage: the vent prefab's own one goes.
  const entities = room.entities.filter(entity => entity.id !== 'vent-passage-1-tool').map(entity =>
    entity.id === 'vent-passage-1-screw' ? { ...entity, mechanism: { type: 'socket', item: 'combination-padlock-1-tool' } } as Entity : entity);
  const part = (entity: Record<string, unknown>) => entity as unknown as Entity;
  return roomSchema.parse({
    ...room,
    lighting: { ambient: 1.15, sun: false },
    entities: [
      ...entities,
      // Two ceiling lights: the UV lamp stays the only light that reveals the padlock code.
      ...[-2, 1.5].map((x, k) => part({ id: `ceiling-${k + 1}`, label: `Plafonnier ${k + 1}`, position: [x, 2.33, 0.3], size: [0.5, 0.12, 0.5], color: '#fff1db', solid: false,
        mechanism: { type: 'light', kind: 'point', style: 'ceiling', intensity: 4, range: 6, on: true } })),
      // West wall of the closet: 12 cm thick, from the north wall to the flap partition.
      part({ id: 'closet-wall', label: 'Cloison du réduit', position: [0.34, 1.2, -2.13], size: [0.12, 2.4, 1.74], color: '#536a76', solid: true, finish: 'industrial-wall' }),
      part({ id: 'goal', label: 'Plaque du réduit', position: [1.3, 0.01, -2.2], size: [0.5, 0.02, 0.5], color: '#75d9af', solid: false, mechanism: { type: 'plate' } }),
      // West wall: the card reader and the door it opens.
      part({ id: 'reader', label: 'Lecteur de carte', position: [-3.98, 0.35, 0.4], size: [0.04, 0.14, 0.08], color: '#3a4148', solid: false, yaw: 1,
        mechanism: { type: 'socket', item: 'model-safe-1-card' }, model: 'badge-reader' }),
      part({ id: 'exit', label: 'Porte de sortie', position: [-3.935, 0.45, 1.2], size: [0.13, 0.9, 0.8], color: '#dd8050', solid: true, yaw: 1,
        mechanism: { type: 'door', travel: [0, 0.95, 0] }, model: 'blast-door' }),
    ],
    links: [...room.links, { from: 'reader', to: 'exit', input: 'in' }],
  });
}
