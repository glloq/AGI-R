import { filterAssembly } from './filter-assembly';
import { roomSchema, type Entity, type Room } from './room';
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
};

const translate = (a: Position, b: Position): Position => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];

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
      copy.position = translate(entity.position, position);
      if (copy.mechanism?.type === 'socket') copy.mechanism.item = scoped(copy.mechanism.item);
      if (copy.parent) copy.parent = scoped(copy.parent);
      if (copy.mount) copy.mount = scoped(copy.mount);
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
  return roomSchema.parse({ ...room, entities, links });
}
