import { insertPrefab } from './prefabs';
import { createClosedRoom } from './room-builder';
import { type Entity, type Room } from './room';
import { roomSchema } from './room-migrations';

/** The three bays of the north wall, west to east. */
export const SPEAKER_BAYS = ['intercom-code', 'pa-tune', 'speaker-order'] as const;
const ROW = -1.5;
const columns = [-3, 0, 3];

/**
 * Speakers and intercoms (lot 26, docs/engine/30): a 10 × 8 m hall closed to the north by a wall of
 * three doors. West: the intercom gives the digicode's code when R-01 rings (E). Middle: walking
 * up to the door, the horn announces a tune to type on the keypad. East: the call button makes the
 * wall speaker announce the order of three buttons. A ceiling speaker welcomes R-01 at the start.
 */
export function speakerRoom(): Room {
  const shell = createClosedRoom('speaker-lab', 'Haut-parleurs et interphone', { width: 10, depth: 8, height: 2.6 });
  let room: Room = { ...shell, spawn: [0, 0, 2.5] };
  SPEAKER_BAYS.forEach((key, k) => { room = insertPrefab(room, key, [columns[k]!, 0, ROW]); });
  const part = (entity: Record<string, unknown>) => entity as unknown as Entity;
  const fillers = [[-5, -4], [-2, -1], [1, 2], [4, 5]].map(([x0, x1], k) => part({
    id: `wall-${k + 1}`, label: 'Mur', position: [(x0! + x1!) / 2, 1.2, ROW], size: [x1! - x0!, 2.4, 0.12], color: '#536a76', solid: true, finish: 'industrial-wall',
  }));
  const lights = [[-3, 1], [3, 1], [0, 2.5], [0, -3]].map(([x, z], k) => part({ id: `ceiling-${k + 1}`, label: `Plafonnier ${k + 1}`, position: [x, 2.53, z], size: [0.5, 0.12, 0.5],
    color: '#fff1db', solid: false, mechanism: { type: 'light', kind: 'point', style: 'ceiling', intensity: 4, range: 7, on: true } }));
  // Welcome: a ceiling speaker over the start announces itself once R-01 moves off the spawn.
  const welcome = [
    part({ id: 'welcome', label: 'Haut-parleur de plafond', position: [0, 2.57, 1.2], size: [0.3, 0.06, 0.3], color: '#e8eef0', solid: false, model: 'ceiling-speaker',
      mechanism: { type: 'speaker', message: 'Bienvenue. Trois portes, trois voix : écoutez-les.', seconds: 4 } }),
    part({ id: 'start-zone', label: 'Zone de départ', position: [0, 0.25, 1.2], size: [6, 0.5, 1], color: '#75d9af', solid: false, mechanism: { type: 'zone' } }),
  ];
  return roomSchema.parse({
    ...room, lighting: { ambient: 1.1, sun: false }, entities: [...room.entities, ...fillers, ...lights, ...welcome],
    links: [...room.links, { from: 'start-zone', to: 'welcome' }],
  });
}
