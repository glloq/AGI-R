import { kitColliders } from './asset-kit';
import type { Prefab } from './prefabs';
import type { Entity } from './room';

/*
 * Door prefabs (docs/engine/28, lot 23 of docs/38): each one is a bay of wall 2 m wide, 12 cm
 * thick and 2.4 m high along x at local z = 0, with its opening, its leaf (sliding or hinged,
 * drawn moving by the view) and its controls, assembled from kit models. The front is +z: a
 * prefab for the other side of a room is the same one turned by a half turn (`turnedPrefab`).
 */

type Position = Entity['position'];
const WALL = 0.12;
const HEIGHT = 2.4;
const HALF = 1;
/** Depth of the centre of a leaf of thickness `depth` hung on the front face of the wall. */
const onFace = (depth: number) => Number((WALL / 2 + depth / 2 + 0.003).toFixed(4));

const part = (entity: Record<string, unknown>) => entity as unknown as Entity;
function wall(id: string, label: string, x: [number, number], y: [number, number], height = HEIGHT): Entity {
  return part({
    id, label, position: [(x[0] + x[1]) / 2, (y[0] + y[1]) / 2, 0], size: [x[1] - x[0], Math.min(y[1], height) - y[0], WALL],
    color: '#536a76', solid: true, finish: 'industrial-wall',
  });
}

/** The wall of a bay around an opening from x0 to x1, `top` high. */
function bay(x0: number, x1: number, top: number): Entity[] {
  return [
    wall('left', 'Mur à gauche de la porte', [-HALF, x0], [0, HEIGHT]),
    wall('right', 'Mur à droite de la porte', [x1, HALF], [0, HEIGHT]),
    ...(top < HEIGHT ? [wall('over', 'Imposte', [x0, x1], [top, HEIGHT])] : []),
  ];
}

const leaf = (id: string, label: string, position: Position, size: Position, color: string, model: string, mechanism: Record<string, unknown>, more: Record<string, unknown> = {}) =>
  part({ id, label, position, size, color, solid: true, model, mechanism: { type: 'door', travel: [0, 0, 0], ...mechanism }, ...more });
const control = (id: string, label: string, position: Position, size: Position, color: string, model: string, mechanism: Record<string, unknown>, back = false) =>
  part({ id, label, position, size, color, solid: false, model, mechanism, ...(back ? { yaw: 2 } : {}) });
/** Hidden logic gate, on the floor at the right end of the bay. */
const gate = (id: string, label: string, type: 'or' | 'xor' | 'not', x = 0.95) =>
  part({ id, label, position: [x, 0.01, 0.3], size: [0.05, 0.02, 0.05], color: '#444444', solid: false, mechanism: { type }, backstage: true });
/** Presence zone through the opening: the door opens while the robot is within 1.5 m of it. */
const zone = (x: number, width: number) =>
  part({ id: 'presence', label: 'Détecteur de présence', position: [x, 0.25, 0], size: [width, 0.5, 3], color: '#75d9af', solid: false, mechanism: { type: 'zone' } });

/** Opening button on the right of the opening, on the front face (or the back one). */
const opener = (id: string, x: number, back: boolean, mechanism: Record<string, unknown>) =>
  control(id, back ? 'Bouton d’ouverture (arrière)' : 'Bouton d’ouverture', [x, 0.35, (back ? -1 : 1) * onFace(0.04)], [0.15, 0.15, 0.04], '#2f6fd0', 'door-opener', mechanism, back);
/** Two toggles, one on each face, wired through a xor: either one opens or closes the door. */
const toggles = (x: number, model: 'door-opener' | 'wall-switch'): { entities: Entity[]; links: { from: string; to: string; input?: string }[] } => ({
  entities: model === 'door-opener'
    ? [opener('front', x, false, { type: 'switch', initial: false }), opener('back', x, true, { type: 'switch', initial: false })]
    : [false, true].map(back => control(back ? 'back' : 'front', back ? 'Interrupteur (arrière)' : 'Interrupteur', [x, 0.35, (back ? -1 : 1) * onFace(0.035)],
      [0.1, 0.14, 0.035], '#e1a555', 'wall-switch', { type: 'switch', initial: false }, back)),
  links: [{ from: 'front', to: 'toggle', input: 'a' }, { from: 'back', to: 'toggle', input: 'b' }, { from: 'toggle', to: 'door' }],
});
/** Two timed buttons, one on each face, wired through an or. */
const timed = (x: number, seconds: number, model: 'door-opener' | 'wall-button') => ({
  entities: model === 'door-opener'
    ? [opener('front', x, false, { type: 'timed-button', seconds }), opener('back', x, true, { type: 'timed-button', seconds })]
    : [false, true].map(back => control(back ? 'back' : 'front', back ? 'Bouton (arrière)' : 'Bouton', [x, 0.3, (back ? -1 : 1) * onFace(0.05)],
      [0.1, 0.1, 0.05], '#3a8fd8', 'wall-button', { type: 'timed-button', seconds }, back)),
  links: [{ from: 'front', to: 'open', input: 'a' }, { from: 'back', to: 'open', input: 'b' }, { from: 'open', to: 'door' }],
});

const officeControls = timed(0.8, 8, 'door-opener');
const barnControls = toggles(0.92, 'wall-switch');
const bulkheadControls = timed(0.75, 10, 'wall-button');
const rollupControls = toggles(0.8, 'door-opener');
const gateControls = timed(0.7, 6, 'wall-button');
const coldControls = toggles(-0.8, 'door-opener');

export const doorPrefabs: Readonly<Record<string, Prefab>> = {
  'door-office': {
    label: 'Porte battante de bureau (huisserie, boutons d’ouverture)',
    entities: [
      ...bay(-0.6, 0.6, 2.3),
      part({ id: 'frame', label: 'Huisserie', position: [0, 1.15, 0], size: [1.2, 2.3, 0.2], color: '#d9d4c7', solid: true, model: 'door-frame',
        colliders: kitColliders('door-frame', [1.2, 2.3, 0.2]) }),
      leaf('door', 'Porte battante', [0, 1.09, 0], [1, 2.17, 0.05], '#6f8aa3', 'swing-door', { swing: { hinge: '-x', toward: '-z' } }),
      ...officeControls.entities,
      gate('open', 'Un des deux boutons', 'or'),
    ],
    links: officeControls.links,
  },
  'door-double': {
    label: 'Double porte va-et-vient à hublots (détecteur de présence)',
    entities: [
      ...bay(-0.6, 0.6, 2.05),
      leaf('leaf-left', 'Vantail gauche', [-0.3, 1.005, 0], [0.59, 2, 0.05], '#d9d4c7', 'porthole-door', { swing: { hinge: '-x', toward: '-z' } }),
      leaf('leaf-right', 'Vantail droit', [0.3, 1.005, 0], [0.59, 2, 0.05], '#d9d4c7', 'porthole-door', { swing: { hinge: '+x', toward: '-z' } }, { yaw: 2 }),
      zone(0, 1.2),
    ],
    links: [{ from: 'presence', to: 'leaf-left' }, { from: 'presence', to: 'leaf-right' }],
  },
  'door-auto-glass': {
    label: 'Porte vitrée automatique coulissante (détecteur de présence)',
    entities: [
      ...bay(0, 0.8, 2.2),
      leaf('door', 'Porte vitrée', [0.4, 1.105, onFace(0.05)], [0.9, 2.2, 0.05], '#b9c2c7', 'glass-door', { travel: [-0.9, 0, 0], seconds: 0.6 }),
      part({ id: 'rail', label: 'Caisson du mécanisme', position: [0, 2.25, onFace(0.05)], size: [2, 0.06, 0.05], color: '#3a4148', solid: false, model: 'door-rail' }),
      zone(0.4, 1),
    ],
    links: [{ from: 'presence', to: 'door' }],
  },
  'door-barn': {
    label: 'Porte de grange coulissante sur rail (interrupteurs)',
    entities: [
      ...bay(0, 0.8, 2.1),
      // The wheels roll on the rail behind the leaf's top: rail top 2.073 m, under the wheels.
      leaf('door', 'Porte de grange', [0.4, 1.105, onFace(0.1)], [0.9, 2.2, 0.1], '#8a5a3a', 'barn-door', { travel: [-0.9, 0, 0], seconds: 1.4 }),
      part({ id: 'rail', label: 'Rail de la porte', position: [0, 2.067, onFace(0.05)], size: [2, 0.06, 0.05], color: '#3a4148', solid: false, model: 'door-rail' }),
      ...barnControls.entities,
      gate('toggle', 'L’un ou l’autre interrupteur', 'xor'),
    ],
    links: barnControls.links,
  },
  'door-cell': {
    label: 'Grille de cellule coulissante (carte d’accès)',
    entities: [
      ...bay(0, 0.8, 2.1),
      leaf('door', 'Grille de cellule', [0.4, 1.055, onFace(0.06)], [0.9, 2.1, 0.06], '#3a4148', 'cell-bars', { travel: [-0.9, 0, 0], seconds: 1.2 }),
      control('reader', 'Lecteur de carte', [0.92, 0.4, onFace(0.04)], [0.08, 0.14, 0.04], '#3a4148', 'badge-reader', { type: 'socket', item: 'card' }),
      part({ id: 'card', label: 'Carte d’accès', position: [0.5, 0.003, 1.2], size: [0.1, 0.006, 0.065], color: '#2f7fd0', solid: false, model: 'access-card', mechanism: { type: 'item' } }),
    ],
    links: [{ from: 'reader', to: 'door' }],
  },
  'door-vault': {
    label: 'Porte de coffre ronde battante (digicode)',
    entities: [
      ...bay(-0.3, 0.3, 0.6),
      leaf('door', 'Porte de coffre', [0, 0.705, onFace(0.35)], [1.4, 1.4, 0.35], '#7d8790', 'vault-door', { swing: { hinge: '-x', toward: '+z' }, seconds: 2.5 }),
      control('keypad', 'Digicode du coffre', [0.85, 0.4, onFace(0.05)], [0.16, 0.24, 0.05], '#58d8a0', 'digicode', { type: 'terminal', prompt: 'Code du coffre ?', answers: ['0451'] }),
      part({ id: 'code', label: 'Code noté', position: [0.85, 0.72, WALL / 2 + 0.006], size: [0.22, 0.12, 0.01], color: '#efe6c8', solid: false,
        mechanism: { type: 'decal', facing: '+z', content: 'text', text: 'COFFRE\n0451', clue: true, reveal: 'always', frame: 'none' } }),
    ],
    links: [{ from: 'keypad', to: 'door' }],
  },
  'door-bulkhead': {
    label: 'Porte étanche battante (boutons temporisés)',
    entities: [
      ...bay(-0.33, 0.33, 1.65),
      leaf('door', 'Porte étanche', [0, 0.905, onFace(0.12)], [0.8, 1.8, 0.12], '#5f7a6c', 'bulkhead-door', { swing: { hinge: '+x', toward: '+z' }, seconds: 1.6 }),
      ...bulkheadControls.entities.map(entity => ({ ...entity, position: [-entity.position[0], entity.position[1], entity.position[2]] as Position })),
      gate('open', 'Un des deux boutons', 'or'),
    ],
    links: bulkheadControls.links,
  },
  'door-rollup': {
    label: 'Rideau métallique qui monte au plafond (boutons)',
    entities: [
      ...bay(-0.5, 0.5, 2.2),
      leaf('door', 'Rideau métallique', [0, 1.105, onFace(0.08)], [1.2, 2.2, 0.08], '#9aa3a9', 'rollup-door', { travel: [0, 2.25, 0], seconds: 2.5 }),
      ...rollupControls.entities,
      gate('toggle', 'L’un ou l’autre bouton', 'xor'),
    ],
    links: rollupControls.links,
  },
  'door-fire': {
    label: 'Porte coupe-feu, ouverte, qui se ferme sur alarme',
    entities: [
      ...bay(0, 0.8, 2.1),
      leaf('door', 'Porte coupe-feu', [0.4, 1.055, onFace(0.08)], [0.9, 2.1, 0.08], '#b8322a', 'fire-door', { travel: [-0.9, 0, 0], seconds: 1.8 }),
      control('alarm', 'Déclencheur d’alarme', [0.92, 0.35, onFace(0.05)], [0.1, 0.1, 0.05], '#c0392b', 'wall-button', { type: 'switch', initial: false }),
      gate('clear', 'Pas d’alarme', 'not'),
    ],
    links: [{ from: 'alarm', to: 'clear' }, { from: 'clear', to: 'door' }],
  },
  'door-gate': {
    label: 'Portillon bas dans une clôture (boutons temporisés)',
    entities: [
      wall('left', 'Clôture gauche', [-HALF, -0.45], [0, 1], 1),
      wall('right', 'Clôture droite', [0.45, HALF], [0, 1], 1),
      leaf('door', 'Portillon', [0, 0.505, 0], [0.88, 1, 0.05], '#2f6b4a', 'low-gate', { swing: { hinge: '-x', toward: '-z' } }),
      ...gateControls.entities,
      gate('open', 'Un des deux boutons', 'or'),
    ],
    links: gateControls.links,
  },
  'door-cold-room': {
    label: 'Porte de chambre froide battante (boutons)',
    entities: [
      ...bay(-0.45, 0.45, 1.95),
      leaf('door', 'Porte de chambre froide', [0, 1.005, onFace(0.12)], [1, 2, 0.12], '#e8eef0', 'cold-room-door', { swing: { hinge: '+x', toward: '+z' }, seconds: 1.5 }),
      ...coldControls.entities,
      gate('toggle', 'L’un ou l’autre bouton', 'xor', -0.95),
    ],
    links: coldControls.links,
  },
};

/** A side after a half turn about the vertical: x and z change sign, up and down stay. */
const flip = (side: string) => (side[1] === 'y' ? side : `${side[0] === '+' ? '-' : '+'}${side[1]}`);

/**
 * The same prefab turned by a half turn about the vertical through its origin: for a wall whose
 * front faces −z. Positions, travels, hinges and decals turn with it; sizes stay (half turn).
 */
export function turnedPrefab(prefab: Prefab): Prefab {
  return {
    ...prefab,
    entities: prefab.entities.map(entity => {
      const copy = structuredClone(entity);
      copy.position = [-entity.position[0], entity.position[1], -entity.position[2]];
      const mechanism = copy.mechanism;
      if (mechanism?.type !== 'decal') copy.yaw = ((entity.yaw ?? 0) + 2) % 4;
      if (mechanism?.type === 'door') {
        mechanism.travel = [-mechanism.travel[0], mechanism.travel[1], -mechanism.travel[2]];
        if (mechanism.swing) mechanism.swing = { hinge: flip(mechanism.swing.hinge), toward: flip(mechanism.swing.toward) } as typeof mechanism.swing;
      }
      if (mechanism?.type === 'decal') mechanism.facing = flip(mechanism.facing) as typeof mechanism.facing;
      // Collider corners are fractions of the world box: a half turn mirrors them on x and z.
      if (entity.colliders) {
        copy.colliders = entity.colliders.map(({ min, max }) => ({
          min: [1 - max[0], min[1], 1 - max[2]], max: [1 - min[0], max[1], 1 - min[2]],
        }));
      }
      return copy;
    }),
    children: prefab.children?.map(child => ({ ...child, offset: [-child.offset[0], child.offset[1], -child.offset[2]] })),
  };
}

/** Building blocks of the door bays, shared with the second series (door-prefabs-2.ts). */
export { bay, control, gate, leaf, onFace, opener, part, timed, wall, WALL };
