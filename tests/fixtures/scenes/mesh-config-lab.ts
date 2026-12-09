import { createClosedRoom } from '../../../src/content/room-builder';
import { type Entity, type Room } from '../../../src/content/room';
import { roomSchema } from '../../../src/content/room-migrations';
import { applyRoomStyle } from '../../../src/content/room-styles';

type Vec3 = [number, number, number];
type Collider = NonNullable<Entity['colliders']>[number];

/**
 * Collision boxes of the table below at « Mesh précis » (fractions of its box), as the editor bakes
 * them from the kit mesh (`bakeEntity`, tests/mesh-config-lab.test.ts checks they still match):
 * four legs and the top, the space under it left free for R-01.
 */
export const TABLE_PRECISE: Collider[] = [
  { min: [0, 0, 0], max: [0.125, 1, 0.125] }, { min: [0.875, 0, 0], max: [1, 1, 0.125] },
  { min: [0, 0, 0.875], max: [0.125, 1, 1] }, { min: [0.875, 0, 0.875], max: [1, 1, 1] },
  { min: [0.125, 0.875, 0], max: [0.875, 1, 1] }, { min: [0, 0.875, 0.125], max: [0.125, 1, 0.875] },
  { min: [0.875, 0.875, 0.125], max: [1, 1, 0.875] },
];

/** A box standing on the floor at (x, z). */
const prop = (id: string, label: string, [x, z]: [number, number], [w, h, d]: Vec3, color: string, extra: Partial<Entity> = {}): Entity => ({
  id, label, position: [x, h / 2, z], size: [w, h, d], color, solid: true, ...extra,
} as Entity);

/**
 * « Config Mesh » (ADR 0079): one object for each mesh kind and each subsystem setting, to check
 * in play and in the editor (marks in the scene tree, « Voir les collisions »):
 * - a table whose collision follows its mesh (« Mesh précis », locked): R-01 drives under it;
 * - a desk with the kit's simplified boxes, a plant that is visual only (no collider, no test);
 * - a zone that lights the green lamp while the robot is in it (trigger);
 * - a glass pane that stops the robot but lets the lamp's light through (lasers and projector off);
 * - a ghost curtain the robot crosses (collision with the robot off), still keeping the camera out;
 * - an invisible wall (mesh hidden in play) that still blocks;
 * - a crate made dynamic from the inspector: the robot pushes it.
 * The partitions reach the ceiling (no half wall in a Lab room).
 */
export function meshConfigRoom(): Room {
  const shell = createClosedRoom('mesh-config-lab', 'Config Mesh', { width: 10, depth: 8, height: 3 });
  const entities: Entity[] = [
    prop('table', 'Table (mesh précis, verrouillé)', [-3, -2], [1.4, 0.75, 0.8], '#8a6440', { model: 'table', colliders: TABLE_PRECISE, mesh: { geometric: true, lod: 'precise', lock: true } }),
    prop('desk', 'Bureau (collision simplifiée)', [-0.6, -3], [1.4, 0.75, 0.7], '#6c7a80', { model: 'desk', colliders: [
      { min: [0, 0.94, 0], max: [1, 1, 1] }, { min: [0.67, 0, 0.04], max: [0.97, 0.94, 0.96] },
      { min: [0, 0, 0.04], max: [0.05, 0.94, 0.96] }, { min: [0.06, 0.52, 0.04], max: [0.64, 0.94, 0.09] },
    ] }),
    prop('plant', 'Plante (visuel)', [1.6, -3.2], [0.5, 0.9, 0.5], '#4f8a4a', { model: 'plant', solid: false }),
    { id: 'zone', label: 'Zone (déclencheur)', position: [3, 0.25, -2], size: [1.6, 0.5, 1.6], color: '#f2c94c', solid: false, mechanism: { type: 'zone' } } as Entity,
    { id: 'lamp', label: 'Voyant de la zone', position: [3, 1.4, -3.94], size: [0.3, 0.18, 0.12], color: '#56d9ac', solid: false, mechanism: { type: 'lamp' } } as Entity,
    prop('glass', 'Vitre (laisse passer la lumière)', [0, 0.6], [2.4, 3, 0.06], '#9fd3e6', { mesh: { optics: false }, castShadow: false }),
    prop('ghost', 'Rideau (le robot le traverse)', [-3, 1.6], [1.6, 3, 0.08], '#b07ad6', { mesh: { robot: false } }),
    prop('invisible', 'Mur invisible (bloque en jeu)', [3, 1.6], [1.6, 3, 0.12], '#d66a6a', { mesh: { hidden: true } }),
    prop('crate', 'Caisse (dynamique : poussée)', [1, -1.2], [0.5, 0.5, 0.5], '#9b7b55', { model: 'cargo-crate', mechanism: { type: 'push-block', weight: 10 } }),
    { id: 'board', label: 'Panneau · Config Mesh', position: [-1.2, 1.5, 3.94], size: [3, 0.9, 0.01], color: '#15222c', solid: false,
      mechanism: { type: 'decal', facing: '-z', content: 'document', frame: 'none', clue: true, reveal: 'always', document: { title: 'Config Mesh', style: 'panel', lines: [
        'Passez sous la table, poussez la caisse, entrez',
        'dans la zone jaune. Le rideau violet se traverse,',
        'la vitre arrête le robot mais pas la lumière.',
      ] } } } as Entity,
  ];
  const room = roomSchema.parse({
    ...shell,
    spawn: [0, 0, 2.6],
    entities: [...shell.entities, ...entities],
    links: [{ from: 'zone', to: 'lamp', input: 'in' }],
  });
  return roomSchema.parse(applyRoomStyle(room, 'workshop'));
}
