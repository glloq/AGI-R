import { content } from '../../demos/demo-kit';
import { ROOM_THEMES, type RoomTheme } from '../../floor-plan-data';
import { turnedPrefab } from '../../door-prefabs';
import { insertPrefab, prefabLibrary } from '../../prefabs';
import type { Entity, FloorPlanInput, Room as Level } from '../../room';

/*
 * The rest of the base of Zindustriel (lot BASE-1, greg 2026-12-22, docs/162), south of the hall, on
 * the plan he approved: against the hall the toilets, the open space, HR and the direction; behind
 * them a corridor; south of it the changing rooms, the break room and the meeting room; a link down
 * to a second, longer corridor, whose other rooms are shut doors for now. Metres, in the hall's axes.
 */
type Plan = Required<Pick<FloorPlanInput, 'rooms' | 'doors' | 'ducts'>>;
type Room = Plan['rooms'][number];
type Door = Plan['doors'][number];
type Duct = NonNullable<Plan['ducts']>[number];

const LOW = 2.8;
/** Few lamps: a level this big pays for each of them (the theme's own grid would lay 57). */
const LAMPS = { kind: 'ceiling', density: 20 } as const;
const room = (id: string, label: string, [x, z, width, depth]: readonly [number, number, number, number], theme: RoomTheme, extra: Partial<Room> = {}): Room => ({
  id, label, x, z, width, depth, height: LOW, theme,
  floor: ROOM_THEMES[theme].floor, ceiling: ROOM_THEMES[theme].ceiling, walls: ROOM_THEMES[theme].walls, ...extra,
});
/** Wet rooms: the tiles of the laboratory, whatever the room. */
const wet = (id: string, label: string, place: readonly [number, number, number, number]) => room(id, label, place, 'lab', { ceiling: ROOM_THEMES.office.ceiling, fixtures: LAMPS });

export const BASE_ROOMS: readonly Room[] = [
  room('serveurs', 'Local serveurs', [-17.5, 4, 5.6, 7], 'technical', { light: 'dim', fixtures: LAMPS }),
  wet('wc-f', 'WC femmes', [-9.5, 4, 3.4, 7]),
  wet('wc-h', 'WC hommes', [-6.1, 4, 2.6, 7]),
  room('open-space', 'Open space', [-3.5, 4, 4.7, 7], 'office', { fixtures: LAMPS }),
  room('rh', 'Ressources humaines', [1.2, 4, 7.2, 7], 'office', { fixtures: LAMPS }),
  room('direction', 'Direction', [8.4, 4, 6.6, 7], 'meeting', { fixtures: LAMPS }),
  room('couloir-1', 'Couloir 1', [-14, 11, 29, 2.4], 'corridor', { parts: [{ x: -11.9, z: 4, width: 2.4, depth: 7 }], fixtures: LAMPS }),
  room('vestiaire-f', 'Vestiaire femmes', [-14, 13.4, 6, 3.6], 'lab', { ceiling: ROOM_THEMES.office.ceiling, fixtures: LAMPS }),
  wet('douches-f', 'Douches femmes', [-14, 17, 6, 2.4]),
  room('vestiaire-h', 'Vestiaire hommes', [-8, 13.4, 6, 3.6], 'lab', { ceiling: ROOM_THEMES.office.ceiling, fixtures: LAMPS }),
  wet('douches-h', 'Douches hommes', [-8, 17, 6, 2.4]),
  room('pause', 'Salle de pause', [0.4, 13.4, 8, 6], 'break', { fixtures: LAMPS }),
  room('reunion', 'Salle de réunion', [8.4, 13.4, 6.6, 6], 'meeting', { fixtures: LAMPS }),
  room('couloir-2', 'Couloir 2', [-17.5, 19.4, 43.5, 2.4], 'corridor', { parts: [{ x: -2, z: 13.4, width: 2.4, depth: 6 }], fixtures: LAMPS }),
];

const door = (id: string, x: number, z: number, width = 0.9): Door => ({ id: `porte-${id}`, x, z, kind: 'door', width, look: 'office', frame: 'metal' });
const shut = (id: string, x: number, z: number, width = 1): Door => ({ ...door(id, x, z, width), auto: false, look: 'fire' });
/** Rooms still to come, along the second corridor: a shut door each (greg: « le reste sera des portes fermées »). */
const LATER = [0, 1, 2, 3, 4].map(k => Number((-13.15 + k * 8.7).toFixed(2)));

export const BASE_DOORS: readonly Door[] = [
  door('serveurs', -11.9, 8.6, 1),
  door('open-space-couloir', -2.2, 11), door('rh-couloir', 4.2, 11), door('direction-couloir', 11.2, 11), door('rh-direction', 8.4, 9.6),
  door('vestiaire-f', -11, 13.4), door('vestiaire-h', -5, 13.4), door('douches-f', -11, 17), door('douches-h', -5, 17),
  { id: 'liaison', x: -0.8, z: 13.4, kind: 'arch', width: 2, height: 2.5, frame: 'none' },
  door('pause-nord', 2.6, 13.4, 1.2), door('pause-sud', 6, 19.4, 1.2), door('reunion-nord', 11, 13.4, 1), door('reunion-sud', 13, 19.4, 1),
  shut('entree', -14, 12.2, 1.2), shut('secours-est', 15, 12.2, 1.2), shut('sortie-ouest', -17.5, 20.6, 1.2), shut('sortie-est', 26, 20.6, 1.2),
  ...LATER.map((x, k) => shut(`libre-${k + 1}`, x, 21.8)),
];

/**
 * The air ducts, two metres up: R-01 climbs in from the server room, then drives over the corridors
 * and drops into the rooms. A branch joins its main duct at the same height.
 */
const UP = 2;
const duct = (id: string, points: [number, number][], extra: Partial<Duct> = {}): Duct => ({ id, points, levels: points.map(() => UP), look: 'galva', rampless: [true, true], ...extra });
export const BASE_DUCTS: readonly Duct[] = [
  duct('air-principal', [[-16.4, 9.5], [-12, 9.5], [-10.7, 9.5], [-10.7, 12.2], [13.8, 12.2]], { levels: [0, UP, UP, UP, UP], incline: true, capped: [false, true] }),
  duct('air-halle', [[0.4, 12.2], [0.4, 3.2]]),
  duct('air-rh', [[5.2, 12.2], [5.2, 9.7]]),
  duct('air-direction', [[9.8, 12.2], [9.8, 8.6]]),
  duct('air-pause', [[6.4, 12.2], [6.4, 14.9]]),
  duct('air-vestiaire', [[-7, 12.2], [-7, 14.9]]),
  duct('air-sud', [[-0.8, 12.2], [-0.8, 20.6], [24, 20.6]], { capped: [false, true] }),
  duct('air-reunion', [[9.2, 20.6], [9.2, 17.6]]),
];

/** What stands in the rooms, as [model, label, x, z, quarter turns, height of its centre]: 0 looks south, 1 east, 2 north, 3 west. */
type Item = readonly [string, string, number, number, number?, number?];
const FURNITURE: Readonly<Record<string, readonly Item[]>> = {
  serveurs: [
    ...[-16.9, -16.25, -15.6, -14.95].flatMap((x): Item[] => [['server-rack', 'Baie serveur', x, 5.6], ['server-rack', 'Baie serveur', x, 7.8]]),
    ['robot-controller', 'Armoire électrique', -17.2, 4.6, 1], ['wall-ac', 'Climatiseur', -13.4, 4.2, 0, 2.4], ['desk', 'Bureau du terminal', -13.3, 10.5, 2],
  ],
  wcf: [['sink-counter', 'Lavabos', -9.13, 5.9, 1], ...[7.85, 8.8, 9.75].map((z): Item => ['toilet-cubicle', 'Cabine de WC', -8.65, z, 1]), ['hand-dryer', 'Sèche-mains', -9.3, 7, 1, 1.2], ['trash-bin', 'Corbeille', -6.4, 10.65]],
  wch: [['sink-counter', 'Lavabos', -3.87, 6.2, 3], ...[8.85, 9.8].map((z): Item => ['toilet-cubicle', 'Cabine de WC', -5.25, z, 1]), ...[7.6, 8.3, 9].map((z): Item => ['urinal', 'Urinoir', -3.76, z, 3, 0.75]), ['hand-dryer', 'Sèche-mains', -3.7, 5.2, 3, 1.2]],
  open: [
    ...[5.75, 6.97, 8.19, 9.41].flatMap((z): Item[] => [['desk', 'Bureau', -0.95, z, 3], ['desk', 'Bureau', -0.24, z, 1], ['monitor', 'Écran', -0.8, z, 3, 0.95], ['monitor', 'Écran', -0.39, z, 1, 0.95], ['office-chair', 'Fauteuil de bureau', -1.65, z, 1], ['office-chair', 'Fauteuil de bureau', 0.48, z, 3]]),
    ['filing-cabinet', 'Classeur', -3.1, 5.6, 1], ['filing-cabinet', 'Classeur', -3.1, 6.08, 1], ['photocopier', 'Photocopieur', -3.07, 7.1, 1], ['whiteboard', 'Tableau blanc', -3.39, 8.8, 1, 1.5], ['corkboard', 'Tableau de liège', -3.39, 10, 1, 1.5], ['plant', 'Plante', 0.9, 10.65],
  ],
  // One desk at work, two empty ones, and the paperwork of a whole factory.
  rh: [
    ['desk', 'Bureau des RH', 6.3, 8.3, 2], ['monitor', 'Écran', 6.1, 8.2, 0, 0.95], ['file-stack', 'Pile de dossiers', 6.75, 8.3, 0, 0.84], ['office-chair', 'Fauteuil de bureau', 6.3, 9.05, 2], ['meeting-chair', 'Chaise de visiteur', 6.3, 7.5],
    ['desk', 'Bureau vide', 3.4, 6.9, 2], ['desk', 'Bureau vide', 3.4, 8.9, 2],
    ...[5.4, 6.35, 7.3, 8.25, 9.2].map((z): Item => ['bookcase', 'Bibliothèque de dossiers', 1.48, z, 1]), ...[4.95, 5.9, 6.85].map((x): Item => ['binder-shelf', 'Étagère de classeurs', x, 4.3]),
    ...[5.2, 5.7, 6.2, 6.7, 7.2].map((z): Item => ['filing-cabinet', 'Classeur', 8, z, 3]), ...[6.3, 7.3].map((x): Item => ['binder-shelf', 'Étagère de classeurs', x, 10.72, 2]),
    ['archive-boxes', 'Boîtes d’archives', 2.3, 10.6], ['archive-boxes', 'Boîtes d’archives', 2.8, 10.65], ['stacked-boxes', 'Pile de cartons', 5.1, 5.9], ['archive-boxes', 'Boîtes d’archives', 7.4, 5], ['archive-boxes', 'Boîtes d’archives', 4.75, 7.3, 1], ['archive-cart', 'Chariot d’archives', 2.2, 7.9, 1],
    ['scattered-papers', 'Papiers éparpillés', 4.6, 9.7], ['scattered-papers', 'Papiers éparpillés', 7.2, 7.6, 1], ['file-stack', 'Pile de dossiers', 5, 8.4], ['file-stack', 'Pile de dossiers', 2.15, 5.4],
  ],
  direction: [
    ['desk', 'Bureau de direction', 12.6, 8.4, 2], ['monitor', 'Écran', 12.35, 8.3, 0, 0.95], ['office-chair', 'Fauteuil de direction', 12.6, 9.25, 2], ['meeting-chair', 'Chaise de visiteur', 12.1, 7.5], ['meeting-chair', 'Chaise de visiteur', 13.1, 7.5],
    ['sofa', 'Canapé', 8.95, 6.6, 1], ['coffee-table', 'Table basse', 9.8, 6.6, 1], ['bookcase', 'Bibliothèque', 14.7, 8.3, 3], ['bookcase', 'Bibliothèque', 14.7, 9.25, 3], ['office-safe', 'Coffre-fort', 14.5, 10.5, 2], ['trophy-cabinet', 'Vitrine à trophées', 14.68, 6, 3], ['plant', 'Plante', 14.6, 4.4], ['plant', 'Plante', 8.8, 4.45],
  ],
  couloirs: [
    ['waiting-bench', 'Banquette', 8, 13, 2], ['plant', 'Plante', 14.55, 13.05], ['water-cooler', 'Fontaine à eau', -9.72, 9.9, 3], ['waiting-bench', 'Banquette', -8, 19.8], ['waiting-bench', 'Banquette', 18.5, 19.8], ['plant', 'Plante', 17.2, 19.78],
    ['fire-extinguisher', 'Extincteur', -13.2, 11.17, 0, 0.75], ['fire-extinguisher', 'Extincteur', 13.6, 11.17, 0, 0.75], ['fire-extinguisher', 'Extincteur', -16.4, 21.63, 2, 0.75], ['fire-extinguisher', 'Extincteur', 24.6, 21.63, 2, 0.75],
  ],
  ...Object.fromEntries((['f', 'h'] as const).map((who, k) => {
    const x = -14 + k * 6;
    return [`vestiaire-${who}`, [
      ...[13.95, 14.57, 15.19, 15.81].flatMap((z): Item[] => [['locker', 'Casier', x + 0.33, z, 1], ['locker', 'Casier', x + 5.67, z, 3]]),
      ['changing-bench', 'Banc de vestiaire', x + 1.75, 15.2, 1], ['changing-bench', 'Banc de vestiaire', x + 4.25, 15.2, 3],
      ...[0.58, 1.52, 4.48, 5.42].map((at): Item => ['shower-stall', 'Cabine de douche', x + at, 18.82, 2]), ['sink-counter', 'Lavabos', x + 3, 19, 2],
    ]];
  })),
  pause: [
    ['kitchen-counter', 'Plan de travail avec évier', 0.8, 15.1, 1], ['kitchen-counter', 'Plan de travail', 0.8, 16.3, 1], ['coffee-machine', 'Machine à café', 0.75, 15.95, 1, 1.075], ['microwave', 'Micro-ondes', 0.75, 16.6, 1, 1.05], ['fridge', 'Réfrigérateur', 0.85, 17.3, 1],
    ['canteen-table', 'Table de cantine', 3, 17.2], ['canteen-table', 'Table de cantine', 3, 15.4],
    ['sofa', 'Canapé', 7.9, 15.3, 3], ['sofa', 'Canapé', 7.9, 17.2, 3], ['coffee-table', 'Table basse', 6.95, 16.2, 1], ['vending-machine', 'Distributeur', 7.85, 18.75, 3], ['plant', 'Plante', 8.05, 13.85],
  ],
  reunion: [
    ['conference-table', 'Table de réunion', 11.7, 16.6], ...[10.8, 11.7, 12.6].flatMap((x): Item[] => [['meeting-chair', 'Chaise de réunion', x, 15.7], ['meeting-chair', 'Chaise de réunion', x, 17.5, 2]]), ['meeting-chair', 'Chaise de réunion', 10.1, 16.6, 1], ['meeting-chair', 'Chaise de réunion', 13.3, 16.6, 3],
    ['video-conference-screen', 'Écran de réunion', 14.85, 16.6, 3, 1.5], ['whiteboard', 'Tableau blanc', 10.8, 19.29, 2, 1.5], ['plant', 'Plante', 14.6, 13.85],
  ],
};

const FACING = { south: '+z', north: '-z', east: '+x', west: '-x' } as const;
type Way = keyof typeof FACING;
/** A flat thing on a wall, that looks one way: a sign or a poster. */
const flat = (id: string, label: string, [x, y, z]: readonly [number, number, number], way: Way, [width, height]: readonly [number, number], mechanism: object): Entity => ({
  id, label, position: [x, y, z], size: way === 'east' || way === 'west' ? [0.01, height, width] : [width, height, 0.01], color: '#ffffff', solid: false,
  mechanism: { type: 'decal', facing: FACING[way], frame: 'none', clue: false, reveal: 'always', ...mechanism },
} as Entity);

/** The signs over the doors, read from the corridors. */
const SIGNS: readonly (readonly [string, string, number, number, Way])[] = [
  ['serveurs', 'SERVEURS', -11.815, 8.6, 'east'], ['open-space', 'OPEN SPACE', -2.2, 11.085, 'south'], ['rh', 'RH', 4.2, 11.085, 'south'], ['direction', 'DIRECTION', 11.2, 11.085, 'south'],
  ['vestiaire-f', 'VESTIAIRE FEMMES', -11, 13.315, 'north'], ['vestiaire-h', 'VESTIAIRE HOMMES', -5, 13.315, 'north'], ['pause', 'PAUSE', 2.6, 13.315, 'north'], ['reunion', 'RÉUNION', 11, 13.315, 'north'],
  ['pause-sud', 'PAUSE', 6, 19.485, 'south'], ['reunion-sud', 'RÉUNION', 13, 19.485, 'south'],
];
const EXITS: readonly (readonly [string, number, number, Way])[] = [['entree', -13.915, 12.2, 'east'], ['est', 14.915, 12.2, 'west'], ['sud-ouest', -17.415, 20.6, 'east'], ['sud-est', 25.915, 20.6, 'west']];
/** The walls of the open space, covered with pictures. */
const POSTERS: readonly (readonly [string, number, number, number, Way])[] = [
  ['idee', -3.41, 1.7, 4.6, 'east'], ['logique', 1.11, 1.7, 5.3, 'west'], ['cible', 1.11, 1.7, 6.4, 'west'], ['engrenages', 1.11, 1.7, 7.5, 'west'], ['equilibre', 1.11, 1.7, 8.6, 'west'], ['plan', 1.11, 1.7, 9.7, 'west'],
  ['sourir', 12.6, 1.7, 10.915, 'north'], ['pause', 4.8, 1.7, 13.485, 'south'], ['reseau', -14, 1.7, 10.915, 'north'],
];

/** Everything the rooms hold, against the structure of the plan. */
export function baseContent(structure: Parameters<typeof content>[0]): Entity[] {
  const { entities, add, put } = content(structure);
  for (const [place, items] of Object.entries(FURNITURE)) {
    items.forEach(([model, label, x, z, turns = 0, height], k) => {
      const made = put(`kit:${model}`, `${place}-${k + 1}`, label, [x, z], {}, turns);
      if (height !== undefined) made.position[1] = height;
    });
  }
  put('ai-console', 'zia', 'Terminal de ZIA', [-13.3, 10.5], {}, 2).position[1] = 1;
  // GRAPHISME-10: its air moves the poster, the plant and its own ribbons.
  put('kit:wall-ac', 'clim-pause', 'Climatiseur de la salle de pause', [5.75, 13.6], { breeze: 'ribbons' }).position[1] = 2.2;
  // GRAPHISME-11: water the air conditioner drips, oil under the kitchen side.
  put('kit:puddle', 'flaque-eau', 'Flaque d’eau', [5.9, 14.5], { size: [1.3, 0.01, 0.95] });
  put('kit:puddle', 'flaque-huile', 'Flaque d’huile', [4.6, 14.3], { size: [0.9, 0.01, 0.75], color: '#8a7a4a', liquid: 'oil' });
  const text = (value: string, background: string) => ({ content: 'text', text: value, textStyle: { font: 'condensed', bold: true, align: 'center', background } });
  for (const [id, value, x, z, way] of SIGNS) add(flat(`plaque-${id}`, `Panneau · ${value}`, [x, 2.4, z], way, [Math.max(0.6, value.length * 0.1), 0.26], text(value, '#1f6f9a')));
  for (const [id, x, z, way] of EXITS) add(flat(`secours-${id}`, 'Panneau Sortie de secours', [x, 2.45, z], way, [0.7, 0.35], { content: 'symbol', symbol: 'exit', textStyle: { font: 'sans', bold: true, align: 'center', background: '#1e8a4c' } }));
  for (const [name, x, y, z, way] of POSTERS) add(flat(`image-${name}`, `Affiche · ${name}`, [x, y, z], way, [0.7, 0.7], { content: 'texture', texture: `img-poster-agir-${name}` }));
  return entities;
}

/** The arcade corner of the break room: two cabinets of the Lab, added once the level is built. */
export const withArcade = (level: Level): Level => [2.6, 3.4].reduce((made, x) => insertPrefab(made, 'arcade-cabinet', [x, 0, 19], turnedPrefab(prefabLibrary['arcade-cabinet']!)), level);
