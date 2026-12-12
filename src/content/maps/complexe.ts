import { setAmbiance } from '../ambiance';
import { animationPresets } from '../animation/presets';
import { ROOM_THEMES, type RoomLightMode, type RoomTheme } from '../floor-plan-data';
import { floorPlanSchema, ROOM_LIMITS, type Entity, type FloorPlanInput, type Room } from '../room';
import { storeyElevation } from '../floor-plan-storeys';
import { roomSchema } from '../room-migrations';
import type { RouteData } from '../room';
import type { TubePoint } from '../route-schema';
import { withSolidBodies } from '../tube-solid';
import { board, content, cue, demoRoom, piece, say, turnOn } from '../demos/demo-kit';
import type { Pipe } from '../route-schema';
import { withSprinklers } from '../sprinklers';
import { createFormPiece, withFormChange } from '../forms';
import { insertPrefab, prefabLibrary } from '../prefabs';
import { withSuccessNote } from '../puzzle-rewards';
import { turnedPrefab } from '../door-prefabs';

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

// Floors (MS-1, docs/78): the small green room shows the jointed plastic mats rising up its walls,
// in relief (MS-5: Normal and Qualité; the mats are only in this room, so no material more).
// The other rooms keep their theme floors: each new floor is one more material and one more
// batch drawn, and the corridor and its neighbours (ZIA's room included) are at 100 objects drawn for 100.
// Walls (MS-2): the rooms keep their theme walls; board-formed concrete (béton banché) on any room of
// the ground storey is one more batch drawn and puts the corridor at 101 objects drawn for 100.
/** The rooms of the ground storey, each in its light mode (EX-1). */
const ROOMS = [
  // Ceiling lamps by preset (MS-3): the corridor's whole ceiling as a LED panel (no lamp: two live
  // lights fewer for it and its neighbours); enamel shades hanging 90 cm in the small green room.
  // Not in the hall: the corridor sees it, and one more lamp object there puts it at 101 for 100.
  room('accueil', 'Accueil', [-9, -3, 9, 7], 'office', 'warm'),
  // ZIA's network (lot Z-4): good in the hall, the green room and her room; medium in the corridor
  // and the airlock; weak in the servers' and boiler rooms; none in the dark rooms (greg 2026-12-12).
  room('couloir', 'Couloir technique', [0, -3, 12, 3], 'technical', 'cold', { fixtures: { kind: 'glow' }, ziaNetwork: 2 }),
  room('serveurs', 'Salle serveurs', [0, -9, 6, 6], 'technical', 'dim', { raise: RAISE, ziaNetwork: 1 }),
  room('chaufferie', 'Chaufferie', [6, -9, 6, 6], 'storage', 'emergency', { ziaNetwork: 1 }),
  room('reserve', 'Réserve noire', [0, 0, 6, 5], 'storage', 'dark', { ziaNetwork: 0 }),
  // Yellow light beside the dark storeroom, through a door that opens by itself (greg, 2026-12-10).
  room('sas', 'Sas de sortie', [6, 0, 6, 4], 'technical', 'warm', { ziaNetwork: 2 }),
  // West of the hall (greg's point 308, 2026-12-11): a small dark room and a small room in green light.
  room('sombre', 'Petite pièce sombre', [-12, -3, 3, 3.5], 'storage', 'dark', { ziaNetwork: 0 }),
  room('verte', 'Petite pièce verte', [-12, 0.5, 3, 3.5], 'lab', 'green', { floor: { material: 'resin', tint: '#9fb4a6', relief: 0.6 }, skirting: 'cove', fixtures: { kind: 'pendant', look: 'dish', density: 12, drop: 0.9 } }),
];

/** Ceiling of ZIA's room: a high storey (greg's point 308). */
const UPSTAIRS_HEIGHT = 4.5;
/** The room of the storey above (PL-5): over the hall and a little beyond, lit, high, ZIA's screens, a conveyor, a lift. */
const UPSTAIRS = room('zia', 'Salle de ZIA', [-9, -3, 11, 7], 'office', 'cold', { storey: 1, height: UPSTAIRS_HEIGHT });

/** Code painted on the floor of the dark storeroom, read with the robot's lamp. */
export const COMPLEXE_CODE = '4127';

/**
 * Plan of « Complexe », the crash test map of the Lab (greg, 2026-12-10: it shows every big
 * change of the engine and the Lab, its logic may change each time). Two storeys.
 *
 *  Ground storey
 *     z −9 ┌──────────┬──────────┐
 *          │ Serveurs │Chaufferie│   dim (raised 30 cm) · red emergency
 *     z −3 ├──────────┴──────────┤
 *  Accueil │      Couloir        │   warm · cold neon
 *     z  0 ├──────────┬──────────┤
 *          │ Réserve  ⇆   Sas    │   pitch dark · yellow (warm), door opening by itself
 *     z  5 └──────────┴──────────┘
 *        x 0          6          12      (Accueil: x −9..0, z −3..4, stairs up)
 *  West of the hall (x −12..−9): a small dark room (z −3..0.5) and a small green one (z 0.5..4).
 *
 *  Storey 1: « Salle de ZIA », x −9..2, z −3..4 (over the hall), 4,5 m high and lit, reached by the
 *  stairs (humanoid) or by the tank's stairwell (switchbacks on belts that start as R-01 comes
 *  near, x −8.4..−4.9, z −3..−1.4).
 *
 * Ducts, all without light: the hall's is a trap (a hole into the dark: R-01 is sent back to its
 * start); one leaves the green room and comes out in the hall, by the desk; another (PL-18) leaves the hall
 * through its south wall and enters the storeroom. Upstairs, a duct leaves
 * ZIA's room eastwards and ends over the storeroom's: R-01 falls into it (PL-6c), into the dark.
 * In the airlock a duct ends in a dead end that sends R-01 up to a duct of ZIA's room (teleport
 * between storeys, PL-6b).
 */
export function complexePlan(): FloorPlanInput {
  return {
    version: 1, height: HEIGHT, wall: WALL,
    ambience: { level: 0.8, shadows: false },
    storeys: [{ label: 'Rez-de-chaussée' }, { label: 'Étage de ZIA' }],
    rooms: [...ROOMS, UPSTAIRS],
    doors: [
      { id: 'porte-couloir', x: 0, z: -1.5, kind: 'door', auto: false, look: 'office' },
      { id: 'passage-serveurs', x: 3, z: -3, kind: 'passage', width: 1.2, height: 2.1 },
      { id: 'porte-chaufferie', x: 9, z: -3, kind: 'door', auto: false, look: 'industrial' },
      { id: 'porte-sas', x: 9, z: 0, kind: 'sliding', width: 1.2, auto: false, look: 'airlock' },
      { id: 'porte-reserve', x: 4.5, z: 0, kind: 'door', look: 'fire' },
      { id: 'porte-reserve-sas', x: 6, z: 1, kind: 'sliding', width: 1, look: 'airlock' },
      // The small rooms west of the hall: the dark one through a door that opens by itself, the
      // green one through an opening up to the ceiling (its light spills into the hall).
      { id: 'porte-sombre', x: -9, z: -1, kind: 'sliding', width: 0.9, look: 'industrial' },
      { id: 'passage-verte', x: -9, z: 1.9, kind: 'arch', width: 0.9 },
    ],
    // Stairs from the hall up to ZIA's room (PL-6a): 6,55 m of steps, the slab opened over them.
    // and a stairwell of the tank (ES-3) in the hall's north-west corner, in switchbacks on moving belts (ES-5):
    // E in front of its way in folds R-01 up (ES-4).
    stairs: [{ id: 'escalier', x: -7.6, z: -0.2, direction: '+x', width: 1, steps: 'human', sides: ['none', 'rail'] }, { id: 'cage', x: -4.9, z: -2.55, direction: '-x', width: 1, steps: 'switchback', belt: true }],
    ducts: [
      // The trap (greg's point 308): a dead end with a hole into the dark (PL-21), a « déconnexion »
      // that always sends R-01 back to its start, in the hall.
      { id: 'conduit-accueil', points: [[-6.6, 2.2], [-4, 2.2]], capped: [false, true], openings: [{ side: 0, at: 1.6, face: 'bottom' }] },
      // From the green room through the wall into the hall (one wall crossed).
      // Its hatch in the green room opens by itself as R-01 comes (lot CD-3; not in the hall, which the
      // corridor sees: it is at its draw-call budget).
      { id: 'conduit-entree', points: [[-10.5, 2.4], [-10.5, 3.3], [-7, 3.3]], hatch: [true, false], hatchAuto: [true, false] },
      { id: 'conduit-reserve', points: [[2.2, 4.5], [2.2, 3.2], [5.2, 3.2], [5.2, 2]] },
      // A duct outside the rooms: out through the hall's south wall, along it, into the storeroom (in
      // the twins' look, without lights: the corridor, which sees both rooms, is at its draw-call budget).
      // A grate in its roof (PL-21), in the hall: the ceiling shows through.
      { id: 'conduit-dehors', points: [[-0.8, 2.4], [-0.8, 4.55], [1.3, 4.55]], openings: [{ side: 0, at: 0.65, face: 'top', grate: true }] },
      // Upstairs: out of ZIA's room through its east wall, up 40 cm (steps inside: a height per
      // point, PL-19), closed over the storeroom's duct (a fall, PL-6c).
      { id: 'conduit-chute', storey: 1, points: [[-2.8, 3.2], [0, 3.2], [3, 3.2]], levels: [0, 0.4, 0.4], capped: [false, true] },
      // Airlock (yellow): a dead end along its south wall that sends R-01 upstairs (PL-6b).
      { id: 'conduit-monte', points: [[6.8, 2.4], [6.8, 3.55], [9.6, 3.55]], capped: [false, true] },
      { id: 'conduit-zia', storey: 1, points: [[-7.4, 3.3], [-7.4, 1.2]] },
    ],
    portals: [
      { id: 'chute-reserve', from: 'conduit-chute', fromEnd: 1, to: 'conduit-reserve' },
      { id: 'monte-zia', from: 'conduit-monte', fromEnd: 1, to: 'conduit-zia' },
    ],
    // Lamps placed one by one (fewer than the generated grids: the room keeps room for content);
    // each takes the look and the light of its room's mode.
    lamps: [
      // One lamp in the hall (greg's point 308): the corridor, which sees it, stays at its 100 objects drawn.
      { id: 'accueil-1', x: -4, z: 1.6 },
      { id: 'serveurs-1', x: 3, z: -6 },
      { id: 'chaufferie-1', x: 9, z: -6.5 },
      { id: 'sas-1', x: 9, z: 2.5 },
      { id: 'zia-1', storey: 1, x: -3.5, z: 1 },
    ],
  };
}

/** Height of the floor of ZIA's room (storey 1) above the ground. */
const UP = storeyElevation(floorPlanSchema.parse(complexePlan()), 1);

/** Points of a tube laid on a surface: centre a radius off it, and the face (1 +x, 2 −x, 3 +y, 4 −y, 5 +z, 6 −z). */
const on = {
  floor: (x: number, z: number, r: number, base = 0): TubePoint => [x, base + r, z, 3],
  ceiling: (x: number, z: number, r: number, base = 0): TubePoint => [x, base + HEIGHT - r, z, 4],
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
// 51 again (greg, 2026-12-12: 500 objects a room): AF-7, HJ-5 and OU-3b had taken five of them for room.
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
  // The door between the storeroom and the airlock, the green arrows of the airlock.
  [6, 1, 0.9], [11.92, 2, 1.1],
  // Laid-out posters of lot AF-3: an alert in the boiler room, an information in the airlock.
  [10.2, -3, 0.75], [10.6, 0, 0.75],
  // Boards of lot AF-6 in the green room: a whiteboard and a slate on its west wall, a canvas on the north one.
  [-12, 1.5, 0.8], [-12, 3.2, 0.6], [-10.5, 4, 0.6],
  // The small rooms west of the hall: their doors, the green room's duct.
  [-9, -1, 1], [-9, 1.9, 1], [-9, 3.3, 0.7],
];
/** The arrival room (the robot starts there): its posters are the big ones below, not the spread ones. */
const ARRIVAL = 'accueil';
/** Big posters of the arrival room: where along its wall, which wall, and their share of the wall's height. */
const BIG_POSTERS: readonly [number, 'north' | 'south' | 'west' | 'east', number][] = [
  // (The north-west corner is the stairwell of the tank, ES-3; the west wall has the doors of the small rooms.)
  [2.3, 'east', 1], [-4.1, 'north', 0.5], [-2.2, 'north', 0.75], [-2.4, 'south', 0.6], [0.4, 'west', 0.5],
];
/** Objects left free under the limit of a level, so an author can still add to Complexe in the Lab. */
const POSTER_MARGIN = 8;
/** Room plates over the doors, on the side the door is seen from (lot AF-2): id, text, place (x, height, z), side. */
const DOOR_PLATES: readonly (readonly [string, string, [number, number, number], '+x' | '-x' | '+z' | '-z'])[] = [
  ['accueil', 'ACCUEIL', [0.081, 2.3, -1.5], '+x'],
  ['couloir', 'COULOIR TECHNIQUE', [-0.081, 2.3, -1.5], '-x'],
  ['serveurs', 'SALLE SERVEURS', [3, 2.3, -2.919], '+z'],
  ['chaufferie', 'CHAUFFERIE', [9, 2.3, -2.919], '+z'],
  ['reserve', 'RÉSERVE', [4.5, 2.3, -0.081], '-z'],
  // Over the exit sign.
  ['sas', 'SAS DE SORTIE', [9, 2.58, -0.081], '-z'],
];

/** Up to `most` posters, spread evenly over every free spot of every wall. */
function posters(most: number): Entity[] {
  const list: Entity[] = [];
  const free = (x: number, z: number) => POSTER_CLEAR.every(([cx, cz, r]) => Math.hypot(x - cx, z - cz) > r);
  const face = WALL / 2 + 0.006;
  for (const item of ROOMS) {
    if (item.id === ARRIVAL) continue;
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
  const keep = Math.max(0, Math.min(most - BIG_POSTERS.length, list.length));
  const all = shuffledPosters();
  const spread = Array.from({ length: keep }, (_, n) => {
    const poster = list[Math.floor(n * list.length / keep)]!;
    const name = all[n % all.length]!;
    const height = UPRIGHT_POSTERS.includes(name) ? 0.8 : POSTER_WIDTH;
    const across = poster.mechanism?.type === 'decal' && poster.mechanism.facing[1] === 'x';
    return {
      ...poster, id: `${poster.id}-${n + 1}`, size: across ? [0.01, height, POSTER_WIDTH] : [POSTER_WIDTH, height, 0.01],
      mechanism: { ...poster.mechanism!, texture: `img-poster-${name}` },
    } as Entity;
  });
  // The arrival room: five big posters, from half the wall's height to all of it (greg,
  // 2026-12-10), their pictures the next ones of the shuffled library (each poster still unique).
  const big = BIG_POSTERS.map(([along, wall, share], n) => {
    const name = all[(keep + n) % all.length]!;
    const height = Math.round(HEIGHT * share * 100) / 100;
    const width = Math.round(height * (UPRIGHT_POSTERS.includes(name) ? 0.75 : 1) * 100) / 100;
    const face = WALL / 2 + 0.006;
    const [x, z, facing] = wall === 'north' ? [along, -3 + face, '+z'] : wall === 'south' ? [along, 4 - face, '-z'] : wall === 'east' ? [-face, along, '-x'] : [-9 + face, along, '+x'];
    const across = facing[1] === 'x';
    return {
      id: `affiche-${ARRIVAL}-${keep + n + 1}`, label: `Grande affiche (${Math.round(share * 100)} % du mur)`,
      position: [x, Math.max(height / 2, Math.min(1.45, HEIGHT - height / 2)), z], size: across ? [0.01, height, width] : [width, height, 0.01], color: '#ffffff', solid: false,
      mechanism: { type: 'decal', facing, content: 'texture', frame: 'none', clue: false, reveal: 'always', texture: `img-poster-${name}` },
    } as Entity;
  });
  return [...spread, ...big];
}

/** Every picture of the library once, in a shuffled order (seeded: the map never changes), before any comes back. */
function shuffledPosters() {
  const all = [...SQUARE_POSTERS, ...UPRIGHT_POSTERS];
  let seed = 4127;
  for (let i = all.length - 1; i > 0; i--) {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    const j = Math.floor(seed / 65536) % (i + 1);
    [all[i], all[j]] = [all[j]!, all[i]!];
  }
  return all;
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

/**
 * « Tracés » of the last lots, upstairs and in the airlock: a cable tray across ZIA's ceiling
 * (TR-10), a floor protector over the way to the conveyor, a hazard band at the foot of the wall
 * by the conveyor and green arrows on the airlock's wall to the exit (TR-7b).
 */
function newTraces(): RouteData[] {
  return [
    { id: 'chemin-cables', profile: 'cable', look: 'tray', color: 'grey', radius: 0.025, sag: 0, points: [on.ceiling(-7.6, 0, 0.025, UP + UPSTAIRS_HEIGHT - HEIGHT), on.ceiling(1.6, 0, 0.025, UP + UPSTAIRS_HEIGHT - HEIGHT)] },
    { id: 'passe-cable', profile: 'cable', look: 'protector', color: 'yellow', radius: 0.015, sag: 0, points: [on.floor(-1.2, -2.8, 0.015, UP), on.floor(-1.2, 2.5, 0.015, UP)] },
    { id: 'bande-danger', profile: 'barrier', kind: 'paint', style: 'hazard', color: 'yellow', radius: 0.05, height: 0.03, solid: false, points: [on.south(-6.5, UP + 0.4, 4, 0), on.south(-2, UP + 0.4, 4, 0)] },
    { id: 'fleches-sortie', profile: 'barrier', kind: 'paint', style: 'arrows', color: 'green', radius: 0.04, height: 0.03, solid: false, points: [on.east(1.5, 0.6, 12, 0), on.east(1.5, 3.4, 12, 0)] },
  ] as RouteData[];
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

/** Every route of the map, with the sprinklers generated from the green pipe of the corridor (TR-9). */
function traced(): RouteData[] {
  const routes = [...floorLines(), ...cables(), ...pipes(), ...newTraces()];
  const main = routes.find(route => route.id === 'retour') as Pipe;
  return withSprinklers(routes, main, floorPlanSchema.parse(complexePlan())) as RouteData[];
}

/**
 * « Complexe » (EX-1): the reference map of the Lab, built with its own tools. Six rooms in six
 * light modes; cables, pipes and floor lines; a raised floor; twin ducts with a teleport; a
 * terminal; reactions, memories and objectives; looping animations (« Animer »).
 *
 * The way: the hall switch opens the corridor. Follow the yellow line. In the server room
 * (raised, dim), the breaker powers the red cable, which opens the boiler room. There (red
 * emergency light, beacon), push the crate onto the plate: the airlock opens. Its terminal wants
 * the code painted in the dark storeroom, reached by the hall's duct (1: fold up), lamp on (F).
 */
export function complexeRoom(): Room {
  const built = demoRoom(complexePlan(), 'carte-complexe', 'Complexe', {
    // North of the stairs, by the corridor door: the way to the switch stays straight.
    spawn: [-2, 0, -1.2],
    // A battery to see the HUD's button and the cost of the lamp's boost (HJ-1, HJ-2): ample for
    // the whole tour, tripled with the new default (greg, 2026-12-12: ≈ 1 h of lamp at 4 m, a 10 s
    // boost takes 2 %, half of it folded in tank compact). Game over: « Charge au départ » 3 %.
    battery: { capacity: 300, perMetre: 0.3, perRadian: 0.05, lampPerSecond: 0.1, perAction: 0.5, idlePerSecond: 0 },
    settings: {
      // Jump from the start: the blocks of ZIA's room (lot P-1).
      capabilities: { lamp: 'start', jump: 'start', camera: 'off', projector: 'off', gripper: 'off' },
      robotModes: { allowed: ['compact', 'tall', 'humanoid'], start: 'tall' },
      idleReactions: { enabled: true, delay: 30 },
      loading: { title: 'Complexe', mode: 'mix', transmissions: [{ id: 'complexe-1', text: 'Station technique : alimentation partielle, éclairage de secours.' }] },
      // Atelier Sons (docs/76, SO-7): two variants of the level, one on the airlock door, one on
      // the push of a crate (« Interactions »).
      soundLibrary: {
        'son-sas-hydraulique': { label: 'Sas hydraulique', base: 'door-open', recipe: { pitch: 0.55, gain: 1, speed: 0.7 } },
        'son-carton': { label: 'Carton poussé', base: 'thud', recipe: { pitch: 0.7, gain: 0.8 } },
      },
      actionSounds: { push: 'son-carton' },
    },
    entities: structure => {
      const { entities, add, put } = content(structure);
      // Hall (warm): two desks (one south of the stairs: the stairwell of the tank takes the north-west
      // corner), chairs of one model, the switch of the corridor door.
      put('kit:desk', 'accueil-bureau-1', 'Bureau d’accueil', [-5.5, 1.1]);
      put('kit:desk', 'accueil-bureau-2', 'Bureau d’accueil', [-3, -2.2]);
      // Four chairs of one model round the low table (atelier Meshs: « Cet objet seul » or « Tous »).
      for (const [n, x, z] of [[1, -2.9, 2.6], [2, -1.5, 2.6], [3, -2.2, 1.9], [4, -2.2, 3.3]] as const) put('kit:meeting-chair', `accueil-chaise-${n}`, 'Chaise', [x, z]);
      put('kit:coffee-table', 'accueil-table', 'Table basse', [-2.2, 2.6]);
      put('kit:wall-switch', 'interrupteur-couloir', 'Interrupteur du couloir', [-0.6, -2.905], { position: [-0.6, 0.35, -2.905] });
      add(board('panneau-accueil', 'Complexe', [
        '[E] l’interrupteur ouvre le couloir.',
        'Suivez la ligne jaune.',
        'La réserve : le conduit du mur sud',
        '(est) y mène. Celui de l’ouest est',
        'un piège. [1] se replier.',
      ], [-4.5, 1.3, 3.92], '-z', 1.9));
      // Lot CM-1 (greg 2026-12-12): a camera on its own mount, high on the hall's south wall, that
      // sweeps the hall in amber and follows R-01 up and down within its tilt.
      put('security-camera', 'accueil-camera', 'Caméra de l’accueil', [-7, 3.775], {
        position: [-7, 2.3, 3.775], yaw: 2,
        mechanism: { type: 'security-camera', range: 6, halfAngle: 0.35, yaw: -0.3, pitch: 0.55, sweep: 0.7, period: 10, track: true, cone: true, tilt: 0.35, coneColor: 'amber' },
      });
      // Corridor (cold neon): extinguisher, exit sign.
      put('kit:fire-extinguisher', 'extincteur', 'Extincteur', [5.6, -0.4]);
      put('kit:exit-sign', 'panneau-sortie', 'Sortie', [9, -0.12], { position: [9, 2.3, -0.12] });
      // Server room (dim, raised): racks and the breaker.
      for (const [n, x] of [[1, 0.9], [2, 1.6], [3, 2.3], [4, 3]] as const) put('kit:server-rack', `baie-${n}`, 'Baie serveur', [x, -8.4], { position: [x, RAISE + 1, -8.4] });
      put('kit:wall-switch', 'disjoncteur', 'Disjoncteur de la chaufferie', [5.905, -4.6], { position: [5.905, RAISE + 0.35, -4.6] }, 1);
      // (No indicator lamp by the breaker: the red cable glows when it is on, and the corridor, which
      // sees this room, stays under its 100 objects drawn of « PC modeste », 3 objects fewer.)
      add(board('panneau-serveurs', 'Salle serveurs', ['Le disjoncteur alimente', 'le câble rouge de la chaufferie.'], [5.92, RAISE + 1.4, -6.5], '-x', 1.4));
      // Boiler room (red emergency, its lamp in « Urgence »): the crate and its plate.
      put('push-block', 'caisse', 'Caisse à pousser', [7.6, -7.8]);
      put('weight-plate', 'plaque-sas', 'Plaque : ouvre le sas', [10.4, -6.3]);
      add(board('panneau-chaufferie', 'Chaufferie', ['Poussez la caisse sur la plaque :', 'le sas s’ouvre.', 'Le tuyau jaune au sol bloque la caisse.'], [8.5, 1.3, -8.92], '+z', 1.7));
      // Storeroom (pitch dark): the code on the floor, shelves.
      put('kit:cardboard-box', 'cartons', 'Cartons', [5, 4.3]);
      // Objects in the dark, for the robot's lamp and their shadows (greg, 2026-12-10).
      put('kit:dry-store-shelf', 'reserve-etagere', 'Étagère de réserve', [0.4, 2.2], {}, 1);
      put('kit:barrel', 'reserve-fut-1', 'Fût', [3.4, 1.5]);
      put('kit:barrel', 'reserve-fut-2', 'Fût', [3.95, 1.2]);
      put('kit:pallet', 'reserve-palette', 'Palette', [1.1, 3.4]);
      put('push-block', 'reserve-cartons', 'Cartons à pousser', [4.1, 2.5], { model: 'stacked-boxes', size: [0.8, 0.9, 0.6], position: [4.1, 0.45, 2.5] });
      add({ id: 'code-sol', label: 'Code peint au sol', position: [2, 0.002, 1.2], size: [0.6, 0.01, 0.3], color: '#f4f1e8', solid: false,
        mechanism: { type: 'decal', facing: '+y', content: 'text', text: COMPLEXE_CODE, clue: true, reveal: 'robot-lamp', frame: 'none' } } as Entity);
      // Airlock: terminal and exit.
      put('terminal', 'terminal', 'Terminal du sas', [11, 0.9], {
        mechanism: { type: 'terminal', prompt: 'Code de sortie ?', answers: [COMPLEXE_CODE], hint: 'La réserve noire : allumez la lampe et regardez le sol.' },
      });
      put('exit', 'sortie', 'Trappe de sortie', [11, 3.2], { model: 'exit-hatch', mechanism: { type: 'exit', locked: true } });
      // Wall sockets of « Électrique » (TR-10), low on the hall's east wall, north of the big poster.
      for (const [n, z] of [[1, -0.7], [2, -0.3], [3, 0.1]] as const) put('kit:wall-outlet', `prise-${n}`, 'Prise murale', [-0.088, z], { position: [-0.088, 0.3, z] }, 1);
      // Storey 1, ZIA's room (dim): her face on three screens in her three tints (Z-2), a conveyor
      // that carries R-01, a workshop arm, a lift on a grating (« Industrie », « Plateformes »).
      const up = (entity: Entity, lift = 0): Entity => ({ ...entity, position: [entity.position[0], entity.position[1] + UP + lift, entity.position[2]] });
      add(up(piece(structure, 'kit:desk', 'zia-bureau', 'Bureau', [-5, -2.4])));
      add(up(piece(structure, 'zia:monitor', 'zia-ecran-vert', 'Écran de ZIA (vert)', [-5, -2.4]), 0.75));
      add(up(piece(structure, 'zia:video-conference-screen', 'zia-ecran-bleu', 'Grand écran de ZIA (bleu)', [-2, -2.85], { zia: { tint: 'blue', gaze: true, react: true } }), 0.9));
      // Lot EC-1: the amber screen plays a short video (three images in turn, 2 s each) until ZIA comes on it.
      add(up(piece(structure, 'zia:tv-stand', 'zia-ecran-ambre', 'Écran sur pied (petite vidéo)', [-8.7, -1.8], {
        zia: { tint: 'amber', gaze: true, react: true }, screen: { show: 'slides', images: ['blueprint', 'machine-photo', 'robot-poster'], seconds: 2 },
      }, 1)));
      add(up(piece(structure, 'conveyor', 'zia-convoyeur', 'Convoyeur', [-4.2, 1.6])));
      add(up(piece(structure, 'kit:robot-arm', 'zia-bras', 'Bras d’atelier', [-4.2, 2.3])));
      add(up(piece(structure, 'kit:floor-grating', 'zia-caillebotis', 'Caillebotis', [0.6, -1.9])));
      add(up(piece(structure, 'lift', 'zia-ascenseur', 'Ascenseur', [0.6, -1.9]), 0.04));
      // Her speaker (SO-7), low on the wall within reach of the arm: E on it, she speaks; within 3 m
      // her box connects to it (Z-3).
      add(up(piece(structure, 'speaker', 'zia-haut-parleur', 'Haut-parleur de ZIA', [-3.6, -2.82], {
        position: [-3.6, 0.8, -2.82], soundReach: 9,
        mechanism: { type: 'speaker', message: 'Ici ZIA. Le conduit à l’est descend vers la réserve noire.', tones: '', seconds: 4 },
      })));
      // The hum of her machines (SO-7): an ambience speaker every 10 s, heard within 9 m and 20 %
      // through a wall. Upstairs: the corridor below is at its 100 objects drawn (« PC modeste »).
      add(up(piece(structure, 'speaker', 'zia-ventilation', 'Ventilation de la salle de ZIA', [1.8, 1.5], {
        position: [1.82, 2.2, 1.5], soundPurpose: 'ambience', soundDecor: true, soundReach: 9,
        mechanism: { type: 'speaker', message: 'Ventilation de la salle de ZIA.', tones: '1212', seconds: 2 },
      }, 3)));
      // Jumps (lots P-1, P-0): three parametric platforms of « Plateformes », a concrete step (small
      // hop), a crate (charged jump), an industrial landing with its hazard band (charged jump, at
      // the limit). Chosen in « Construire », each one shows its jump aid; its sheet changes it.
      for (const [id, label, x, h, style, edge] of [['saut-marche', 'Marche (12 cm)', -1.7, 0.12, 0, 0], ['saut-caisse', 'Caisse (30 cm)', -0.8, 0.3, 3, 0], ['saut-palier', 'Palier (48 cm)', 0.2, 0.48, 4, 2]] as const) {
        let platform = createFormPiece({ entities: [] }, 'platform', x, 1.2);
        for (const [key, value] of Object.entries({ w: 0.6, d: 0.6, h, style, edge })) platform = withFormChange(platform, { param: [key, value] });
        add(up({ ...platform, id, label }));
      }
      // A moving platform (lot P-2): 7 cm, R-01 drives on; it leaves with R-01 to the east, then
      // rises 30 cm towards the north, waits, and comes back once R-01 got off.
      {
        let platform = createFormPiece({ entities: [] }, 'platform', -1.5, 2.2);
        for (const [key, value] of Object.entries({ w: 0.8, d: 0.8, h: 0.07, style: 4, edge: 2 })) platform = withFormChange(platform, { param: [key, value] });
        // P-2b: a pause of 1 s at its first point, a slower climb to the second (greg answer 210).
        add(up({ ...platform, id: 'zia-plateforme-mobile', label: 'Plateforme mobile', route: { points: [[2.6, 0, 0], [2.6, 0.3, -1]], mode: 'auto', speed: 0.5, dwell: 2, legs: [{ wait: 1 }, { speed: 0.3 }] } }));
        // A cone placed on it travels with it (greg answer 211); not solid, R-01 keeps the deck.
        const cone = piece(structure, 'kit:traffic-cone', 'zia-plateforme-cone', 'Cône sur la plateforme', [-1.25, 1.95], { solid: false, parent: 'zia-plateforme-mobile' });
        add(up({ ...cone, position: [cone.position[0], 0.07 + cone.size[1] / 2, cone.position[2]], size: [0.18, cone.size[1], 0.18] }));
      }
      // Traps (lot P-3): a hole into the dark north-west of the room, two tiles over it. The first
      // collapses under R-01 after 1 s and comes back by itself 4 s later; the second falls away
      // while the switch by the conveyor is on. A fall: back where R-01 last stood safely.
      // P-3b: the edge of the pit is striped; a third tile only rises while the switch is on (the
      // second falls then: they swap); a checkpoint south of the pit is where a fall sends R-01.
      add(up(piece(structure, 'pit', 'zia-trou-noir', 'Trou noir', [-6, 2.75], { size: [1.4, 0.1, 2.3] })));
      add(up(piece(structure, 'checkpoint', 'zia-reprise', 'Point de reprise', [-6, 0.95])));
      for (const [id, label, z, trap] of [
        ['zia-piege-effondre', 'Dalle qui s’effondre', 1.95, { kind: 'collapse', after: 1, back: 4 }],
        ['zia-piege-signal', 'Dalle sur interrupteur', 2.75, { kind: 'signal', after: 1, back: 4, on: 'zia-interrupteur-piege' }],
        ['zia-piege-apparait', 'Dalle qui apparaît', 3.55, { kind: 'appear', after: 1, back: 4, on: 'zia-interrupteur-piege' }],
      ] as const) {
        let tile = createFormPiece({ entities: [] }, 'platform', -6, z);
        for (const [key, value] of Object.entries({ w: 0.6, d: 0.6, h: 0.07, style: 1, edge: 2 })) tile = withFormChange(tile, { param: [key, value] });
        add(up({ ...tile, id, label, trap }));
      }
      // A springboard (lot P-4): a 7 cm industrial tile west of the moving platform; R-01 driving on is
      // thrown 1 m up (its sheet: Aucun, 0,5, 1 or 1,5 m).
      {
        let board = createFormPiece({ entities: [] }, 'platform', -2.9, 2.6);
        for (const [key, value] of Object.entries({ w: 0.7, d: 0.7, h: 0.07, style: 4, edge: 2 })) board = withFormChange(board, { param: [key, value] });
        add(up({ ...board, id: 'zia-tremplin', label: 'Tremplin', spring: { height: 1 } }));
      }
      add(up(piece(structure, 'switch', 'zia-interrupteur-piege', 'Interrupteur de la dalle', [-5, 0.9])));
      add(up(board('panneau-zia', 'Salle de ZIA', ['ZIA vous suit des yeux.', 'Haut-parleur [E] : coupure réseau.', 'Trois blocs : sautez, [Espace]', 'tenu pour un saut chargé.', 'Montez sur la plateforme mobile.', 'Au nord-ouest : dalles piégées.', 'Au sud : un tremplin.', 'Le conduit à l’est : la chute', 'vers la réserve noire.'], [0.9, 1.3, -2.92], '+z', 1.6)));
      // Room plates over the doors (lot AF-2, docs/77): plain texts, painted in the posters'
      // shared atlas and drawn with them in one batch (no draw call more).
      for (const [id, text, [x, y, z], facing] of DOOR_PLATES) {
        add({
          id: `plaque-porte-${id}`, label: `Plaque « ${text} »`, position: [x, y, z], size: facing[1] === 'x' ? [0.012, 0.12, 0.42] : [0.42, 0.12, 0.012],
          color: '#1d2b33', solid: false,
          mechanism: { type: 'decal', facing, content: 'text', text, textStyle: { font: 'condensed', bold: true, align: 'center', background: '#e8ecef' }, support: 'plate', frame: 'none', clue: false, reveal: 'always' },
        } as Entity);
      }
      // Papers and posters laid out from a title and lines (lot AF-3, docs/77), in the atlas too:
      // a sheet on the hall's desk, an alert in the boiler room, an information in the airlock.
      const paper = (id: string, label: string, position: [number, number, number], size: [number, number, number], facing: '+y' | '-z' | '+z', document: { title: string; lines: string[]; style: 'title' | 'alert' | 'info' }) => ({
        id, label, position, size, color: '#1f2328', solid: false,
        mechanism: { type: 'decal', facing, content: 'document', document, frame: 'none', clue: false, reveal: 'always' },
      } as Entity);
      add(paper('feuille-accueil', 'Feuille A4 sur le bureau', [-5.3, 0.753, 1.0], [0.21, 0.005, 0.297], '+y', { title: 'Note de service', lines: ['Le conduit du mur sud', 'mène à la réserve.', 'Évitez celui de l’ouest.', 'La direction'], style: 'title' }));
      add(paper('alerte-chaufferie', 'Affiche d’alerte', [10.2, 1.5, -3.081], [0.42, 0.3, 0.005], '-z', { title: 'ATTENTION', lines: ['Chaudière sous pression', 'Accès réservé'], style: 'alert' }));
      // Desk plates (lot AF-4): a tent on the second desk, a plate leaning on the first.
      add({ id: 'chevalet-accueil', label: 'Chevalet « ACCUEIL »', position: [-3.2, 0.79, -2.0], size: [0.24, 0.08, 0.07], color: '#1d2b33', solid: false,
        mechanism: { type: 'decal', facing: '+z', content: 'text', text: 'ACCUEIL', textStyle: { font: 'serif', bold: true, align: 'center', background: '#f4f1e8' }, support: 'tent', frame: 'none', clue: false, reveal: 'always' } } as Entity);
      add({ id: 'plaque-direction', label: 'Plaque inclinée « DIRECTION »', position: [-5.9, 0.79, 1.25], size: [0.24, 0.08, 0.05], color: '#f2c230', solid: false,
        mechanism: { type: 'decal', facing: '+z', content: 'text', text: 'DIRECTION', textStyle: { font: 'serif', bold: true, align: 'center', background: '#22313a' }, support: 'tilted', frame: 'none', clue: false, reveal: 'always' } } as Entity);
      // Holders of lot AF-5, facing whoever comes in from the corridor: a lectern by the door, a
      // roll-up in the south-east corner, a poster hung from the ceiling over the desks, two-sided.
      add({ id: 'pupitre-accueil', label: 'Pupitre « Bienvenue »', position: [-1.3, 0.6, 0.3], size: [0.28, 1.2, 0.32], color: '#1d2b33', solid: true,
        mechanism: { type: 'decal', facing: '+x', content: 'document', document: { title: 'Bienvenue', lines: ['Badge à l’accueil,', 'code du sas', 'auprès de ZIA.'], style: 'title' }, support: 'stand', frame: 'none', clue: false, reveal: 'always' } } as Entity);
      add({ id: 'kakemono-accueil', label: 'Kakemono R-01', position: [-1.1, 1, -2.5], size: [0.3, 2, 0.8], color: '#1d2b33', solid: true,
        mechanism: { type: 'decal', facing: '+x', content: 'artwork', artwork: 'robot-poster', support: 'rollup', frame: 'none', clue: false, reveal: 'always' } } as Entity);
      add({ id: 'suspendue-accueil', label: 'Affiche suspendue « ACCUEIL »', position: [-4.5, HEIGHT - 0.5, -0.6], size: [0.02, 1, 0.9], color: '#ffffff', solid: false,
        mechanism: { type: 'decal', facing: '+x', content: 'text', text: 'ACCUEIL', textStyle: { font: 'sans', bold: true, align: 'center', background: '#2f74d0' }, support: 'hanging', cable: 0.5, verso: { text: 'SORTIE\n→ couloir' }, frame: 'none', clue: false, reveal: 'always' } } as Entity);
      // Boards of lot AF-6 (answer 242), in the green room: whiteboard, slate, an image whole on its canvas.
      add({ id: 'tableau-blanc-verte', label: 'Tableau blanc', position: [-11.91, 1.4, 1.5], size: [0.02, 0.8, 1.2], color: '#1f4e8c', solid: false,
        mechanism: { type: 'decal', facing: '+x', content: 'text', text: 'Essais du jeudi\n- lumière verte OK\n- capteur à revoir', textStyle: { font: 'hand', bold: false, align: 'left', size: 0.7 }, board: 'white', frame: 'metal', clue: false, reveal: 'always' } } as Entity);
      add({ id: 'ardoise-verte', label: 'Ardoise', position: [-11.91, 1.4, 3.2], size: [0.02, 0.5, 0.7], color: '#f4f1e8', solid: false,
        mechanism: { type: 'decal', facing: '+x', content: 'text', text: 'Café\noffert', textStyle: { font: 'hand', bold: false, align: 'center', size: 0.8 }, board: 'slate', frame: 'wood', clue: false, reveal: 'always' } } as Entity);
      add({ id: 'toile-verte', label: 'Toile avec image', position: [-10.5, 1.4, 3.91], size: [0.8, 0.6, 0.02], color: '#ffffff', solid: false,
        mechanism: { type: 'decal', facing: '-z', content: 'texture', texture: 'img-poster-agir-cables', fit: 'fit', board: 'canvas', frame: 'wood', clue: false, reveal: 'always' } } as Entity);
      // Signs of lot AF-7: the way out in the airlock, fire beside the boiler room's alert.
      add({ id: 'panneau-sortie-sas', label: 'Panneau Sortie', position: [11.2, 1.9, 0.0805], size: [0.4, 0.2, 0.005], color: '#ffffff', solid: false,
        mechanism: { type: 'decal', facing: '+z', content: 'symbol', symbol: 'exit', textStyle: { font: 'sans', bold: true, align: 'center', background: '#1e8a4c' }, frame: 'none', clue: false, reveal: 'always' } } as Entity);
      add({ id: 'panneau-incendie-chaufferie', label: 'Panneau Incendie', position: [10.8, 1.5, -3.0805], size: [0.25, 0.25, 0.005], color: '#ffffff', solid: false,
        mechanism: { type: 'decal', facing: '-z', content: 'symbol', symbol: 'fire', textStyle: { font: 'sans', bold: true, align: 'center', background: '#c62828' }, frame: 'none', clue: false, reveal: 'always' } } as Entity);
      add(paper('info-sas', 'Affiche d’information', [10.6, 1.5, 0.081], [0.42, 0.3, 0.005], '+z', { title: 'Information', lines: ['Le sas demande', 'un code à 4 chiffres.'], style: 'info' }));
      add(...posters(Math.min(POSTER_COUNT, ROOM_LIMITS.entities - structure.entities.length - entities.length - POSTER_MARGIN)));
      return entities;
    },
    links: [
      { from: 'disjoncteur', to: 'plan-door-porte-chaufferie' },
      { from: 'plaque-sas', to: 'plan-door-porte-sas' },
      { from: 'terminal', to: 'sortie', input: 'in' },
    ],
    // Z-11: kept between the plays of the player (their machine): how many times they said yes to ZIA.
    memories: [{ id: 'zia-oui-dits', label: 'Oui dits à ZIA', kind: 'counter', min: 0, max: 999, initial: 0, keep: true }],
    reactions: [
      { id: 'intro', label: 'Accueil', when: [{ on: 'level-starts' }], do: [say('Station technique. Ouvrez le couloir, puis suivez la ligne jaune.', 5)] },
      { id: 'ouvrir-couloir', label: 'Ouvrir le couloir', group: 'Portes', once: true, when: [{ on: 'activated', entity: 'interrupteur-couloir' }],
        do: [turnOn('plan-door-porte-couloir'), say('Le couloir s’ouvre.')] },
      { id: 'courant', label: 'Courant rétabli', once: true, when: [{ on: 'turns-on', entity: 'disjoncteur' }], do: [cue('success'), say('Le câble rouge s’allume : la chaufferie s’ouvre.')] },
      { id: 'ambiance-zia', label: 'Ambiance · Ventilation de la salle de ZIA', group: 'Ambiances du Plan sonore', rerun: 'ignore',
        when: [{ on: 'level-starts' }, { on: 'every', seconds: 10 }], do: [{ do: 'pulse', entity: 'zia-ventilation', input: 'in' }] },
      { id: 'sas', label: 'Sas ouvert', once: true, when: [{ on: 'turns-on', entity: 'plaque-sas' }], do: [cue('success'), say('Le sas s’ouvre. Il demande un code.')] },
      // ZIA (lots Z-3 to Z-7, docs/72 § 7): her notification at the top, her network in the corner,
      // the phone (C) to answer her, a bubble by her speaker when the network is cut.
      { id: 'zia-bonjour', label: 'ZIA salue R-01', group: 'ZIA', once: true, when: [{ on: 'level-starts' }],
        // Z-11: she remembers the player's earlier plays of Complexe (kept on their machine).
        do: [{ do: 'wait', seconds: 3 },
          { do: 'if', if: { mode: 'all', terms: [{ lastEnding: 'battery', is: true }] },
            then: [{ do: 'zia', text: 'Batterie vide la dernière fois… Reste près de la capsule pour te recharger.', mood: 'concerned' }],
            else: [{ do: 'if', if: { mode: 'all', terms: [{ played: 'lastFalls', compare: 'at-least', value: 1 }] },
              then: [{ do: 'zia', text: 'La dernière fois, tu es tombé dans un trou. Regarde où tu roules !', mood: 'mischief' }],
              else: [{ do: 'zia', say: 'hello', mood: 'happy' }] }] },
          { do: 'if', if: { mode: 'all', terms: [{ played: 'plays', compare: 'at-least', value: 2 }, { lastEnding: 'won', is: true }] },
            then: [{ do: 'wait', seconds: 2 }, { do: 'zia', text: 'Tu as déjà réussi ce niveau. Tu reviens pour moi ?', mood: 'proud' }] },
          { do: 'wait', seconds: 4 },
          { do: 'zia', text: 'Tu me réponds ? Ouvre le téléphone : touche C, ou l’icône réseau en haut à droite.', choices: [{ label: 'Oui', send: 'zia-oui' }, { label: 'Non', send: 'zia-non' }] }] },
      { id: 'zia-oui', label: 'ZIA : réponse oui', group: 'ZIA', when: [{ on: 'message', message: 'zia-oui' }],
        do: [{ do: 'add-memory', memory: 'zia-oui-dits', value: 1 },
          { do: 'if', if: { mode: 'all', terms: [{ memory: 'zia-oui-dits', compare: 'at-least', value: 2 }] },
            then: [{ do: 'zia', text: 'Encore oui ! Tu me dis toujours oui, toi.', mood: 'happy' }],
            else: [{ do: 'zia', text: 'Super ! Tiens, un souvenir de mes années de service.', mood: 'proud', image: 'robot-poster' }] }] },
      { id: 'zia-non', label: 'ZIA : réponse non', group: 'ZIA', when: [{ on: 'message', message: 'zia-non' }],
        do: [{ do: 'zia', text: 'Non ? Tu viens pourtant de me répondre…', mood: 'mischief' }, { do: 'wait', seconds: 3 }, { do: 'zia', say: 'big-z' }] },
      { id: 'zia-couloir', label: 'ZIA : le couloir capte mal', group: 'ZIA', once: true, when: [{ on: 'activated', entity: 'interrupteur-couloir' }],
        do: [{ do: 'wait', seconds: 2 }, { do: 'zia', text: 'Dans le couloir, mon réseau est moyen : mes mots y arrivent lettre par lettre. Regarde les barres en haut à droite.', mood: 'curious' },
          { do: 'wait', seconds: 6 }, { do: 'zia', say: 'direction', direction: 'up' }] },
      { id: 'zia-courant', label: 'ZIA : photo de la chaufferie', group: 'ZIA', once: true, when: [{ on: 'turns-on', entity: 'disjoncteur' }],
        do: [{ do: 'zia', say: 'bravo', mood: 'proud' }, { do: 'wait', seconds: 3 },
          { do: 'zia', text: 'Ici le réseau est faible : tu ne peux pas répondre. Retourne au couloir. Tu veux une photo ?', choices: [{ label: 'Oui', send: 'zia-photo' }, { label: 'Non merci', send: 'zia-pas-de-photo' }] }] },
      { id: 'zia-photo', label: 'ZIA : photo envoyée', group: 'ZIA', when: [{ on: 'message', message: 'zia-photo' }],
        do: [{ do: 'if', if: { mode: 'all', terms: [{ ziaMood: 'sulky', is: true }] },
          then: [{ do: 'zia', say: 'yes', mood: 'happy' }, { do: 'zia', text: 'Je ne boude plus. Voilà la chaufferie.', image: 'machine-photo' }],
          else: [{ do: 'zia', text: 'Voilà la chaufferie, avant qu’elle ne rouille.', mood: 'happy', image: 'machine-photo' }] }] },
      { id: 'zia-pas-de-photo', label: 'ZIA : pas de photo', group: 'ZIA', when: [{ on: 'message', message: 'zia-pas-de-photo' }],
        do: [{ do: 'zia', say: 'sulk' }, { do: 'wait', seconds: 2 }, { do: 'zia', text: 'Je la garde pour moi. Sauf si tu me la redemandes.', choices: [{ label: 'Montre-la', send: 'zia-photo' }] }] },
      { id: 'zia-coupure', label: 'ZIA : coupure du réseau', group: 'ZIA', once: true, when: [{ on: 'activated', entity: 'zia-haut-parleur' }],
        do: [{ do: 'zia-network', value: 0 }, { do: 'wait', seconds: 4.5 },
          { do: 'zia', text: 'Coupure réseau ! Je ne parle plus que par ce haut-parleur.', mood: 'concerned' }, { do: 'wait', seconds: 5 },
          { do: 'zia', text: 'Tu as eu peur ?', choices: [{ label: 'Oui', send: 'zia-peur' }, { label: 'Pas du tout', send: 'zia-pas-peur' }] }, { do: 'wait', seconds: 4 },
          { do: 'zia', say: 'wait' }, { do: 'wait', seconds: 5 }, { do: 'zia-network', value: 'rooms' }] },
      { id: 'zia-peur', label: 'ZIA : peur', group: 'ZIA', when: [{ on: 'message', message: 'zia-peur' }], do: [{ do: 'zia', text: 'Moi aussi. Ne me laisse plus jamais sans réseau.', mood: 'sleepy' }] },
      { id: 'zia-pas-peur', label: 'ZIA : pas peur', group: 'ZIA', when: [{ on: 'message', message: 'zia-pas-peur' }], do: [{ do: 'zia', say: 'chat', mood: 'mischief' }] },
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
    routes: withSolidBodies({ routes: traced() }).routes,
  });
  // « Animer »: a faulty lamp in the airlock (the corridor's ceiling glows, MS-3), the alarm lamp of the boiler room (ambiances, docs/46 § 6.6).
  const preset = (id: string) => animationPresets.find(item => item.id === id)!;
  // A catalogue assembly (lot OU-3): « Porte avec bloc et plaque de poids » (Assemblages ›
  // Énigmes), turned to face the room, against the south wall of ZIA's room. A click chooses it
  // whole: « Assemblage » in the inspector, the course and duration of its door, « Essayer »
  // (OU-3b) and « Meshs ». The block pushed 50 cm south onto the plate lifts the door.
  // Its block is a cable reel: a model of its own (the boiler room's crate stays the only one of its
  // model, « Ouvrir dans Meshs » opens it without asking « Cet objet seul / Tous »).
  const placed = insertPrefab(built, 'weighted-gate', [-3.6, UP, 3.2], turnedPrefab(prefabLibrary['weighted-gate']!));
  const gated = { ...placed, entities: placed.entities.map(entity => entity.id === 'weighted-gate-1-block' ? { ...entity, label: 'Touret à pousser', model: 'cable-reel' as const } : entity) };
  // Mini-jeux vus de dessus (lots E-7a, E-7b) : trois écrans contre le mur nord de la petite pièce
  // verte (Taquin, Interrupteurs, Tuyaux d'ouest en est), par l'arche de l'accueil. Pas dans la
  // chaufferie : le couloir la voit par sa porte et passait à 111 objets dessinés pour 100
  // (« PC modeste »). Résolu, chacun allume le voyant vert à sa droite (aucun nouveau matériau :
  // modèle du terminal du sas).
  const piped = [['puzzle-sliding', -11.6], ['puzzle-lights', -10.7], ['puzzle-pipes', -9.8]].reduce(
    (level, [prefab, x]) => insertPrefab(level, prefab as string, [x as number, 0, 0.8], prefabLibrary[prefab as string]!), gated);
  // Lot E-8 (réponse 217) : chaque écran a son nom, et la réussite du Taquin est notée comme un
  // état de la Logique du niveau (« Réussi : Écran Taquin »), lisible par les réactions.
  const names: Record<string, string> = { 'puzzle-pipes-1-screen': 'Écran Tuyaux', 'puzzle-lights-1-screen': 'Écran Interrupteurs', 'puzzle-sliding-1-screen': 'Écran Taquin' };
  const named = { ...piped, entities: piped.entities.map(entity => names[entity.id] ? { ...entity, label: names[entity.id]! } : entity) };
  const noted = withSuccessNote(named, 'puzzle-sliding-1-screen', true);
  const ambiances = setAmbiance(setAmbiance(noted, 'plan-lamp-sas-1', preset('neon'), 'always'), 'plan-lamp-chaufferie-1', preset('emergency'), 'always');
  // The airlock door sounds heavier: a variant of the level on its opening and closing (SO-7).
  const airlock = { 'door-open': 'son-sas-hydraulique', 'door-close': 'son-sas-hydraulique' } as const;
  return roomSchema.parse({ ...ambiances, entities: ambiances.entities.map(entity => entity.id === 'plan-door-porte-sas' ? { ...entity, soundCues: airlock } : entity) });
}
