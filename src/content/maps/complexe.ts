import { setAmbiance } from '../ambiance';
import { animationPresets } from '../animation/presets';
import { ROOM_THEMES, type RoomLightMode, type RoomTheme } from '../floor-plan-data';
import { ROOM_LIMITS, type Entity, type FloorPlanInput, type Room } from '../room';
import { roomSchema } from '../room-migrations';
import type { RouteData } from '../room';
import type { TubePoint } from '../route-schema';
import { withSolidBodies } from '../tube-solid';
import { board, content, cue, demoRoom, say, turnOn } from '../demos/demo-kit';

/** Ceiling height of the plan (m) and the raised floor of the server room. */
const HEIGHT = 2.8;
const WALL = 0.15;
const RAISE = 0.3;

type Rect = [number, number, number, number];
const room = (id: string, label: string, [x, z, width, depth]: Rect, theme: RoomTheme, light: RoomLightMode | undefined, extra: Record<string, unknown> = {}) => ({
  id, label, x, z, width, depth, theme,
  floor: ROOM_THEMES[theme].floor, ceiling: ROOM_THEMES[theme].ceiling, walls: ROOM_THEMES[theme].walls,
  ...(light ? { light } : {}), ...extra,
});

/** The six rooms of the plan, each in its light mode (EX-1). */
const ROOMS = [
  room('accueil', 'Accueil', [-8, -3, 8, 7], 'office', 'warm'),
  room('couloir', 'Couloir technique', [0, -3, 12, 3], 'technical', 'cold'),
  room('serveurs', 'Salle serveurs', [0, -9, 6, 6], 'technical', 'dim', { raise: RAISE }),
  room('chaufferie', 'Chaufferie', [6, -9, 6, 6], 'storage', 'emergency'),
  room('reserve', 'Réserve noire', [0, 0, 6, 5], 'storage', 'dark'),
  room('sas', 'Sas de sortie', [6, 0, 6, 4], 'technical', 'cold'),
];

/** Code painted on the floor of the dark storeroom, read with the robot's lamp. */
export const COMPLEXE_CODE = '4127';

/**
 * Plan of « Complexe » (EX-1): six rooms, each in its own light mode.
 *
 *     z −9 ┌──────────┬──────────┐
 *          │ Serveurs │Chaufferie│   dim (raised 30 cm) · red emergency
 *     z −3 ├──────────┴──────────┤
 *  Accueil │      Couloir        │   warm · cold neon
 *     z  0 ├──────────┬──────────┤
 *          │ Réserve  │   Sas    │   pitch dark · its theme's light
 *     z  5 └──────────┴──────────┘
 *        x 0          6          12      (Accueil: x −8..0, z −3..4)
 *
 * The storeroom has no door from the hall: a duct in the hall carries R-01 to its twin in the
 * storeroom (teleport), from light into the dark; another (PL-18) leaves the hall through its
 * south wall, runs outside along it and enters the storeroom through its west wall.
 */
export function complexePlan(): FloorPlanInput {
  return {
    version: 1, height: HEIGHT, wall: WALL,
    ambience: { level: 0.8, shadows: false },
    rooms: [...ROOMS],
    doors: [
      { id: 'porte-couloir', x: 0, z: -1.5, kind: 'door', auto: false, look: 'office' },
      { id: 'passage-serveurs', x: 3, z: -3, kind: 'passage', width: 1.2, height: 2.1 },
      { id: 'porte-chaufferie', x: 9, z: -3, kind: 'door', auto: false, look: 'industrial' },
      { id: 'porte-sas', x: 9, z: 0, kind: 'sliding', width: 1.2, auto: false, look: 'airlock' },
      { id: 'porte-reserve', x: 4.5, z: 0, kind: 'door', look: 'fire' },
    ],
    // Twin ducts of the same shape (down, across, down): the hall's leads into the storeroom's.
    ducts: [
      { id: 'conduit-accueil', points: [[-7.4, 3.5], [-7.4, 2.2], [-4.4, 2.2], [-4.4, 1]] },
      { id: 'conduit-reserve', points: [[2.2, 4.5], [2.2, 3.2], [5.2, 3.2], [5.2, 2]] },
      // A duct outside the rooms: out through the hall's south wall, along it, into the storeroom (in
      // the twins' look, without lights: the corridor, which sees both rooms, is at its draw-call budget).
      { id: 'conduit-dehors', points: [[-0.8, 2.4], [-0.8, 4.55], [1.3, 4.55]] },
    ],
    portals: [{ id: 'teleport-reserve', from: 'conduit-accueil', to: 'conduit-reserve', both: true }],
    // Lamps placed one by one (fewer than the generated grids: the room keeps room for content);
    // each takes the look and the light of its room's mode.
    lamps: [
      { id: 'accueil-1', x: -6, z: 0 }, { id: 'accueil-2', x: -2.5, z: 1.5 },
      { id: 'couloir-1', x: 2.5, z: -1.5, turn: false }, { id: 'couloir-2', x: 8.5, z: -1.5 },
      { id: 'serveurs-1', x: 3, z: -6 },
      { id: 'chaufferie-1', x: 9, z: -6.5 },
      { id: 'sas-1', x: 9, z: 2.5 },
    ],
  };
}

/** Points of a tube laid on a surface: centre a radius off it, and the face (1 +x, 2 −x, 3 +y, 4 −y, 5 +z, 6 −z). */
const on = {
  floor: (x: number, z: number, r: number, base = 0): TubePoint => [x, base + r, z, 3],
  ceiling: (x: number, z: number, r: number): TubePoint => [x, HEIGHT - r, z, 4],
  north: (x: number, y: number, wall: number, r: number): TubePoint => [x, y, wall + WALL / 2 + r, 5],
  south: (x: number, y: number, wall: number, r: number): TubePoint => [x, y, wall - WALL / 2 - r, 6],
  west: (y: number, z: number, wall: number, r: number): TubePoint => [wall + WALL / 2 + r, y, z, 1],
  east: (y: number, z: number, wall: number, r: number): TubePoint => [wall - WALL / 2 - r, y, z, 2],
};

/**
 * Posters on every wall of every room (greg, 2026-12-09): a load test of the whole map, at the
 * load greg aims at for the Quality profile at 20 FPS (half of the 103 that slowed it at 30 FPS).
 * Spread evenly over the free spots (one every `POSTER_STEP` m along each wall, at eye height,
 * kept clear of doors, ducts, cables coming down a wall, boards and switches). Each shows an
 * AGI-R poster of the game's library drawn at random (seeded: the map never changes), sized to
 * its picture: the atlas reduces each to the size it shows in the world.
 */
const POSTER_STEP = 0.8;
const POSTER_COUNT = 51;
const POSTER_WIDTH = 0.6;
/** The library's posters (src/content/images/posters.json, `img-poster-…`): square ones, then upright ones (≈ 3:4). */
const SQUARE_POSTERS = ['agir-adapter', 'agir-balance', 'agir-boite-idee', 'agir-cables', 'agir-cadence-jaune', 'agir-cap', 'agir-chemin',
  'agir-cible', 'agir-controle', 'agir-couleur', 'agir-discipline', 'agir-donees', 'agir-eco', 'agir-energie', 'agir-engrenages-1',
  'agir-engrenages-2', 'agir-equilibre', 'agir-idee', 'agir-interupteurs', 'agir-labyrinth', 'agir-leviers', 'agir-logique-2',
  'agir-logique-3', 'agir-logique', 'agir-loin', 'agir-maint-zone', 'agir-pause', 'agir-performances', 'agir-plan', 'agir-porte',
  'agir-prisme', 'agir-qualite', 'agir-recharger-jaune-2', 'agir-recharger-jaune-3', 'agir-reseau', 'agir-style-elec', 'agir-vite-2',
  'agir-vite', 'agir-z-jaune', 'collectif', 'effort', 'energie', 'pause'];
const UPRIGHT_POSTERS = ['agir-engrenages', 'agir-maint-rouge', 'agir-recharger', 'agir-sourir', 'agir-style-1', 'agir-style-10',
  'agir-style-2', 'agir-style-3', 'agir-style-4', 'agir-style-5', 'agir-style-6', 'agir-style-7', 'agir-style-8', 'agir-style-9',
  'agir-style-rouge-1', 'agir-style-rouge-2', 'agir-z'];
/** Spots of a wall where nothing is hung: centre on the ground and half length along the wall. */
const POSTER_CLEAR: readonly [number, number, number][] = [
  [0, -1.5, 1], [3, -3, 1.1], [9, -3, 1], [9, 0, 1.1], [4.5, 0, 1],
  [-7.4, 3.5, 1.1], [0.6, 4.5, 1.1], [-4.5, 3.92, 1.3], [-0.6, -2.905, 0.6],
  [5.905, -4.6, 0.6], [5.92, -6.5, 1], [6, -5.2, 0.6], [6, -3.6, 0.6], [8.5, -8.92, 1.2], [9, -0.12, 0.6],
  [6, -8.2, 0.5], [6, -4, 0.5], [6, -6.1, 0.5],
];
/** Objects left free under the limit of a level, so an author can still add to Complexe in the Lab. */
const POSTER_MARGIN = 8;
/** Up to `most` posters, spread evenly over every free spot of every wall. */
function posters(most: number): Entity[] {
  const list: Entity[] = [];
  const free = (x: number, z: number) => POSTER_CLEAR.every(([cx, cz, r]) => Math.hypot(x - cx, z - cz) > r);
  const face = WALL / 2 + 0.006;
  for (const item of ROOMS) {
    const { id, x: x0, z: z0, width, depth } = item;
    const base = 'raise' in item ? Number(item.raise) : 0;
    const walls: [number, number, number, number, '+x' | '-x' | '+z' | '-z'][] = [
      [x0, z0 + face, x0 + width, z0 + face, '+z'], [x0, z0 + depth - face, x0 + width, z0 + depth - face, '-z'],
      [x0 + face, z0, x0 + face, z0 + depth, '+x'], [x0 + width - face, z0, x0 + width - face, z0 + depth, '-x'],
    ];
    for (const [ax, az, bx, bz, facing] of walls) {
      const length = Math.hypot(bx - ax, bz - az);
      const count = Math.floor((length - 1) / POSTER_STEP);
      for (let n = 0; n < count; n++) {
        const t = (length - (count - 1) * POSTER_STEP) / 2 + n * POSTER_STEP;
        const x = ax + (bx - ax) * t / length;
        const z = az + (bz - az) * t / length;
        if (!free(x, z)) continue;
        list.push({
          id: `affiche-${id}`, label: 'Affiche', position: [x, base + 1.45, z], size: [0, 0, 0], color: '#ffffff', solid: false,
          mechanism: { type: 'decal', facing, content: 'texture', frame: 'none', clue: false, reveal: 'always' },
        } as Entity);
      }
    }
  }
  const keep = Math.max(0, Math.min(most, list.length));
  // Every picture of the library once, in a shuffled order (seeded), before any comes back.
  const all = [...SQUARE_POSTERS, ...UPRIGHT_POSTERS];
  let seed = 4127;
  for (let i = all.length - 1; i > 0; i--) {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    const j = Math.floor(seed / 65536) % (i + 1);
    [all[i], all[j]] = [all[j]!, all[i]!];
  }
  return Array.from({ length: keep }, (_, n) => {
    const poster = list[Math.floor(n * list.length / keep)]!;
    const name = all[n % all.length]!;
    const height = UPRIGHT_POSTERS.includes(name) ? 0.8 : POSTER_WIDTH;
    const across = poster.mechanism?.type === 'decal' && poster.mechanism.facing[1] === 'x';
    return {
      ...poster, id: `${poster.id}-${n + 1}`, size: across ? [0.01, height, POSTER_WIDTH] : [POSTER_WIDTH, height, 0.01],
      mechanism: { ...poster.mechanism!, texture: `img-poster-${name}` },
    } as Entity;
  });
}

/** Floor lines: the way through the corridor, hazard round the boiler, stop line, exit. */
function floorLines(): RouteData[] {
  return [
    { id: 'ligne-circulation', profile: 'floor-line', color: 'yellow', arrows: 'forward', points: [[0.6, -1.5], [3, -1.5], [9, -1.5], [9, -0.6]] },
    { id: 'ligne-serveurs', profile: 'floor-line', color: 'blue', arrows: 'forward', style: 'dashed', points: [[3, -2], [3, -2.7]] },
    { id: 'ligne-chaudiere', profile: 'floor-line', color: 'yellow', style: 'hazard', width: 0.12, points: [[7.8, -5.45], [11.8, -5.45]] },
    { id: 'ligne-arret', profile: 'floor-line', color: 'red', width: 0.12, points: [[8.2, -0.4], [9.8, -0.4]] },
    { id: 'ligne-sortie', profile: 'floor-line', color: 'green', style: 'double', arrows: 'forward', points: [[9, 0.6], [9, 2], [11, 2]] },
    { id: 'ligne-accueil', profile: 'floor-line', color: 'white', style: 'dashed', points: [[-6, -1.5], [-0.6, -1.5]] },
  ];
}

/** Cables: racks to the breaker on the raised floor, the breaker's signal cable to the boiler room door. */
function cables(): RouteData[] {
  const r = 0.01;
  const list: RouteData[] = [];
  ['black', 'grey', 'blue', 'black'].forEach((color, index) => {
    const x = 0.9 + index * 0.7;
    // From the top of each rack up to the ceiling, along it, down the east wall to the breaker.
    const z = -8.6 + index * 0.05;
    list.push({ id: `cable-baie-${index + 1}`, profile: 'cable', color, radius: r, sag: 0.1, points: [[x + 0.15, RAISE + 2 + r, -8.4, 3], on.ceiling(x + 0.15, z, r), on.ceiling(5.85 - index * 0.03, z, r), on.ceiling(5.85 - index * 0.03, -5 - index * 0.05, r), on.east(RAISE + 0.6, -5 - index * 0.05, 6, r)] });
  });
  // The red signal cable: from the breaker, up the east wall, along the corridor ceiling, down to
  // the boiler room door. It glows while the breaker is on (docs/55 § 8.2).
  list.push({
    id: 'cable-disjoncteur', profile: 'cable', color: 'red', radius: 0.012, sag: 0, signal: 'disjoncteur',
    points: [on.east(RAISE + 0.45, -4.6, 6, 0.012), on.east(HEIGHT - 0.2, -4.6, 6, 0.012), on.east(HEIGHT - 0.2, -3.3, 6, 0.012), [5.9, HEIGHT - 0.2, -2.6], on.ceiling(8.2, -2.6, 0.012), on.north(8.2, 2.3, -3, 0.012)],
  });
  // Slung across the corridor, from wall to wall.
  (['yellow', 'grey'] as const).forEach((color, index) => {
    list.push({ id: `travers-${index + 1}`, profile: 'cable', color, radius: 0.01, sag: 0.08 + index * 0.04, points: [on.north(4.5 + index * 3, 2.5, -3, 0.01), on.south(4.5 + index * 3, 2.5, 0, 0.01)] });
  });
  list.push({ id: 'canalisation', profile: 'cable', look: 'busbar', color: 'grey', radius: 0.025, sag: 0, points: [on.south(0.4, 2.45, 0, 0.025), on.south(11.6, 2.45, 0, 0.025)] });
  return list;
}

/** Pipes of the boiler room: along the walls with clamps, one overhead, one solid on the floor. */
function pipes(): RouteData[] {
  const list: RouteData[] = [];
  (['red', 'blue'] as const).forEach((color, index) => {
    const r = 0.04;
    const y = 0.7 + index * 0.35;
    list.push({ id: `chaufferie-${index + 1}`, profile: 'pipe', color, radius: r, clamps: true, points: [on.west(y, -8.2, 6, r), on.west(y, -4, 6, r), on.west(HEIGHT - 0.3, -4, 6, r)] });
  });
  list.push({ id: 'collecteur', profile: 'pipe', color: 'metal', radius: 0.08, clamps: true, points: [on.ceiling(6.8, -8.3, 0.08), on.ceiling(11.2, -8.3, 0.08), on.ceiling(11.2, -3.8, 0.08)] });
  list.push({ id: 'retour', profile: 'pipe', color: 'green', radius: 0.035, clamps: true, points: [on.ceiling(1, -2.4, 0.035), on.ceiling(11, -2.4, 0.035)] });
  // A solid pipe on the floor (12 cm): R-01 goes round it.
  const low = 0.06;
  list.push({ id: 'tuyau-sol', profile: 'pipe', color: 'yellow', radius: low, clamps: true, solid: true, points: [on.floor(11.85 - low, -5.2, low), on.floor(8, -5.2, low)] });
  return list;
}

/**
 * « Complexe » (EX-1): the reference map of the Lab, built with its own tools. Six rooms in six
 * light modes; cables, pipes and floor lines; a raised floor; twin ducts with a teleport; a
 * terminal; reactions, memories and objectives; looping animations (« Animer »).
 *
 * The way: the hall switch opens the corridor. Follow the yellow line. In the server room
 * (raised, dim), the breaker powers the red cable, which opens the boiler room. There (red
 * emergency light, beacon), push the crate onto the plate: the airlock opens. Its terminal wants
 * the code painted in the dark storeroom, reached by the hall's duct (M: fold up), lamp on (F).
 */
export function complexeRoom(): Room {
  const built = demoRoom(complexePlan(), 'carte-complexe', 'Complexe', {
    spawn: [-3.5, 0, 0.6],
    settings: {
      capabilities: { lamp: 'start', jump: 'off', camera: 'off', projector: 'off', gripper: 'off' },
      robotModes: { allowed: ['compact', 'tall'], start: 'tall' },
      idleReactions: { enabled: true, delay: 30 },
      loading: { title: 'Complexe', mode: 'mix', transmissions: [{ id: 'complexe-1', text: 'Station technique : alimentation partielle, éclairage de secours.' }] },
    },
    entities: structure => {
      const { entities, add, put } = content(structure);
      // Hall (warm): two desks, chairs of one model, the switch of the corridor door.
      put('kit:desk', 'accueil-bureau-1', 'Bureau d’accueil', [-6, -2.2]);
      put('kit:desk', 'accueil-bureau-2', 'Bureau d’accueil', [-3, -2.2]);
      // Four chairs of one model round the low table (atelier Meshs: « Cet objet seul » or « Tous »).
      for (const [n, x, z] of [[1, -2.9, 2.6], [2, -1.5, 2.6], [3, -2.2, 1.9], [4, -2.2, 3.3]] as const) put('kit:meeting-chair', `accueil-chaise-${n}`, 'Chaise', [x, z]);
      put('kit:coffee-table', 'accueil-table', 'Table basse', [-2.2, 2.6]);
      put('kit:wall-switch', 'interrupteur-couloir', 'Interrupteur du couloir', [-0.6, -2.905], { position: [-0.6, 0.35, -2.905] });
      add(board('panneau-accueil', 'Complexe', [
        '[E] l’interrupteur ouvre le couloir.',
        'Suivez la ligne jaune.',
        'La réserve n’a pas de porte d’ici :',
        'le conduit y mène ([M] se replier).',
      ], [-4.5, 1.3, 3.92], '-z', 1.9));
      // Corridor (cold neon): extinguisher, exit sign.
      put('kit:fire-extinguisher', 'extincteur', 'Extincteur', [5.6, -0.4]);
      put('kit:exit-sign', 'panneau-sortie', 'Sortie', [9, -0.12], { position: [9, 2.3, -0.12] });
      // Server room (dim, raised): racks, the breaker and its lamp.
      for (const [n, x] of [[1, 0.9], [2, 1.6], [3, 2.3], [4, 3]] as const) put('kit:server-rack', `baie-${n}`, 'Baie serveur', [x, -8.4], { position: [x, RAISE + 1, -8.4] });
      put('kit:wall-switch', 'disjoncteur', 'Disjoncteur de la chaufferie', [5.905, -4.6], { position: [5.905, RAISE + 0.35, -4.6] }, 1);
      put('lamp', 'voyant-disjoncteur', 'Voyant du disjoncteur', [5.75, -5.2], { position: [5.75, RAISE + 0.7, -5.2] });
      add(board('panneau-serveurs', 'Salle serveurs', ['Le disjoncteur alimente', 'le câble rouge de la chaufferie.'], [5.92, RAISE + 1.4, -6.5], '-x', 1.4));
      // Boiler room (red emergency, its lamp in « Urgence »): the crate and its plate.
      put('push-block', 'caisse', 'Caisse à pousser', [7.6, -7.8]);
      put('weight-plate', 'plaque-sas', 'Plaque : ouvre le sas', [10.4, -6.3]);
      add(board('panneau-chaufferie', 'Chaufferie', ['Poussez la caisse sur la plaque :', 'le sas s’ouvre.', 'Le tuyau jaune au sol bloque la caisse.'], [8.5, 1.3, -8.92], '+z', 1.7));
      // Storeroom (pitch dark): the code on the floor, shelves.
      put('kit:cardboard-box', 'cartons', 'Cartons', [5, 4.3]);
      add({ id: 'code-sol', label: 'Code peint au sol', position: [2, 0.002, 1.2], size: [0.6, 0.01, 0.3], color: '#f4f1e8', solid: false,
        mechanism: { type: 'decal', facing: '+y', content: 'text', text: COMPLEXE_CODE, clue: true, reveal: 'robot-lamp', frame: 'none' } } as Entity);
      // Airlock: terminal and exit.
      put('terminal', 'terminal', 'Terminal du sas', [11, 0.9], {
        mechanism: { type: 'terminal', prompt: 'Code de sortie ?', answers: [COMPLEXE_CODE], hint: 'La réserve noire : allumez la lampe et regardez le sol.' },
      });
      put('exit', 'sortie', 'Trappe de sortie', [11, 3.2], { model: 'exit-hatch', mechanism: { type: 'exit', locked: true } });
      add(...posters(Math.min(POSTER_COUNT, ROOM_LIMITS.entities - structure.entities.length - entities.length - POSTER_MARGIN)));
      return entities;
    },
    links: [
      { from: 'disjoncteur', to: 'voyant-disjoncteur' },
      { from: 'disjoncteur', to: 'plan-door-porte-chaufferie' },
      { from: 'plaque-sas', to: 'plan-door-porte-sas' },
      { from: 'terminal', to: 'sortie', input: 'in' },
    ],
    reactions: [
      { id: 'intro', label: 'Accueil', when: [{ on: 'level-starts' }], do: [say('Station technique. Ouvrez le couloir, puis suivez la ligne jaune.', 5)] },
      { id: 'ouvrir-couloir', label: 'Ouvrir le couloir', group: 'Portes', once: true, when: [{ on: 'activated', entity: 'interrupteur-couloir' }],
        do: [turnOn('plan-door-porte-couloir'), say('Le couloir s’ouvre.')] },
      { id: 'courant', label: 'Courant rétabli', once: true, when: [{ on: 'turns-on', entity: 'disjoncteur' }], do: [cue('success'), say('Le câble rouge s’allume : la chaufferie s’ouvre.')] },
      { id: 'sas', label: 'Sas ouvert', once: true, when: [{ on: 'turns-on', entity: 'plaque-sas' }], do: [cue('success'), say('Le sas s’ouvre. Il demande un code.')] },
    ],
    objectives: {
      order: 'any',
      steps: [
        { id: 'couloir', label: 'Ouvrir le couloir', signal: 'interrupteur-couloir', expected: true },
        { id: 'courant', label: 'Rétablir le courant de la chaufferie', signal: 'disjoncteur', expected: true },
        { id: 'sas', label: 'Ouvrir le sas', signal: 'plaque-sas', expected: true },
        { id: 'code', label: 'Taper le code de la réserve', signal: 'terminal', expected: true },
      ],
    },
    routes: withSolidBodies({ routes: [...floorLines(), ...cables(), ...pipes()] }).routes,
  });
  // « Animer »: a faulty neon in the corridor, the alarm lamp of the boiler room (ambiances, docs/46 § 6.6).
  const preset = (id: string) => animationPresets.find(item => item.id === id)!;
  return roomSchema.parse(setAmbiance(setAmbiance(built, 'plan-lamp-couloir-2', preset('neon'), 'always'), 'plan-lamp-chaufferie-1', preset('emergency'), 'always'));
}
