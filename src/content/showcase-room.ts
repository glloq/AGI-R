import { insertPrefab } from './prefabs';
import { createClosedRoom } from './room-builder';
import { roomSchema, type Entity, type Room } from './room';

type Vec3 = Entity['position'];
type Facing = '+x' | '-x' | '+z' | '-z';

/** A control board painted on a wall: [Z], [Page↑]… are drawn as keyboard keys. */
function panel(id: string, title: string, lines: string[], position: Vec3, facing: Facing, width: number, height: number): Entity {
  const size: Vec3 = facing === '+x' || facing === '-x' ? [0.01, height, width] : [width, height, 0.01];
  return {
    id, label: `Panneau · ${title}`, position, size, color: '#15222c', solid: false,
    // Clue: never reduced or dropped by the economy profile (the controls must stay readable).
    mechanism: { type: 'decal', facing, content: 'document', document: { title, lines, style: 'panel' }, frame: 'none', clue: true, reveal: 'always' },
  } as Entity;
}

/** A free-standing board (two posts and a plate) carrying a panel on its front (+Z). */
function board(id: string, title: string, lines: string[], x: number, z: number): Entity[] {
  return [
    { id: `${id}-plate`, label: 'Support de panneau', position: [x, 1.35, z], size: [1.4, 0.75, 0.05], color: '#2c343a', solid: true } as Entity,
    ...[-0.6, 0.6].map(dx => ({ id: `${id}-post-${dx < 0 ? 'w' : 'e'}`, label: 'Pied de panneau', position: [x + dx, 0.4875, z], size: [0.05, 0.975, 0.05], color: '#2c343a', solid: true } as Entity)),
    panel(id, title, lines, [x, 1.35, z + 0.03], '+z', 1.3, 0.66),
  ];
}

const prop = (id: string, label: string, model: Entity['model'], position: Vec3, size: Vec3, color: string, yaw?: number): Entity =>
  ({ id, label, position, size, color, solid: true, model, ...(yaw ? { yaw } : {}) }) as Entity;

/**
 * The project showcase, opened by the public link: a 12 × 10 m hall where each station shows
 * one mechanic of the engine — weight plate, key and lock, code safe, photo clue, lever and
 * transmission, ramp and platform, light sensor and hidden marking, low passage, beam and
 * mirror, AGI-R console and floppies, visual secret in two images. Boards on the walls explain the keys, drawn as key caps.
 * Built only from existing components and prefabs: no showcase-specific code in the runtime.
 */
export function showcaseRoom(): Room {
  const shell = createClosedRoom('showcase', 'Vitrine AGI-R', { width: 12, depth: 10, height: 2.8 });
  const surfaces: Record<string, Entity['surface']> = {
    floor: { material: 'wood', tint: '#e6d2b5' },
    ceiling: { material: 'ceiling-tiles' },
    north: { material: 'panels', tint: '#dfe6ea' },
  };
  const walls = shell.entities.map(entity => {
    const { finish: _finish, ...rest } = entity;
    void _finish;
    return { ...rest, surface: surfaces[entity.id] ?? { material: 'plaster', tint: '#efe9dc' } } as Entity;
  });
  const lightAt = (id: string, x: number, z: number): Entity => ({
    id, label: 'Plafonnier', position: [x, 2.75, z], size: [1, 0.08, 0.4], color: '#fff6e0', solid: false,
    mechanism: { type: 'light', kind: 'point', style: 'ceiling', intensity: 5, range: 8, on: true, angle: 0.6, yaw: 0, pitch: -Math.PI / 2, shadows: false },
  } as Entity);

  let room: Room = roomSchema.parse({
    ...shell,
    title: 'Vitrine AGI-R',
    spawn: [0, 0, 3.6],
    lighting: {
      ambient: 0.85, ambientColor: '#fff4e0', ground: '#5a4a3c', sun: true,
      key: { intensity: 1.6, color: '#fff4e0', azimuth: -30, elevation: 70 },
    },
    entities: [
      ...walls,
      lightAt('light-west', -2.5, 0), lightAt('light-east', 2.5, 0),
      // ---- Welcome: the controls board faces the robot start. ----
      { id: 'title', label: 'Titre', position: [0, 2.5, -4.995], size: [2.2, 0.3, 0.01], color: '#d7a464', solid: false,
        mechanism: { type: 'decal', facing: '+z', content: 'text', text: 'VITRINE AGI-R', frame: 'none', clue: false, reveal: 'always' } },
      panel('controls', 'Commandes du R-01', [
        '[Z][Q][S][D] ou flèches : conduire',
        'Glisser la souris : caméra · molette : distance',
        '[A] vue du robot · [E] photographier le cadre',
        '[E] interagir · [G] saisir ou poser',
        '[F] lampe · [&] [é] lever ou baisser la tête',
        '[P] projeter la photo · [Page↑] [Page↓] angle',
        '[B] jumelles · [R] [T] tourner l’objet tenu',
        'Clavier QWERTY : [W][A][S][D] pour conduire',
      ], [0, 1.45, -4.995], '+z', 2.2, 1.5),
      // ---- Stations on the north wall (their prefabs are inserted below). ----
      panel('panel-weight', 'Poids et plaque', ['[Z] Poussez le bloc orange sur', 'la plaque verte : la porte s’ouvre', 'tant que le bloc y reste.'], [-4.6, 2.1, -4.995], '+z', 1.4, 0.6),
      panel('panel-key', 'Clé et serrure', ['[E] Ramassez la clé au sol.', '[E] devant la serrure dorée :', 'la clé y entre, la porte s’ouvre.'], [-2.4, 2.1, -4.995], '+z', 1.4, 0.6),
      panel('panel-safe', 'Coffre à code', ['[F] Allumez la lampe : le code', 'apparaît au sol devant le coffre.', '[E] au clavier vert, tapez-le.'], [2.3, 2.1, -4.995], '+z', 1.4, 0.6),
      panel('panel-photo', 'Indice photographique', ['[A] Vue du robot : cadrez la plaque', 'cyan, [E] la photographie.', '[P] projetez-la sur le lecteur orange.'], [4.5, 2.1, -4.995], '+z', 1.4, 0.6),
      // ---- West wall: lever and transmission, ramp and platform. ----
      panel('panel-lever', 'Levier et transmission', ['[E] Basculez le levier d’un cran :', 'la roue tourne en sens inverse.', 'Aligné : voyant et porte s’ouvrent.'], [-5.995, 1.7, -0.6], '+x', 1.4, 0.6),
      panel('panel-ramp', 'Rampe et plateforme', ['[Z] Montez la rampe jusqu’à', 'la plateforme, puis [E] sur', 'l’interrupteur : le voyant s’allume.'], [-5.995, 1.7, 2.6], '+x', 1.4, 0.6),
      { id: 'ramp-switch', label: 'Interrupteur de la plateforme', position: [-5.2, 0.36, 1.6], size: [0.16, 0.12, 0.1], color: '#e1a555', solid: false,
        mechanism: { type: 'switch', initial: false } } as Entity,
      { id: 'ramp-lamp', label: 'Voyant de la plateforme', position: [-5.9, 1.1, 1.6], size: [0.14, 0.14, 0.14], color: '#75d9af', solid: false,
        mechanism: { type: 'lamp' } } as Entity,
      // ---- East wall: light sensor and hidden marking, low passage. ----
      panel('panel-light', 'Lumière et capteur', ['[F] Allumez la lampe frontale et', 'éclairez le capteur : le voyant', 's’allume. Un œil caché apparaît.'], [5.995, 1.7, -0.6], '-x', 1.4, 0.6),
      { id: 'light-sensor', label: 'Capteur de lumière', position: [4.8, 0.06, -0.6], size: [0.18, 0.12, 0.18], color: '#f2c14e', solid: false,
        mechanism: { type: 'light-sensor', robotLamp: true } } as Entity,
      { id: 'light-lamp', label: 'Voyant du capteur', position: [5.9, 1.0, -0.6], size: [0.14, 0.14, 0.14], color: '#75d9af', solid: false,
        mechanism: { type: 'lamp' } } as Entity,
      { id: 'hidden-eye', label: 'Œil caché', position: [5.995, 0.45, 0.3], size: [0.01, 0.45, 0.45], color: '#7ef0ff', solid: false,
        mechanism: { type: 'decal', facing: '-x', content: 'symbol', symbol: 'eye', frame: 'none', clue: true, reveal: 'robot-lamp' } } as Entity,
      panel('panel-passage', 'Passage bas', ['[é] Baissez la tête (32 cm) pour', 'passer sous le linteau jaune.', '[&] relève la tête ensuite.'], [5.995, 1.7, 3.4], '-x', 1.4, 0.6),
      // ---- Centre: beam and mirror, AGI-R console. ----
      ...board('panel-beam', 'Rayon et miroir', ['[E] Tournez la manivelle d’un cran :', 'le miroir dévie le rayon vers le', 'détecteur et le voyant s’allume.'], -1.2, -0.6),
      { id: 'beam-crank', label: 'Manivelle du miroir', position: [-1.8, 0.4, 1.5], size: [0.375, 0.08, 0.09], color: '#e2a65d', solid: false,
        mechanism: { type: 'crank', axis: 'z', stops: 16 } } as Entity,
      { id: 'beam-mirror', label: 'Miroir orientable', position: [-1.8, 0.5, 0.3], size: [0.7, 0.7, 0.06], color: '#75aea9', solid: false,
        // 45° per crank step (a sixteenth of a turn, doubled by the mirror's mount).
        mechanism: { type: 'mirror', axis: 'y', positions: { start: 0, step: 45 } } } as Entity,
      { id: 'beam-projector', label: 'Projecteur de rayon', position: [-1.8, 0.5, 1.8], size: [0.1, 0.13, 0.15], color: '#b87944', solid: false,
        mechanism: { type: 'projector', radians: 0, range: 5 } } as Entity,
      { id: 'beam-receiver', label: 'Détecteur', position: [-0.55, 0.5, 0.3], size: [0.17, 0.21, 0.18], color: '#76da9b', solid: false,
        mechanism: { type: 'receiver' } } as Entity,
      { id: 'beam-lamp', label: 'Voyant du détecteur', position: [-0.55, 0.725, 0.3], size: [0.22, 0.15, 0.18], color: '#a6f0c4', solid: false,
        mechanism: { type: 'lamp' } } as Entity,
      ...board('panel-console', 'Console AGI-R', ['[E] Allumez la console. Ramassez', 'une disquette ([E]) puis [E] devant', 'la console : « Accès » ouvre la porte.'], 2.2, -0.6),
      { id: 'console', label: 'Console AGI-R', position: [1.6, 0.25, 0.3], size: [0.5, 0.5, 0.32], color: '#9aa63a', solid: true,
        mechanism: {
          type: 'ai-console', faces: ['friendly', 'blink', 'loading', 'happy', 'complete', 'error', 'confused'],
          idle: 'friendly', accepts: ['disk-access'], greeting: 'Bienvenue dans la vitrine',
        } } as Entity,
      { id: 'disk-access', label: 'Disquette « Accès »', position: [2.6, 0.01, 1.3], size: [0.12, 0.02, 0.12], color: '#3a6fd8', solid: false,
        mechanism: { type: 'item', disk: { kind: 'access', label: 'Accès', text: 'Porte de la console ouverte.', face: 'happy' } } } as Entity,
      { id: 'disk-plan', label: 'Disquette « Plan »', position: [0.9, 0.01, 1.4], size: [0.12, 0.02, 0.12], color: '#2a9d8f', solid: false,
        mechanism: { type: 'item', disk: { kind: 'memory', label: 'Plan de la vitrine', image: 'blueprint' } } } as Entity,
      { id: 'console-door', label: 'Porte de la console', position: [3.1, 0.43, 0.3], size: [0.9, 0.86, 0.14], color: '#8a5a3a', solid: true,
        mechanism: { type: 'door', travel: [0, 0.95, 0] } } as Entity,
      // ---- Visual secret in two images: A on the south wall behind the spawn, B 1.4 m east. ----
      ...board('panel-secret', 'Secret en deux images', ['[A] Vue robot : retournez-vous vers', 'l’image A du mur sud, [E] photo.', 'Face à l’écran B (même distance),', '[P] projette : le code apparaît.', 'Tapez-le au terminal ([E]).'], -2.4, 3.0),
      { id: 'secret-image-a', label: 'Image A à photographier', position: [0, 0.45, 4.995], size: [0.6, 0.6 * 288 / 416, 0.01], color: '#ffffff', solid: false,
        mechanism: { type: 'decal', facing: '-z', content: 'texture', texture: 'img-share-r1-a', frame: 'none', clue: true, reveal: 'always' } } as Entity,
      { id: 'secret-stand-b', label: 'Support de l’écran B', position: [1.45, 0.42, 3.6], size: [0.08, 0.84, 0.8], color: '#3d4a52', solid: true } as Entity,
      { id: 'secret-image-b', label: 'Écran de superposition B', position: [1.405, 0.45, 3.6], size: [0.01, 0.6 * 288 / 416, 0.6], color: '#ffffff', solid: false,
        mechanism: { type: 'decal', facing: '-x', content: 'texture', texture: 'img-share-r1-b', frame: 'none', clue: true, reveal: 'always', match: { image: 'img-share-r1-a', snap: true } } } as Entity,
      { id: 'secret-terminal', label: 'Terminal du secret', position: [-0.9, 0.34, 3.6], size: [0.28, 0.25, 0.12], color: '#58ad91', solid: false,
        mechanism: { type: 'terminal', prompt: 'Quel code apparaît quand les deux images se superposent ?', answers: ['R1'] } } as Entity,
      { id: 'secret-lamp', label: 'Voyant du secret', position: [-0.9, 0.55, 3.6], size: [0.14, 0.14, 0.14], color: '#a6f0c4', solid: false,
        mechanism: { type: 'lamp' } } as Entity,
      // ---- Decor: merged into a few draw calls at load. ----
      { id: 'rug', label: 'Tapis', position: [0, 0.006, 2.2], size: [2.4, 0.012, 1.4], color: '#7a3b2e', solid: false, model: 'rug' } as Entity,
      prop('plant-sw', 'Plante', 'plant', [-5.6, 0.45, 4.55], [0.45, 0.9, 0.45], '#3f8f4a'),
      prop('plant-ne', 'Plante', 'plant', [5.6, 0.45, -4.55], [0.45, 0.9, 0.45], '#3f8f4a'),
      prop('bookcase', 'Bibliothèque', 'bookcase', [-3, 0.95, 4.8], [0.9, 1.9, 0.35], '#6e5033', 2),
      prop('sofa', 'Canapé', 'sofa', [3, 0.4, 4.5], [1.6, 0.8, 0.8], '#3d5a80', 2),
      prop('boxes', 'Pile de cartons', 'stacked-boxes', [-5.5, 0.45, -2.4], [0.8, 0.9, 0.6], '#b78a55'),
      prop('cooler', 'Fontaine à eau', 'water-cooler', [5.7, 0.65, 1.2], [0.32, 1.3, 0.32], '#e8eef0'),
      { id: 'clock', label: 'Horloge', position: [0, 2.15, 4.97], size: [0.35, 0.35, 0.05], color: '#2c343a', solid: false, model: 'clock', yaw: 2 } as Entity,
      { id: 'poster-robot', label: 'Affiche R-01', position: [-1.3, 1.5, 4.995], size: [0.6, 0.8, 0.01], color: '#2a6f9a', solid: false,
        mechanism: { type: 'decal', facing: '-z', content: 'artwork', artwork: 'robot-poster', frame: 'thin', clue: false, reveal: 'always' } } as Entity,
      { id: 'poster-plan', label: 'Plan technique', position: [1.3, 1.5, 4.995], size: [0.9, 0.6, 0.01], color: '#1f4e8c', solid: false,
        mechanism: { type: 'decal', facing: '-z', content: 'artwork', artwork: 'blueprint', frame: 'metal', clue: false, reveal: 'always' } } as Entity,
    ],
    links: [
      { from: 'ramp-switch', to: 'ramp-lamp' },
      { from: 'light-sensor', to: 'light-lamp' },
      { from: 'beam-crank', to: 'beam-mirror' },
      { from: 'beam-receiver', to: 'beam-lamp' },
      { from: 'console', to: 'console-door' },
      { from: 'secret-terminal', to: 'secret-lamp' },
    ],
  });
  // Stations made of reusable prefabs (wired doors, plates, locks…).
  room = insertPrefab(room, 'weighted-gate', [-4.6, 0, -3.6]);
  room = insertPrefab(room, 'key-lock', [-2.4, 0, -3.6]);
  room = insertPrefab(room, 'code-safe', [2.3, 0, -4.3]);
  room = insertPrefab(room, 'photo-lock', [4.4, 0, -3.4]);
  room = insertPrefab(room, 'transmission', [-4.8, 0, -0.6]);
  room = insertPrefab(room, 'ramp', [-5, 0, 2.4]);
  room = insertPrefab(room, 'low-passage', [4.8, 0, 2.4]);
  // Walls go up to the ceiling (2.8 m here): no wall stops halfway.
  const toCeiling = (entity: Entity): Entity => {
    const bottom = entity.position[1] - entity.size[1] / 2;
    return { ...entity, position: [entity.position[0], (bottom + 2.8) / 2, entity.position[2]], size: [entity.size[0], 2.8 - bottom, entity.size[2]] };
  };
  return { ...room, entities: room.entities.map(entity => /^low-passage-1-(left|right|over)$/.test(entity.id) ? toCeiling(entity) : entity) };
}
