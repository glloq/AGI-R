import { ROOM_THEMES } from '../src/content/floor-plan-data';
import type { Entity, FloorPlanInput, Room } from '../src/content/room';
import { content, demoRoom, say } from '../src/content/demos/demo-kit';

const plan: FloorPlanInput = {
  version: 1, height: 2.8, wall: 0.15, ambience: { level: 0.8, shadows: false },
  rooms: ([['hall', 'Hall', 0, 0, 9, 7], ['reserve', 'Réserve', 9, 0, 6, 7]] as const).map(([id, label, x, z, width, depth]) => ({
    id, label, x, z, width, depth, theme: 'storage' as const, light: 'cold' as const, fixtures: { kind: 'glow' as const },
    floor: ROOM_THEMES.storage.floor, ceiling: ROOM_THEMES.storage.ceiling, walls: ROOM_THEMES.storage.walls,
  })),
  doors: [{ id: 'passage', x: 9, z: 3.5, kind: 'passage', width: 1.2 }],
};

export const slime = (id: string, label: string, [x, z]: readonly [number, number], temper: 'curious' | 'hunter', more: object = {}): Entity => ({
  id, label, shape: 'box', position: [x, 0.35, z], size: [0.7, 0.7, 0.7], color: '#ef1b17', solid: true, slime: { temper, ...more },
} as Entity);
const crate = (id: string, [x, z]: readonly [number, number], [w, d]: readonly [number, number] = [1, 1]): Entity => ({
  id, label: 'Caisse', shape: 'box', position: [x, 0.5, z], size: [w, 1, d], color: '#9a7b4f', solid: true,
} as Entity);

/** The slimes' test ground (docs/147): a hall and a store, a curious one, a hunter, a sleeper. */
export function slimeRoom(): Room {
  return demoRoom(plan, 'essai-slime', 'Essai slime', {
    spawn: [1.2, 0, 5.8],
    settings: {
      capabilities: { lamp: 'start', jump: 'start', camera: 'off', projector: 'off', gripper: 'off' },
      loading: { title: 'Essai slime', mode: 'mix', transmissions: [] },
    },
    entities: structure => {
      const { entities, add } = content(structure);
      add(
        crate('caisse-1', [4.5, 3.5]), crate('caisse-2', [6.2, 1.4]), crate('mur-u', [2.2, 2], [2, 0.3]),
        crate('caisse-3', [12, 2], [2.4, 0.4]),
        slime('curieux', 'Slime curieux', [6.5, 5.6], 'curious'),
        slime('chasseur', 'Slime chasseur', [13.5, 5.5], 'hunter', { sight: 5 }),
        slime('dormeur', 'Slime endormi', [13, 1], 'curious', { sight: 2 }),
      );
      return entities;
    },
    reactions: [
      { id: 'vu', label: 'Repéré', once: true, when: [{ on: 'slime', entity: 'chasseur', event: 'sees' }], do: [say('Le slime de la réserve vous a vu !')] },
      { id: 'attrape', label: 'Attrapé', when: [{ on: 'slime', entity: 'chasseur', event: 'touches' }], do: [{ do: 'lose', text: 'Attrapé par le slime' }] },
    ],
  });
}
