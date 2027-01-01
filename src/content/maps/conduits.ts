import { content, demoRoom } from '../demos/demo-kit';
import { withAccessGiver, withGateAccess } from '../duct-access';
import type { Entity, FloorPlanInput, Room } from '../room';

/*
 * « Conduits » (lot CONDUITS-24, docs/117 § 25, greg 2026-12-29 « montrer tous les types de conduits… gérer
 * tous les cas possibles ») : every way to lay, dress, join and end a duct, each named over its way in.
 * Ordinary ducts of the tool, nothing special to this map.
 *
 *        1  2  3 dead ends, outside            slide from upstairs
 *  z 0 ┌─┴──┴──┴───────────────┬──────────────────┴──┐
 *      │      hatches ═════════╪═══════════          │
 *      │      hump    ═════════╪═══════════        ║ │ holes and
 *      │ shaft  tall, S bend ══╪═══                ║ │ trap grate
 *      │ hole   belt  ═════════╪═══╗          ║    ║ │
 *      │        network ═══════╪═══╩══════════╬═   ║ │
 *      │ stairs  sloping branch│   T      bridge     │
 *  z 16└──────┬────────────────┴─────────────────────┘
 *             └─ climbs to the upper floor, by belt
 *  Workshop (upper floor over it)    Store
 */
export const WALL = 0.15;
const HEIGHT = 3;
const SPLIT = 16, WIDTH = 29, DEPTH = 16;
/** Where a mouth stands in a wall of the outside, flush with its room's face. */
const face = WALL / 2;

type Duct = NonNullable<FloorPlanInput['ducts']>[number];

/** The upper floor's height over the ground one. */
export const UPSTAIRS = 3.16;

export const DUCTS: readonly Duct[] = [
  // Hatches inside: on a signal, as R-01 comes, then by access level (one in the thickness of the wall).
  { id: 'trappes', points: [[8, 1.3], [22, 1.3]], light: true, hatches: [
    { n: 1, side: 0, at: 2, slide: 'down' }, { n: 2, side: 0, at: 4.5, opens: 'auto', slide: 'down', look: 'grate' },
    { n: 3, side: 0, at: 8, opens: 'level', slide: 'down', look: 'flap', tint: '#3f8f5a' }, { n: 4, side: 0, at: 10.5, opens: 'level', slide: 'left', look: 'flap', tint: '#c9a227' }, { n: 5, side: 0, at: 12.5, opens: 'level', look: 'flap', tint: '#b5443a' },
  ] },
  // Up, along, down: the same height inside at every angle.
  { id: 'bosse', points: [[8, 3], [12, 3], [18, 3], [22, 3]], levels: [0, 1.2, 1.2, 0], incline: true, look: 'galva', fill: 'cables', light: true, hatch: [true, true], hatchAuto: [true, true] },
  // The tall gauge, in an S, full of cables and pipes.
  { id: 'grand', points: [[10, 4.8], [13, 4.8], [13, 6.5], [20.5, 6.5]], height: 0.6, look: 'painted', fill: 'both', leds: true },
  // A belt that speeds up, its corners banked.
  { id: 'tapis', points: [[10, 8.2], [19, 8.2], [19, 9.8], [21.6, 9.8]], height: 0.6, look: 'inox', belt: 1.5, beltSides: [1.5, 2.2, 2.2], beltCurve: { bank: 18 }, light: true },
  { id: 'tapis-te', points: [[14.4, 10.5], [14.4, 8.2]], height: 0.6, look: 'inox', belt: 1.5 },
  // One duct joined by two others: square on it, and by a slope that lands flat before it.
  { id: 'reseau', points: [[8, 11.6], [25, 11.6]], look: 'rust', fill: 'both' },
  { id: 'reseau-te', points: [[18, 11.6], [18, 14]], look: 'rust', fill: 'both' },
  { id: 'reseau-pente', points: [[8, 14], [12, 14], [12, 11.6]], levels: [0.8, 0, 0], incline: true, look: 'rust', fill: 'both' },
  // Over the network, without touching it.
  { id: 'pont', points: [[23.5, 7.4], [23.5, 10.4], [23.5, 12.8], [23.5, 15.4]], levels: [0, 1, 1, 0], incline: true, look: 'galva' },
  // Dead ends, outside the building: a fan, a slope too slippery, a teleport.
  { id: 'cul-ventilateur', points: [[1.5, face], [1.5, -3.5]], capped: [false, true], fans: [0], look: 'brick' },
  { id: 'cul-glissant', points: [[3.7, face], [3.7, -4.5]], levels: [0, 1.7], incline: true, slick: [0], capped: [false, true], look: 'inox' },
  { id: 'cul-teleporteur', points: [[5.9, face], [5.9, -3.5]], capped: [false, true], look: 'rust' },
  // Holes and grates: a hole over the room, a trap one way only, a grate in the roof.
  { id: 'chutes', points: [[27.3, 1.8], [27.3, 5], [27.3, 12.6]], levels: [0, 0.9, 0.9], incline: true, look: 'stone', openings: [
    { side: 1, at: 1.6, face: 'top', grate: true }, { side: 1, at: 3.4, face: 'bottom', grate: true, length: 1, oneWay: 1 }, { side: 1, at: 5.8, face: 'bottom' },
  ] },
  // A hole over nothing: the dark, and out of another duct.
  { id: 'trou-noir', points: [[1.4, 9], [6.6, 9]], look: 'galva', openings: [{ side: 0, at: 2.6, face: 'bottom', to: 'reseau', toAt: [21, 11.6] }] },
  // A straight shaft from the upper floor down into the duct under it.
  { id: 'gaine-bas', points: [[2, 6], [8, 6]], look: 'brick' },
  { id: 'gaine-haut', storey: 1, points: [[2.4, 6], [8, 6]], capped: [false, true], look: 'brick', light: true, openings: [{ side: 0, at: 2.6, face: 'bottom', shaft: 2.8, to: 'gaine-bas' }] },
  // Up to the upper floor on a belt, outside; and down from it, too steep to come back.
  { id: 'montee', points: [[27, DEPTH - face], [27, 17.6], [15, 17.6], [15, DEPTH - face]], levels: [0, 0, UPSTAIRS, UPSTAIRS], incline: true, belt: 1.2, look: 'galva' },
  { id: 'toboggan', points: [[12, face], [12, -1.6], [16, -1.6], [20.4, -1.6], [24.6, -1.6], [24.6, face]], levels: [UPSTAIRS, UPSTAIRS, UPSTAIRS, 0, 0, 0], incline: true, look: 'stone', light: true },
  // The widest, upstairs, with a branch of its own size.
  { id: 'large', storey: 1, points: [[2.4, 10.4], [11, 10.4]], height: 0.6, width: 1, look: 'brick', fill: 'pipes', light: true },
  { id: 'large-branche', storey: 1, points: [[8, 10.4], [8, 14]], height: 0.6, width: 1, look: 'brick', fill: 'pipes', light: true },
];

/** The board over the way into each duct: its case, on two lines, where it stands, the way it faces, its storey. */
export const SIGNS: readonly (readonly [id: string, text: string, at: readonly [number, number, number], facing: '-x' | '+x' | '-z' | '+z', storey?: 1])[] = [
  ['trappes', 'Trappes : bouton, auto,\nniveaux d’accès 1 2 3', [8, 0.4, 1.3], '-x'], ['bosse', 'Monte, à plat,\ndescend', [8, 0.4, 3], '-x'],
  ['grand', 'Grand gabarit,\ncâbles et tuyaux', [10, 0.66, 4.8], '-x'], ['tapis', 'Tapis, virages\nrelevés', [10, 0.66, 8.2], '-x'], ['tapis-te', 'Branche\nà tapis', [14.4, 0.66, 10.5], '+z'],
  ['reseau', 'Réseau : deux\nbranches', [8, 0.4, 11.6], '-x'], ['reseau-te', 'Branche\nà l’équerre', [18, 0.4, 14], '+z'], ['reseau-pente', 'Branche en pente,\nentrée à 80 cm', [8, 1.2, 14], '-x'],
  ['pont', 'Passe au-dessus\ndu réseau', [23.5, 0.4, 7.4], '-z'], ['cul-ventilateur', 'Cul-de-sac :\nventilateur', [1.5, 0.45, 0.09], '+z'], ['cul-glissant', 'Cul-de-sac :\npente huilée', [3.7, 0.45, 0.09], '+z'],
  ['cul-teleporteur', 'Cul-de-sac :\ntéléporteur', [5.9, 0.45, 0.09], '+z'], ['chutes', 'Grille, piège\nà sens unique, trou', [27.3, 0.4, 1.8], '-z'], ['trou-noir', 'Trou noir : sort\ndans le réseau', [1.4, 0.4, 9], '-x'],
  ['gaine-bas', 'Sous la gaine\nde l’étage', [2, 0.4, 6], '-x'], ['montee', 'Monte à l’étage\nsur un tapis', [27, 0.45, DEPTH - 0.09], '-z'],
  ['gaine-haut', 'Chute droite jusqu’au\nconduit du dessous', [2.4, 0.4, 6], '-x', 1], ['toboggan', 'Descente\nseulement', [12, 0.45, 0.09], '+z', 1],
  ['large', 'Le plus large,\net sa branche', [2.4, 0.66, 10.4], '-x', 1],
];

function plan(): FloorPlanInput {
  const finish = { ceiling: { material: 'plaster' }, walls: { material: 'plaster' }, floor: { material: 'concrete' } } as const;
  return {
    version: 1, height: HEIGHT, wall: WALL, ambience: { level: 1, shadows: false }, storeys: [{ label: 'Rez-de-chaussée' }, { label: 'Étage' }],
    rooms: [
      { id: 'atelier', label: 'Atelier', x: 0, z: 0, width: SPLIT, depth: DEPTH, ...finish },
      { id: 'reserve', label: 'Réserve', x: SPLIT, z: 0, width: WIDTH - SPLIT, depth: DEPTH, ...finish },
      { id: 'etage', label: 'Étage', x: 0, z: 0, width: SPLIT, depth: DEPTH, storey: 1, ...finish },
    ],
    doors: [{ id: 'passage', x: SPLIT, z: 14.9, kind: 'passage', width: 1.2 }],
    stairs: [{ id: 'cage', x: 2.4, z: 13.4, direction: '+x', width: 1, steps: 'switchback', belt: true }],
    ducts: DUCTS.map(item => ({ ...item })),
    portals: [{ id: 'teleport', from: 'cul-teleporteur', to: 'reseau', fromEnd: 1, at: [15, 11.6] }],
  };
}

const BOARD = { width: 0.95, height: 0.26, thick: 0.012 };
function sign([id, text, [x, y, z], facing, storey]: (typeof SIGNS)[number]): Entity {
  const { width, height, thick } = BOARD;
  return {
    id: `nom-${id}`, label: `Nom · ${text.replace('\n', ' ')}`, position: [x, (storey ? UPSTAIRS : 0) + y + height / 2, z], size: facing.endsWith('x') ? [thick, height, width] : [width, height, thick], color: '#f4f1e8', solid: false,
    mechanism: { type: 'decal', facing, content: 'text', text, textStyle: { font: 'condensed', bold: true, align: 'center', background: '#22313a' }, frame: 'none', clue: false, reveal: 'always' },
  } as Entity;
}

export function conduitsRoom(): Room {
  const room = demoRoom(plan(), 'conduits', 'Conduits', {
    spawn: [4, 0, 3],
    spawnHeading: -90,
    settings: { capabilities: { lamp: 'start', jump: 'start', boost: 'start' }, robotModes: { allowed: ['compact', 'tall', 'humanoid'], start: 'compact' } },
    entities: structure => {
      const { entities, add, put } = content(structure);
      for (const item of SIGNS) add(sign(item));
      put('switch', 'bouton-trappe', 'Bouton de la première trappe', [7.4, 0.11]);
      put('switch', 'bouton-ventilateur', 'Arrêt du ventilateur', [2.4, 0.11]);
      ([1, 2, 3] as const).forEach(level => { put('switch', `badge-${level}`, `Borne · niveau d’accès ${level}`, [0.11, 1.6 + level * 0.8], {}, 1); });
      return entities;
    },
    links: [{ from: 'bouton-trappe', to: 'plan-duct-trappes-gate-1' }, { from: 'bouton-ventilateur', to: 'plan-duct-cul-ventilateur-fan-1' }],
  });
  const levels = [1, 2, 3] as const;
  return levels.reduce((made, level) => withAccessGiver(withGateAccess(made, 'trappes', level + 2, level), level, `badge-${level}`), room);
}
