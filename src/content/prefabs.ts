import { JACK_DIALS } from './jacks';
import { doorPrefabs } from './door-prefabs';
import { coursePrefabs } from './course-prefabs';
import { cabinetPrefabs, logicTablePrefab, lightsPrefab, pipesPrefab, puzzleTablePrefab, slidingPrefab, tablePrefabs } from './puzzles';
import { filterAssembly } from './filter-assembly';
import { linePrefabs } from './line-prefabs';
import { robotArmPrefabs } from './robot-arm-prefabs';
import { doorPrefabs2 } from './door-prefabs-2';
import { speakerPrefabs } from './speaker-prefabs';
import { surveillancePrefabs } from './surveillance-prefabs';
import { dressedPrefabs } from './dressed-prefabs';
import { stagePrefabs } from './stage-prefabs';
import { electricCabinetPrefab } from './electric-cabinet-prefab';
import { dieselCabinet } from './diesel-cabinet-prefab';
import { serverRowPrefab } from './server-row-prefab';
import { currentRoomSchema, ports, type Entity, type Room } from './room';
import { degreesOf, describePositions } from './positions';

type Position = Entity['position'];
type Link = Omit<Room['links'][number], 'input'> & { input?: string };
export type Prefab = {
  label: string;
  entities: Entity[];
  links?: Link[];
  children?: { key: string; prefab: string; offset: Position }[];
};

function box(id: string, label: string, position: Position, size: Position, color: string, solid: boolean, mechanism?: Entity['mechanism']): Entity {
  return { id, label, position, size, color, solid, mechanism };
}

/**
 * Visual secret made of two images (no code-generated trames): image A stands to the north, to
 * be photographed from the robot start (0, 0, 0.8), 2 m away; image B is the superimposition
 * screen to the east, 1.8 m away. The photo projected from about the same distance lands on B at
 * the same size (1:1 projector) and the secret appears; the player types it at the terminal.
 */
export function visualSecretPrefab(options: { label: string; imageA: string; imageB: string; aspect: number; prompt: string; answer: string }): Prefab {
  const width = options.aspect >= 1 ? 0.6 : 0.4;
  const size: Position = [width, Number((width / options.aspect).toFixed(4)), 0.01];
  return {
    label: options.label,
    entities: [
      box('stand-a', 'Support de l’image A', [0, 0.42, -1.25], [width + 0.2, 0.84, 0.08], '#3d4a52', true),
      box('image-a', 'Image A à photographier', [0, 0.45, -1.2], size, '#ffffff', false, {
        type: 'decal', facing: '+z', content: 'texture', texture: options.imageA, frame: 'none', clue: true, reveal: 'always',
      }),
      box('stand-b', 'Support de l’écran B', [1.85, 0.42, 0.8], [0.08, 0.84, width + 0.2], '#3d4a52', true),
      box('image-b', 'Écran de superposition B', [1.805, 0.45, 0.8], [size[2], size[1], size[0]], '#ffffff', false, {
        type: 'decal', facing: '-x', content: 'texture', texture: options.imageB, frame: 'none', clue: true, reveal: 'always',
        match: { image: options.imageA, snap: true },
      }),
      box('terminal', 'Terminal du secret', [-0.45, 0.34, 0.1], [0.28, 0.25, 0.12], '#58ad91', false, { type: 'terminal', prompt: options.prompt, answers: [options.answer] }),
      box('door', 'Porte du secret', [-0.85, 0.45, -1.3], [0.8, 0.9, 0.13], '#dd8050', true, { type: 'door', travel: [0, 0.95, 0] }),
    ],
    links: [{ from: 'terminal', to: 'door' }],
  };
}

/** Bundled pairs (src/content/images): 224 × 288 px. */
const bundledSecret = (label: string, images: string, prompt: string, answer: string) =>
  visualSecretPrefab({ label, imageA: `${images}-a`, imageB: `${images}-b`, aspect: 224 / 288, prompt, answer });

export const prefabLibrary: Readonly<Record<string, Prefab>> = {
  filter: filterAssembly,
  // Lot 23 : portes animées assemblées avec les modèles du kit (door-prefabs.ts).
  ...doorPrefabs,
  // Cellule du bras robotique fourni avec le jeu (robot-arm-prefabs.ts, ADR 0065).
  ...robotArmPrefabs,
  ...linePrefabs,
  // Portes, deuxième série : sas, ascenseur, herse, barrière, pont-levis, trappes, commandes (door-prefabs-2.ts, lot 24).
  ...doorPrefabs2,
  ...surveillancePrefabs,
  ...speakerPrefabs,
  // Lot HABILLAGE-1: bare kit furniture dressed with other kit objects (dressed-prefabs.ts).
  ...dressedPrefabs,
  // Lot OBJETS-1 (docs/206): what goes on a stage, in a race or an exam (stage-prefabs.ts).
  ...stagePrefabs,
  // Lot P-5: courses of platforms in one click (course-prefabs.ts).
  ...coursePrefabs,
  // Lots E-7a, E-7b: game screens, no longer offered (greg 2026-12-23: games only on the arcade
  // cabinets); kept for the levels and the frozen maps built with them.
  'puzzle-pipes': pipesPrefab,
  'puzzle-sliding': slidingPrefab,
  'puzzle-lights': lightsPrefab,
  // Lots MJ-2 (docs/86) and BORNES-1: the arcade cabinets, one per generation.
  ...cabinetPrefabs,
  // Lot LOGIQUE-1 (docs/164): the components table.
  'logic-table': logicTablePrefab,
  // Lots TABLES-1 and TABLES-3: the other puzzle tables of the family, one each. `table-puzzle` was
  // their only card: no longer offered, kept for the levels built with it.
  ...tablePrefabs,
  'table-puzzle': puzzleTablePrefab(),
  // Lot ARMOIRE-1 (note 71): rotary switches of several positions in an electrical cabinet.
  'electric-cabinet': electricCabinetPrefab,
  // Lots GROUPE-1 and BAIES-1 (greg, 2026-12-27): the emergency supply of a transformer room, the racks of a server room.
  'diesel-cabinet': dieselCabinet(),
  'server-row': serverRowPrefab,
  console: {
    label: 'Console avec interrupteur et voyant',
    entities: [
      box('base', 'Socle de commande', [0, 0.11, 0], [0.35, 0.22, 0.32], '#486572', true),
      box('switch', 'Interrupteur de console', [0, 0.3, 0.08], [0.16, 0.12, 0.1], '#e1a555', false, { type: 'switch', initial: false }),
      box('lamp', 'Voyant de console', [0.1, 0.29, -0.04], [0.08, 0.08, 0.08], '#75d9af', false, { type: 'lamp' }),
    ],
    links: [{ from: 'switch', to: 'lamp' }],
  },
  gate: {
    label: 'Porte avec console câblée',
    entities: [
      box('door', 'Porte du prefab', [0, 0.43, -0.65], [0.9, 0.86, 0.14], '#dd8050', true, { type: 'door', travel: [0, 0.95, 0] }),
    ],
    children: [{ key: 'console', prefab: 'console', offset: [-0.45, 0, 0] }],
    links: [{ from: 'console-switch', to: 'door' }],
  },
  'key-lock': {
    label: 'Porte à clé et serrure',
    entities: [
      { ...box('door', 'Porte à serrure', [0, 0.43, -0.65], [0.9, 0.86, 0.14], '#8a5a3a', true, { type: 'door', travel: [0, 0.95, 0] }), model: 'blast-door' },
      { ...box('lock', 'Serrure', [0.65, 0.35, -0.62], [0.2, 0.3, 0.12], '#c9a227', false, { type: 'socket', item: 'key' }), model: 'keyhole' },
      { ...box('key', 'Clé', [0, 0.02, 0.7], [0.16, 0.04, 0.08], '#e1b12c', false, { type: 'item' }), model: 'key' },
    ],
    links: [{ from: 'lock', to: 'door' }],
  },
  'code-safe': {
    label: 'Coffre à code (clé dans la niche)',
    entities: [
      box('back', 'Fond du coffre', [0, 0.225, -0.2], [0.5, 0.45, 0.05], '#3b4248', true),
      box('left', 'Flanc gauche du coffre', [-0.225, 0.225, 0.025], [0.05, 0.45, 0.4], '#3b4248', true),
      box('right', 'Flanc droit du coffre', [0.225, 0.225, 0.025], [0.05, 0.45, 0.4], '#3b4248', true),
      box('top', 'Dessus du coffre', [0, 0.475, 0], [0.5, 0.05, 0.45], '#2c343a', true),
      { ...box('door', 'Trappe du coffre', [0, 0.225, 0.205], [0.4, 0.45, 0.03], '#59636b', true, { type: 'door', travel: [0, 0.48, 0] }) },
      { ...box('key', 'Clé du coffre', [0, 0.02, 0], [0.16, 0.04, 0.08], '#e1b12c', false, { type: 'item' }), model: 'key' },
      box('keypad', 'Clavier du coffre', [0.31, 0.3, 0.1], [0.12, 0.25, 0.2], '#58ad91', false, {
        type: 'terminal', prompt: 'Code du coffre ?', answers: ['1984'], hint: 'Éclairez le sol devant le coffre.',
      }),
      box('code', 'Code au sol', [0, 0.001, 0.55], [0.3, 0.01, 0.2], '#f4f1e8', false, {
        type: 'decal', facing: '+y', content: 'text', text: '1984', clue: true, reveal: 'robot-lamp', frame: 'none',
      }),
    ],
    links: [{ from: 'keypad', to: 'door' }],
  },
  'weighted-gate': {
    label: 'Porte avec bloc et plaque de poids',
    entities: [
      box('door', 'Porte de poids', [0, 0.43, -0.65], [0.9, 0.86, 0.14], '#dd8050', true, { type: 'door', travel: [0, 0.95, 0] }),
      box('block', 'Bloc poussable', [0, 0.14, 0.5], [0.24, 0.28, 0.24], '#e1a555', true, { type: 'push-block', weight: 2 }),
      box('plate', 'Plaque de poids', [0, 0.015, 0], [0.34, 0.03, 0.34], '#75d9af', false, { type: 'weight-plate', threshold: 2 }),
    ],
    links: [{ from: 'plate', to: 'door' }],
  },
  'photo-lock': {
    label: 'Porte à indice photographique',
    entities: [
      box('clue', 'Plaque cyan à photographier', [0, 0.43, -1], [0.45, 0.54, 0.08], '#49ceca', true, { type: 'photo-clue', code: 'cyan-panel' }),
      box('reader', 'Lecteur photo orange', [1.25, 0.46, 0.8], [0.11, 0.78, 0.68], '#e7a25d', true, { type: 'photo-reader', code: 'cyan-panel' }),
      box('door', 'Porte du lecteur photo', [-0.85, 0.45, -1.3], [0.8, 0.9, 0.13], '#dd8050', true, { type: 'door', travel: [0, 0.95, 0] }),
    ],
    links: [{ from: 'reader', to: 'door' }],
  },
  moire: bundledSecret('Moiré en deux trames', 'img-moire-7', 'Quel chiffre apparaît quand les deux trames se superposent ?', '7'),
  cipher: bundledSecret('Secret visuel en deux images', 'img-share-4', 'Quel chiffre apparaît quand les deux images se superposent ?', '4'),
  transmission: {
    label: 'Levier et transmission inversée',
    entities: [
      box('lever', 'Levier à trois crans', [0, 0.34, 0.1], [0.32, 0.09, 0.1], '#e1a555', false, { type: 'lever', axis: 'z', detents: [-0.5, 0, 0.5] }),
      // The visible transmission turns the other way, twice as far; the door wants the middle step.
      box('gear', 'Transmission inversée', [0.5, 0.42, -0.4], [0.38, 0.09, 0.12], '#75d9af', false,
        { type: 'gear', axis: 'z', ratio: -2, offset: 0, positions: describePositions([-0.5, 0, 0.5].map(detent => degreesOf(-2 * detent + 0.2))) }),
      box('alignment', 'Levier au cran du milieu', [0.48, 0.72, -0.4], [0.12, 0.12, 0.12], '#486572', false, { type: 'compare', mode: 'equal', value: 2 }),
      box('lamp', 'Voyant d’alignement', [0.42, 0.84, -0.75], [0.14, 0.14, 0.14], '#78cdb1', false, { type: 'lamp' }),
      box('door', 'Porte de transmission', [0, 0.43, -0.75], [0.9, 0.86, 0.14], '#dd8050', true, { type: 'door', travel: [0, 0.95, 0] }),
    ],
    links: [
      { from: 'lever', to: 'gear' }, { from: 'lever', to: 'alignment' },
      { from: 'alignment', to: 'lamp' }, { from: 'alignment', to: 'door' },
    ],
  },
  'low-passage': {
    label: 'Mur avec passage bas (tête baissée)',
    entities: [
      // Full-height wall (2.4 m; raise it to a higher ceiling with the room) with a 0.32 m
      // opening: R-01 (0.38 m) has to lower its head to pass.
      { ...box('left', 'Mur gauche', [-0.75, 1.2, 0], [0.9, 2.4, 0.15], '#536a76', true), finish: 'industrial-wall' },
      { ...box('right', 'Mur droit', [0.75, 1.2, 0], [0.9, 2.4, 0.15], '#536a76', true), finish: 'industrial-wall' },
      { ...box('lintel', 'Linteau', [0, 0.76, 0], [0.6, 0.88, 0.15], '#e2b13c', true) },
      { ...box('over', 'Mur au-dessus du passage', [0, 1.8, 0], [0.6, 1.2, 0.15], '#536a76', true), finish: 'industrial-wall' },
    ],
  },
  ramp: {
    label: 'Rampe et plateforme',
    entities: [
      { ...box('slope', 'Rampe', [0, 0.15, 0.7], [0.8, 0.3, 1.4], '#8a9aa3', false), shape: 'ramp', slope: '-z' },
      { ...box('deck', 'Plateforme', [0, 0.15, -0.6], [1.2, 0.3, 1.2], '#6f8794', true), model: 'platform-block' },
    ],
  },
  /*
   * Lot P-4 (docs/73, greg answer 134): a springboard, thrown 1 m up by default (0,5 / 1 / 1,5 m
   * in the sheet « Tremplin »), and a toboggan: an icy ramp R-01 cannot climb and slides down.
   */
  springboard: {
    label: 'Tremplin',
    entities: [
      { ...box('board', 'Tremplin', [0, 0.05, 0], [0.8, 0.1, 0.8], '#e2b13c', true), spring: { height: 1 } },
    ],
  },
  slide: {
    label: 'Toboggan',
    entities: [
      { ...box('deck', 'Départ du toboggan', [0, 0.3, -1.4], [0.9, 0.6, 0.8], '#6f8794', true), model: 'platform-block' },
      { ...box('slope', 'Toboggan', [0, 0.3, 0], [0.9, 0.6, 2], '#4f9fc9', false), shape: 'ramp', slope: '-z', physics: { material: 'ice' } },
    ],
  },
  bench: {
    label: 'Établi industriel',
    entities: [
      box('top', 'Plateau de l’établi', [0, 0.82, 0], [1.1, 0.1, 0.55], '#647987', true),
      ...([-1, 1] as const).flatMap(x => ([-1, 1] as const).map(z =>
        box(`leg-${x < 0 ? 'w' : 'e'}${z < 0 ? 'n' : 's'}`, 'Pied de l’établi',
          [x * 0.46, 0.39, z * 0.21], [0.09, 0.78, 0.09], '#415463', true),
      )),
    ],
  },
  /*
   * Lot 22 (docs/38): basic puzzle objects drawn for their mechanism. The wall-mounted prefabs
   * stand against a wall whose face is the plane z = 0 (place them with the wall face at z 0).
   */
  'uv-clue': {
    label: 'Lampe UV et code révélé',
    entities: [
      { ...box('lamp', 'Lampe UV', [0, 1, 0.05], [0.5, 0.1, 0.1], '#8a4dff', false,
        { type: 'light', kind: 'point', style: 'wall', intensity: 2, range: 1.6, angle: 0.6, yaw: 0, pitch: -Math.PI / 2, on: false, shadows: false }), model: 'uv-lamp' },
      box('clue', 'Code à la lumière UV', [0, 0.62, 0.005], [0.5, 0.3, 0.01], '#f4f1e8', false,
        { type: 'decal', facing: '+z', content: 'text', text: 'CADENAS\n3 7 1', clue: true, reveal: 'light', light: 'lamp', frame: 'none' }),
      { ...box('switch', 'Interrupteur de la lampe UV', [-0.45, 0.3, 0.0175], [0.1, 0.14, 0.035], '#e1a555', false, { type: 'switch', initial: false }), model: 'wall-switch' },
    ],
    links: [{ from: 'switch', to: 'lamp' }],
  },
  'combination-padlock': {
    label: 'Cage à grille et cadenas à molettes',
    entities: [
      box('side-w', 'Montant ouest de la cage', [-0.47, 0.3, 0.25], [0.08, 0.6, 0.5], '#3a4148', true),
      box('side-e', 'Montant est de la cage', [0.47, 0.3, 0.25], [0.08, 0.6, 0.5], '#3a4148', true),
      { ...box('gate', 'Grille de la cage', [0, 0.3, 0.52], [0.94, 0.6, 0.04], '#3a4148', true, { type: 'door', travel: [0, 0.62, 0] }), model: 'cell-bars' },
      box('post', 'Gâche du cadenas', [0.62, 0.3, 0.52], [0.3, 0.6, 0.06], '#3a4148', true),
      { ...box('padlock', 'Cadenas à molettes', [0.62, 0.3, 0.6], [0.26, 0.26, 0.1], '#c9a227', false), model: 'padlock-body' },
      ...[1, 2, 3].map(k => ({
        ...box(`dial-${k}`, `Molette ${k} du cadenas`, [0.62 + (k - 2) * 0.072, 0.29, 0.63], [0.065, 0.07, 0.07], '#2c343a', false,
          { type: 'crank', axis: 'x', stops: 10 }), model: 'padlock-dial' as const,
      })),
      // The code 3 7 1: wheel k shows digit n at step n + 1.
      ...[4, 8, 2].map((step, k) => box(`digit-${k + 1}`, `Molette ${k + 1} sur le bon chiffre`, [0.56 + k * 0.06, 0.01, 0.2], [0.05, 0.02, 0.05], '#444444', false,
        { type: 'compare', mode: 'equal', value: step })),
      box('first-two', 'Deux premières molettes', [0.56, 0.01, 0.3], [0.05, 0.02, 0.05], '#444444', false, { type: 'and' }),
      box('unlock', 'Code complet', [0.68, 0.01, 0.3], [0.05, 0.02, 0.05], '#444444', false, { type: 'and' }),
      { ...box('tool', 'Tournevis', [0, 0.0125, 0.25], [0.2, 0.025, 0.025], '#c0392b', false, { type: 'item' }), model: 'screwdriver' },
    ],
    links: [
      { from: 'dial-1', to: 'digit-1' }, { from: 'dial-2', to: 'digit-2' }, { from: 'dial-3', to: 'digit-3' },
      { from: 'digit-1', to: 'first-two', input: 'a' }, { from: 'digit-2', to: 'first-two', input: 'b' },
      { from: 'first-two', to: 'unlock', input: 'a' }, { from: 'digit-3', to: 'unlock', input: 'b' },
      { from: 'unlock', to: 'gate' },
    ],
  },
  'model-safe': {
    label: 'Coffre à digicode (modèles dédiés)',
    entities: [
      { ...box('body', 'Caisson du coffre', [0, 0.3, 0.25], [0.6, 0.6, 0.5], '#3d5a4a', true), model: 'safe-body',
        // The walls of the caisson (feet and floor plate included): an item fits inside.
        colliders: [
          { min: [0, 0, 0], max: [1, 1, 0.1] }, { min: [0, 0, 0], max: [0.0833, 1, 1] }, { min: [0.9167, 0, 0], max: [1, 1, 1] },
          { min: [0, 0.9167, 0], max: [1, 1, 1] }, { min: [0, 0, 0], max: [1, 0.1333, 1] },
        ] },
      { ...box('door', 'Porte du coffre', [0, 0.3, 0.525], [0.52, 0.52, 0.05], '#3d5a4a', true, { type: 'door', travel: [0.53, 0, 0] }), model: 'safe-door' },
      { ...box('keypad', 'Digicode du coffre', [-0.42, 0.36, 0.025], [0.16, 0.24, 0.05], '#58d8a0', false, {
        type: 'terminal', prompt: 'Code du coffre ?', answers: ['2604'], hint: 'Éclairez le sol devant le coffre avec la lampe du robot.',
      }), model: 'digicode' },
      box('code', 'Code au sol', [0, 0.001, 1], [0.3, 0.01, 0.2], '#f4f1e8', false, {
        type: 'decal', facing: '+y', content: 'text', text: '2604', clue: true, reveal: 'robot-lamp', frame: 'none',
      }),
      { ...box('card', 'Carte d’accès', [0, 0.083, 0.25], [0.1, 0.006, 0.065], '#2f7fd0', false, { type: 'item' }), model: 'access-card' },
    ],
    links: [{ from: 'keypad', to: 'door' }],
  },
  'robot-flap': {
    label: 'Cloison avec chatière pour robot',
    entities: [
      // A full-height partition 1.8 m wide, 12 cm thick, with a 62 × 46 cm opening at floor level.
      { ...box('left', 'Cloison ouest', [-0.605, 1.2, 0], [0.59, 2.4, 0.12], '#536a76', true), finish: 'industrial-wall' },
      { ...box('right', 'Cloison est', [0.605, 1.2, 0], [0.59, 2.4, 0.12], '#536a76', true), finish: 'industrial-wall' },
      { ...box('over', 'Cloison au-dessus de la chatière', [0, 1.43, 0], [0.62, 1.94, 0.12], '#536a76', true), finish: 'industrial-wall' },
      { ...box('flap', 'Chatière', [0, 0.23, 0], [0.62, 0.46, 0.05], '#d8822e', true, { type: 'door', travel: [0, 0.48, 0] }), model: 'robot-flap' },
      { ...box('outer-button', 'Bouton de la chatière', [0.5, 0.3, 0.085], [0.1, 0.1, 0.05], '#3a8fd8', false, { type: 'timed-button', seconds: 6 }), model: 'wall-button' },
      { ...box('inner-button', 'Bouton intérieur de la chatière', [-0.5, 0.3, -0.085], [0.1, 0.1, 0.05], '#3a8fd8', false, { type: 'timed-button', seconds: 6 }),
        model: 'wall-button', yaw: 2 },
      box('open', 'Un des deux boutons', [0.75, 0.01, 0.2], [0.05, 0.02, 0.05], '#444444', false, { type: 'or' }),
    ],
    links: [{ from: 'outer-button', to: 'open', input: 'a' }, { from: 'inner-button', to: 'open', input: 'b' }, { from: 'open', to: 'flap' }],
  },
  'vent-passage': {
    label: 'Cloison avec grille d’aération vissée',
    entities: [
      { ...box('left', 'Cloison ouest', [-0.605, 1.2, 0], [0.59, 2.4, 0.12], '#536a76', true), finish: 'industrial-wall' },
      { ...box('right', 'Cloison est', [0.605, 1.2, 0], [0.59, 2.4, 0.12], '#536a76', true), finish: 'industrial-wall' },
      { ...box('over', 'Cloison au-dessus de la grille', [0, 1.43, 0], [0.62, 1.94, 0.12], '#536a76', true), finish: 'industrial-wall' },
      { ...box('cover', 'Grille d’aération', [0, 0.23, 0], [0.62, 0.46, 0.04], '#b9c2c7', true, { type: 'door', travel: [0, 0.48, 0] }), model: 'vent-cover' },
      { ...box('screw', 'Vis de blocage de la grille', [0.5, 0.3, 0.075], [0.12, 0.12, 0.03], '#e2b13c', false, { type: 'socket', item: 'tool' }), model: 'screw-socket' },
      { ...box('tool', 'Tournevis', [0, 0.0125, 0.8], [0.2, 0.025, 0.025], '#c0392b', false, { type: 'item' }), model: 'screwdriver' },
    ],
    links: [{ from: 'screw', to: 'cover' }],
  },
};

const translate = (a: Position, b: Position): Position => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];

/**
 * LIENS-11 (docs/140): the piece of an assembly the author sets first — what the player acts on, the
 * one whose signal is still to be linked before the others, else what moves, else its first piece.
 */
export function leadOf(pieces: readonly Entity[], links: readonly Link[]): Entity | undefined {
  const lamps = new Set(pieces.filter(piece => piece.mechanism?.type === 'lamp').map(piece => piece.id));
  const acted = pieces.filter(piece => piece.mechanism && ports[piece.mechanism.type].interactive && ports[piece.mechanism.type].output);
  return acted.find(piece => links.every(link => link.from !== piece.id || lamps.has(link.to)))
    ?? acted[0] ?? pieces.find(piece => piece.mechanism && !lamps.has(piece.id)) ?? pieces[0];
}

/**
 * Inserts a prefab of the library (or `definition`, a prefab made on the fly such as a generated
 * visual secret) at `offset`; its ids are scoped `<prefabId>-<n>-<id>`.
 */
export function insertPrefab(room: Room, prefabId: string, offset: Position, definition?: Prefab): Room {
  let serial = 1;
  const occupied = new Set(room.entities.map(entity => entity.id));
  while ([...occupied].some(id => id.startsWith(`${prefabId}-${serial}-`))) serial++;
  const entities = [...room.entities];
  const links: Link[] = [...room.links];
  const ancestors = new Set<string>();

  // The assembly the entities belong to (lot OU-3): the instance placed, children included.
  const instance = `${prefabId}-${serial}`;
  function append(key: string, prefix: string, position: Position) {
    const custom = definition && key === prefabId && ancestors.size === 0 ? definition : undefined;
    if (!custom && !Object.hasOwn(prefabLibrary, key)) throw new Error(`Prefab inconnu : ${key}`);
    if (ancestors.has(key)) throw new Error(`Imbrication cyclique : ${key}`);
    ancestors.add(key);
    const prefab = custom ?? prefabLibrary[key]!;
    const scoped = (id: string) => `${prefix}-${id}`;
    for (const entity of prefab.entities) {
      const copy = structuredClone(entity);
      copy.id = scoped(entity.id);
      copy.assembly = instance;
      copy.position = translate(entity.position, position);
      if (copy.mechanism?.type === 'socket') copy.mechanism.item = scoped(copy.mechanism.item);
      if (copy.mechanism?.type === 'printer') copy.mechanism.sheet = scoped(copy.mechanism.sheet);
      if (copy.mechanism?.type === 'clerk') copy.mechanism.exits = copy.mechanism.exits?.map(exit => ({ door: scoped(exit.door), when: scoped(exit.when) }));
      if (copy.parent) copy.parent = scoped(copy.parent);
      if (copy.mount) copy.mount = scoped(copy.mount);
      if (copy.mechanism?.type === 'part-station' && copy.mechanism.feeds) copy.mechanism.feeds = scoped(copy.mechanism.feeds);
      if (copy.mechanism?.type === 'conveyor' && copy.mechanism.lead) copy.mechanism.lead = scoped(copy.mechanism.lead);
      if (copy.trap?.on) copy.trap.on = scoped(copy.trap.on);
      if (copy.jacks?.on) copy.jacks.on = scoped(copy.jacks.on);
      for (const dial of JACK_DIALS) { const source = copy.jacks?.dials?.[dial]; if (source) copy.jacks!.dials![dial] = scoped(source); }
      for (const jet of copy.particles ?? []) if (jet.on) jet.on = scoped(jet.on);
      if (copy.courier) copy.courier = { ...copy.courier, ...(copy.courier.load ? { load: scoped(copy.courier.load) } : {}), ...(copy.courier.to ? { to: scoped(copy.courier.to) } : {}) };
      if (copy.route?.on) copy.route.on = scoped(copy.route.on);
      for (const leg of copy.route?.legs ?? []) if (leg.on) leg.on = scoped(leg.on);
      if (copy.mechanism?.type === 'part-arm') { copy.mechanism.onto = copy.mechanism.onto.map(scoped); if (copy.mechanism.from) copy.mechanism.from = copy.mechanism.from.map(scoped); if (copy.mechanism.empties) copy.mechanism.empties = copy.mechanism.empties.map(scoped); }
      if ((copy.mechanism?.type === 'part-arm' || copy.mechanism?.type === 'part-exit') && copy.mechanism.stock) copy.mechanism.stock = scoped(copy.mechanism.stock);
      if (copy.mechanism?.type === 'decal' && copy.mechanism.light) copy.mechanism.light = scoped(copy.mechanism.light);
      if (copy.mechanism?.type === 'ai-console') copy.mechanism.accepts = copy.mechanism.accepts.map(scoped);
      entities.push(copy);
    }
    for (const child of prefab.children ?? []) append(child.prefab, scoped(child.key), translate(position, child.offset));
    for (const link of prefab.links ?? []) {
      links.push({ ...link, from: scoped(link.from), to: scoped(link.to) });
    }
    ancestors.delete(key);
  }

  append(prefabId, `${prefabId}-${serial}`, offset);
  return currentRoomSchema.parse({ ...room, entities, links });
}
