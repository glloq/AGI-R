import { bay, control, gate, leaf, onFace, opener, part, timed, wall, WALL } from './door-prefabs';
import type { Prefab } from './prefabs';
import type { Entity } from './room';

/*
 * Door prefabs, second series (lot 24 of docs/38, docs/engine/28, ADR 0066): same bays as the
 * first series (2 m of wall along x at local z = 0, front +z, `turnedPrefab` for the other side),
 * with leaves that slide into the wall or the ceiling or turn about a horizontal hinge line, and
 * new ways of opening them: interlocked airlock, handwheel, lever, fuse, key in a floor cache,
 * button order, crate on a plate, photocell lit by R-01's lamp, frontal scanner. Every door that
 * R-01 can go through has a way back from behind.
 */

type Position = Entity['position'];
type Link = { from: string; to: string; input?: string };

/** Hidden logic block at `x` along the floor of the front strip (shown in the editor only). */
const logic = (id: string, label: string, mechanism: Record<string, unknown>, x: number) =>
  part({ id, label, position: [x, 0.01, 0.3], size: [0.05, 0.02, 0.05], color: '#444444', solid: false, mechanism, backstage: true });
/** A wall of the airlock chamber along z, from `z0` to `z1`, at `x`. */
const side = (id: string, label: string, x: number, z0: number, z1: number) =>
  part({ id, label, position: [x, 1.2, (z0 + z1) / 2], size: [WALL, 2.4, z1 - z0], color: '#536a76', solid: true, finish: 'industrial-wall' });
/** A wall along x at depth `z` (the inner wall of the airlock). */
const along = (entity: Entity, z: number): Entity => ({ ...entity, position: [entity.position[0], entity.position[1], z] as Position });
/** A painted digit or note on the front face of the wall. */
const note = (id: string, label: string, x: number, y: number, w: number, h: number, text: string, clue = false) =>
  part({ id, label, position: [x, y, WALL / 2 + 0.006], size: [w, h, 0.01], color: '#efe6c8', solid: false,
    mechanism: { type: 'decal', facing: '+z', content: 'text', text, clue, reveal: 'always', frame: 'none' } });

/** Floor cache centred on (x, z): four curbs 12 cm high, the lid on top, the key inside. */
function cache(x: number, z: number): Entity[] {
  const curb = (id: string, dx: number, dz: number, size: Position) =>
    part({ id: `curb-${id}`, label: 'Bordure de la trappe', position: [x + dx, 0.06, z + dz], size, color: '#5f6b75', solid: true });
  return [
    curb('north', 0, -0.24, [0.52, 0.12, 0.04]), curb('south', 0, 0.24, [0.52, 0.12, 0.04]),
    curb('west', -0.24, 0, [0.04, 0.12, 0.44]), curb('east', 0.24, 0, [0.04, 0.12, 0.44]),
    leaf('lid', 'Trappe de sol', [x, 0.14, z], [0.52, 0.04, 0.52], '#7d8790', 'floor-hatch', { swing: { hinge: '-z', toward: '+y' } }),
    part({ id: 'key', label: 'Clé', position: [x, 0.02, z], size: [0.16, 0.04, 0.08], color: '#e1b12c', solid: false, model: 'key', mechanism: { type: 'item' } }),
  ];
}

/** A hood around a photocell at (x, y) on the front face: R-01's lamp reaches it from the front, the ceiling lights do not. */
function hood(x: number, y: number): Entity[] {
  const depth = 0.34;
  const z = WALL / 2 + depth / 2;
  const plate = (id: string, position: Position, size: Position) =>
    part({ id: `hood-${id}`, label: 'Visière de la cellule', position, size, color: '#2c343a', solid: true, finish: 'industrial-wall' });
  return [
    plate('top', [x, y + 0.13, z], [0.3, 0.03, depth]),
    plate('left', [x - 0.135, y, z], [0.03, 0.23, depth]),
    plate('right', [x + 0.135, y, z], [0.03, 0.23, depth]),
  ];
}

/** The back opening button (timed) and the or block that adds it to `from` for door(s) `to`. */
function wayBack(from: string, to: readonly string[], x = 0.75, seconds = 6): { entities: Entity[]; links: Link[] } {
  return {
    entities: [opener('back', x, true, { type: 'timed-button', seconds }), gate('open', 'Commande ou bouton arrière', 'or', 0.88)],
    links: [{ from, to: 'open', input: 'a' }, { from: 'back', to: 'open', input: 'b' }, ...to.map(target => ({ from: 'open', to: target }))],
  };
}

const AIRLOCK_DEPTH = 1.6;
const officeLeaf = (hinge: '-x' | '+x') => leaf('door', 'Porte battante', [0, 1.04, 0], [0.98, 2.08, 0.05], '#6f8aa3', 'swing-door',
  { swing: { hinge, toward: '-z' } }, hinge === '+x' ? { yaw: 2 } : {});

const elevatorBack = timed(0.75, 8, 'wall-button');
const tiltControls = timed(0.55, 6, 'door-opener');
const portcullisBack = wayBack('raised', ['gate'], 0.8, 8);
const fuseBack = wayBack('box', ['door']);
const keyBack = wayBack('lock', ['door']);
const patternBack = wayBack('order', ['door']);
const crateBack = wayBack('plate', ['door']);
const photocellBack = wayBack('hold', ['door']);
const scannerBack = wayBack('hold', ['door']);

export const doorPrefabs2: Readonly<Record<string, Prefab>> = {
  'door-airlock': {
    label: 'Sas interverrouillé (deux portes, jamais ouvertes ensemble)',
    entities: [
      ...bay(-0.4, 0.4, 2.1),
      leaf('outer', 'Porte extérieure du sas', [0, 1.05, onFace(0.1)], [0.84, 2.1, 0.1], '#c9ced2', 'airlock-door', { travel: [0, 2.1, 0], seconds: 1.6 }),
      side('chamber-west', 'Paroi ouest du sas', -0.56, -AIRLOCK_DEPTH + WALL / 2, -WALL / 2),
      side('chamber-east', 'Paroi est du sas', 0.56, -AIRLOCK_DEPTH + WALL / 2, -WALL / 2),
      along(wall('inner-left', 'Mur intérieur du sas', [-0.62, -0.4], [0, 2.4]), -AIRLOCK_DEPTH),
      along(wall('inner-right', 'Mur intérieur du sas', [0.4, 0.62], [0, 2.4]), -AIRLOCK_DEPTH),
      along(wall('inner-over', 'Imposte intérieure', [-0.4, 0.4], [2.1, 2.4]), -AIRLOCK_DEPTH),
      leaf('inner', 'Porte intérieure du sas', [0, 1.05, -AIRLOCK_DEPTH - onFace(0.1)], [0.84, 2.1, 0.1], '#c9ced2', 'airlock-door', { travel: [0, 2.1, 0], seconds: 1.6 }),
      opener('call-out', 0.65, false, { type: 'timed-button', seconds: 6 }),
      // In the chamber, on its east wall: one button for each door.
      control('chamber-out', 'Bouton du sas : porte extérieure', [0.48, 0.35, -0.45], [0.04, 0.15, 0.15], '#2f6fd0', 'door-opener', { type: 'timed-button', seconds: 6 }),
      control('chamber-in', 'Bouton du sas : porte intérieure', [0.48, 0.35, -1.15], [0.04, 0.15, 0.15], '#2f6fd0', 'door-opener', { type: 'timed-button', seconds: 6 }),
      control('call-in', 'Appel du sas (arrière)', [0.51, 0.35, -AIRLOCK_DEPTH - onFace(0.04)], [0.15, 0.15, 0.04], '#2f6fd0', 'door-opener', { type: 'timed-button', seconds: 6 }),
      control('cycle', 'Pupitre de cycle', [-0.4, 1.3, -0.8], [0.08, 0.4, 0.3], '#d9dde0', 'airlock-panel', { type: 'lamp' }),
      logic('want-out', 'Demande : porte extérieure', { type: 'or' }, 0.95),
      logic('want-in', 'Demande : porte intérieure', { type: 'or' }, 0.88),
      logic('out-free', 'Porte intérieure non demandée', { type: 'not' }, 0.81),
      logic('in-free', 'Porte extérieure non demandée', { type: 'not' }, 0.74),
      logic('open-out', 'Ouvrir la porte extérieure', { type: 'and' }, 0.67),
      logic('open-in', 'Ouvrir la porte intérieure', { type: 'and' }, 0.6),
    ].map(entity => (['chamber-out', 'chamber-in'].includes(entity.id) ? { ...entity, yaw: 3 } : entity.id === 'call-in' ? { ...entity, yaw: 2 } : entity.id === 'cycle' ? { ...entity, yaw: 1 } : entity)),
    links: [
      { from: 'call-out', to: 'want-out', input: 'a' }, { from: 'chamber-out', to: 'want-out', input: 'b' },
      { from: 'call-in', to: 'want-in', input: 'a' }, { from: 'chamber-in', to: 'want-in', input: 'b' },
      { from: 'want-in', to: 'out-free' }, { from: 'want-out', to: 'in-free' },
      { from: 'want-out', to: 'open-out', input: 'a' }, { from: 'out-free', to: 'open-out', input: 'b' },
      { from: 'want-in', to: 'open-in', input: 'a' }, { from: 'in-free', to: 'open-in', input: 'b' },
      { from: 'open-out', to: 'outer' }, { from: 'open-in', to: 'inner' },
      // The panel lights while a door is commanded: the cycle is running.
      { from: 'want-out', to: 'cycle' },
    ],
  },
  'door-elevator': {
    label: 'Portes palières d’ascenseur à deux vantaux (bouton d’appel)',
    entities: [
      ...bay(-0.5, 0.5, 2.1),
      // The leaves slide into pockets of the wall, one on each side.
      leaf('leaf-left', 'Vantail gauche', [-0.25, 1.05, 0], [0.5, 2.1, 0.05], '#a9b3b9', 'elevator-leaf', { travel: [-0.49, 0, 0], seconds: 1.2 }),
      leaf('leaf-right', 'Vantail droit', [0.25, 1.05, 0], [0.5, 2.1, 0.05], '#a9b3b9', 'elevator-leaf', { travel: [0.49, 0, 0], seconds: 1.2 }, { yaw: 2 }),
      ...elevatorBack.entities,
      gate('open', 'Un des deux boutons d’appel', 'or'),
      control('lantern', 'Voyant d’arrivée', [0, 2.24, onFace(0.1)], [0.2, 0.12, 0.1], '#e0b030', 'signal-lamp', { type: 'lamp' }),
    ],
    links: [...elevatorBack.links.filter(link => link.to !== 'door'), { from: 'open', to: 'leaf-left' }, { from: 'open', to: 'leaf-right' }, { from: 'open', to: 'lantern' }],
  },
  'door-portcullis': {
    label: 'Herse levée au volant (quatre crans)',
    entities: [
      ...bay(-0.6, 0.6, 2.2),
      leaf('gate', 'Herse', [0, 1.1, 0], [1.18, 2.2, 0.1], '#3d4247', 'portcullis', { travel: [0, 2.1, 0], seconds: 2.5 }),
      control('wheel', 'Volant de la herse', [0.8, 0.3, onFace(0.12)], [0.36, 0.36, 0.12], '#c0392b', 'handwheel', { type: 'crank', axis: 'z', stops: 4 }),
      logic('raised', 'Volant au quatrième cran', { type: 'compare', mode: 'equal', value: 4 }, 0.6),
      note('marks', 'Crans du volant', 0.8, 0.58, 0.22, 0.1, 'CRANS\n1 2 3 4'),
      ...portcullisBack.entities,
    ],
    links: [{ from: 'wheel', to: 'raised' }, ...portcullisBack.links],
  },
  'barrier-gate': {
    label: 'Barrière levante (lisse sur charnière horizontale)',
    entities: [
      wall('left', 'Mur à gauche de la barrière', [-1, -0.95], [0, 2.4]),
      wall('post-over', 'Mur au-dessus du fût', [-0.95, -0.65], [0.5, 2.4]),
      wall('over', 'Linteau', [-0.65, 0.95], [2.2, 2.4]),
      wall('right', 'Mur à droite de la barrière', [0.95, 1], [0, 2.4]),
      control('post', 'Fût de la barrière', [-0.8, 0.25, 0], [0.3, 0.5, 0.3], '#e0b030', 'barrier-post', { type: 'lamp' }),
      leaf('arm', 'Lisse de la barrière', [0.075, 0.37, 0.193], [1.75, 0.08, 0.08], '#c0392b', 'barrier-arm', { swing: { hinge: '-x', toward: '+y' }, seconds: 1.5 }),
      control('front', 'Bouton de la barrière', [-0.8, 0.18, 0.178], [0.1, 0.1, 0.05], '#3a8fd8', 'wall-button', { type: 'timed-button', seconds: 8 }),
      control('back', 'Bouton de la barrière (arrière)', [-0.8, 0.18, -0.178], [0.1, 0.1, 0.05], '#3a8fd8', 'wall-button', { type: 'timed-button', seconds: 8 }),
      gate('open', 'Un des deux boutons', 'or'),
    ].map(entity => (entity.id === 'back' ? { ...entity, yaw: 2 } : entity.id === 'post' ? { ...entity, solid: true } : entity)),
    links: [{ from: 'front', to: 'open', input: 'a' }, { from: 'back', to: 'open', input: 'b' }, { from: 'open', to: 'arm' }, { from: 'open', to: 'post' }],
  },
  'door-drawbridge': {
    label: 'Pont-levis abaissé au levier (charnière au sol)',
    entities: [
      ...bay(-0.6, 0.6, 1.6),
      leaf('bridge', 'Pont-levis', [0, 0.8, 0], [1.18, 1.6, 0.08], '#8a5a3a', 'drawbridge', { swing: { hinge: '-y', toward: '+z' }, seconds: 2.5 }),
      control('lever', 'Levier du pont-levis', [0.82, 0.3, onFace(0.1)], [0.1, 0.4, 0.1], '#c0392b', 'lever', { type: 'lever', axis: 'x', detents: [-0.6, 0.6] }),
      logic('lowered', 'Levier abaissé', { type: 'compare', mode: 'equal', value: 2 }, 0.95),
      opener('back', 0.75, true, { type: 'switch', initial: false }),
      gate('toggle', 'Levier ou interrupteur arrière', 'xor', 0.88),
    ],
    links: [{ from: 'lever', to: 'lowered' }, { from: 'lowered', to: 'toggle', input: 'a' }, { from: 'back', to: 'toggle', input: 'b' }, { from: 'toggle', to: 'bridge' }],
  },
  'door-photocell': {
    label: 'Porte à cellule photoélectrique (lampe du robot)',
    entities: [
      ...bay(-0.5, 0.5, 2.1),
      officeLeaf('-x'),
      control('cell', 'Cellule photoélectrique', [0.75, 0.36, onFace(0.12)], [0.18, 0.18, 0.12], '#2c343a', 'light-sensor', { type: 'light-sensor', robotLamp: true }),
      ...hood(0.75, 0.36),
      note('hint', 'Pictogramme de la cellule', 0.75, 0.62, 0.2, 0.1, 'LAMPE'),
      // Lit once, the door stays open: R-01's lamp follows its heading, not the doorway.
      logic('hold', 'Cellule éclairée une fois', { type: 'latch', initial: false }, 0.95),
      ...photocellBack.entities,
    ],
    links: [{ from: 'cell', to: 'hold', input: 'set' }, ...photocellBack.links],
  },
  'hatch-tilt': {
    label: 'Trappe basculante à hauteur de robot (charnière en haut)',
    entities: [
      ...bay(-0.3, 0.3, 0.55),
      leaf('door', 'Trappe basculante', [0, 0.275, 0], [0.58, 0.55, 0.04], '#7d8790', 'tilt-hatch', { swing: { hinge: '+y', toward: '-z' } }),
      ...tiltControls.entities,
      gate('open', 'Un des deux boutons', 'or'),
    ],
    links: tiltControls.links,
  },
  'door-fuse': {
    label: 'Porte blindée alimentée par un fusible',
    entities: [
      ...bay(-0.45, 0.45, 2.1),
      leaf('door', 'Porte blindée', [0, 1.05, onFace(0.1)], [0.88, 2.1, 0.1], '#c9ced2', 'airlock-door', { travel: [0, 2.1, 0], seconds: 2 }),
      control('box', 'Boîte à fusibles', [0.73, 0.38, onFace(0.12)], [0.3, 0.36, 0.12], '#8d979e', 'fuse-box', { type: 'socket', item: 'fuse' }),
      part({ id: 'fuse', label: 'Fusible', position: [-0.6, 0.02, 1.1], size: [0.12, 0.04, 0.04], color: '#e9e1cf', solid: false, model: 'fuse', mechanism: { type: 'item' } }),
      ...fuseBack.entities,
    ],
    links: fuseBack.links,
  },
  'door-key': {
    label: 'Porte à clé, la clé dans une trappe de sol',
    entities: [
      ...bay(-0.5, 0.5, 2.1),
      officeLeaf('+x'),
      control('lock', 'Serrure', [-0.75, 0.38, onFace(0.12)], [0.2, 0.3, 0.12], '#c9a227', 'keyhole', { type: 'socket', item: 'key' }),
      control('lid-switch', 'Interrupteur de la trappe', [0.75, 0.35, onFace(0.035)], [0.1, 0.14, 0.035], '#e1a555', 'wall-switch', { type: 'switch', initial: false }),
      // The cache, away from the doorway: a low curb around a square of floor, its lid hinged on the wall side.
      ...cache(-0.45, 1.4),
      ...keyBack.entities,
    ],
    links: [{ from: 'lid-switch', to: 'lid' }, ...keyBack.links],
  },
  'door-pattern': {
    label: 'Porte à trois boutons dans l’ordre noté',
    entities: [
      ...bay(-0.5, 0.5, 2.1),
      officeLeaf('-x'),
      ...[1, 2, 3].map(n => control(`b${n}`, `Bouton ${n}`, [0.45 + 0.15 * n, 0.3, onFace(0.05)], [0.1, 0.1, 0.05], '#3a8fd8', 'wall-button', { type: 'timed-button', seconds: 0.5 })),
      ...[1, 2, 3].map(n => note(`n${n}`, `Numéro ${n}`, 0.45 + 0.15 * n, 0.4, 0.06, 0.06, String(n))),
      note('order-note', 'Ordre noté', -0.75, 0.6, 0.24, 0.14, 'ORDRE\n3 · 1 · 2', true),
      logic('order', 'Ordre des boutons', { type: 'sequence', steps: ['c', 'a', 'b'] }, 0.95),
      ...patternBack.entities,
    ],
    links: [{ from: 'b1', to: 'order', input: 'a' }, { from: 'b2', to: 'order', input: 'b' }, { from: 'b3', to: 'order', input: 'c' }, ...patternBack.links],
  },
  'door-crate': {
    label: 'Porte ouverte par une caisse poussée sur la plaque',
    entities: [
      ...bay(-0.5, 0.5, 2.1),
      officeLeaf('-x'),
      part({ id: 'plate', label: 'Plaque de pesée', position: [0.6, 0.015, 0.5], size: [0.6, 0.03, 0.6], color: '#c9a23f', solid: false, model: 'floor-plate',
        mechanism: { type: 'weight-plate', threshold: 4 } }),
      // One metre from the crate to the plate: driven into, or twenty presses of E (5 cm each, ADR 0083).
      part({ id: 'crate', label: 'Caisse', position: [0.6, 0.25, 1.5], size: [0.5, 0.5, 0.5], color: '#8a6440', solid: true, model: 'cargo-crate',
        mechanism: { type: 'push-block', weight: 5 } }),
      ...crateBack.entities,
    ],
    links: crateBack.links,
  },
  'door-scanner': {
    label: 'Porte à scanner frontal (regarder la caméra)',
    entities: [
      ...bay(-0.5, 0.5, 2.1),
      officeLeaf('+x'),
      control('scanner', 'Scanner frontal', [-0.75, 0.55, onFace(0.35)], [0.15, 0.15, 0.35], '#d9dde0', 'cctv-camera', { type: 'facing-sensor', range: 1.4, halfAngle: 0.45 }),
      logic('hold', 'Robot reconnu', { type: 'latch', initial: false }, 0.95),
      ...scannerBack.entities,
    ],
    links: [{ from: 'scanner', to: 'hold', input: 'set' }, ...scannerBack.links],
  },
};
