// Level 2, « Qualification sensorielle et sportive » (docs/198, ADR 0270): its plan and what its
// rooms share. The helpers of level 1 (signs, boxes, reactions) are used as they are.
import type { FloorPlanInput } from '../../room';
import { floorZone, room, shutDoors, WALL, zone, type Rect, type ShutDoor } from '../niveau-1/commun';

export { box } from '../niveau-1/commun';

/** Each room as a box [x, z, width, depth], for its decor, its zone and the tests (greg's document, § 6). */
export const ROOMS = {
  sas: [0, 0, 4, 4], optique: [4, 0, 12, 7], memoire: [7, 7, 9, 7], reserve: [3, 8.5, 4, 5.5], sport: [0, 14, 24, 10], bilan: [0, 24, 5, 6],
} as const satisfies Record<string, Rect>;
export type Room2 = keyof typeof ROOMS;

/** The three words of test 04, one a chart: far, high, low. */
export const WORDS = { far: 'OBÉIR', high: 'PRODUIRE', low: 'SOURIRE' } as const;
/** Exercise 05 B (« variante à valider » in greg's document): `false` takes it out of the test. */
export const INSPECTION = true;
/** The word of level 03 (greg, 2026-12-28), shown at the very end. */
export const LEVEL_3_CODE = 'DÉPANNER';
/** The duct CLERK opens, out through the south wall. */
export const WAY_OUT_DUCT = 'sortie';
/**
 * Test 06, tenths of a second allowed [from the green light to the stop, from the stop to the timed
 * door]: at first, after 3 failures, after 6. Same tension as the short course greg found right
 * (2026-12-27). To the stop, R-01 takes 340 on the painted line without the boost, 230 to 250 with
 * it, corners cut a little. To the door: 135 to 142 at best once the cones are pushed away, 191 at best
 * when they are pushed on the way (four seconds less than first set, greg, 2026-12-27).
 */
export const COURSE_LIMITS = [[285, 185], [330, 190], [400, 200]] as const;

export const NAVY = '#1f3a52', PAPER = '#e6ebee', INK = '#22313c', YELLOW = '#f2b632';

/** Doors that lead nowhere, shut for good, all on outer walls (`shutDoors`, level 1). */
export const SHUT_DOORS: readonly ShutDoor[] = [
  { id: 'sas-arriere', who: 'human', text: 'RETOUR\nCONDAMNÉ', side: 'south', at: [1.9, 4] },
  { id: 'vestiaires', who: 'human', text: 'VESTIAIRES\nCONDAMNÉS', side: 'east', at: [24, 23] },
  { id: 'lunetterie', who: 'robot', text: 'LUNETTERIE\nFERMÉE', side: 'north', at: [8.6, 0] },
  { id: 'galerie-optique', who: 'human', text: 'GALERIE TECHNIQUE\nCONDAMNÉE', side: 'north', at: [7.45, 0] },
  { id: 'oublies', who: 'human', text: 'SALLE DES…\n(oublié)', side: 'east', at: [16, 8.6] },
  { id: 'infirmerie-sport', who: 'robot', text: 'KINÉ\nEN ARRÊT', side: 'south', at: [13, 24] },
  { id: 'bilan-archives', who: 'robot', text: 'ARCHIVES', side: 'east', at: [5, 25] },
];
/** What lies on the floors: the way of the reading lane, rugs, and in the hall the track, its lawns and the line of arrival (question 3193). */
const TRACK = ['resin', '#c2573f'] as const, LAWN = ['carpet', '#8fd69a'] as const, RUG = ['carpet', '#c08ad0'] as const;
const FLOOR_ZONES = {
  sas: [floorZone(ROOMS.sas, [0, 4], [2, 3.8], ['tread-plate', '#b9c6ce'])],
  optique: [floorZone(ROOMS.optique, [11.8, 15.9], [0, 2.68], ['resin', '#b5dbe8'])],
  memoire: [floorZone(ROOMS.memoire, [12.4, 15.4], [11.6, 13.2], RUG)],
  reserve: [floorZone(ROOMS.reserve, [3.9, 7], [11.9, 13.1], RUG)],
  sport: [
    floorZone(ROOMS.sport, [4, 24], [16.06, 24], TRACK), floorZone(ROOMS.sport, [12.06, 24], [14, 16.06], TRACK),
    ...([[3, 4, 2], [3, 4, 3], [6, 7, 4], [9, 10, 3]] as const).map(([from, to, row]) => floorZone(ROOMS.sport, [from * 2, to * 2 + 2], [14 + row * 2, 16 + row * 2], LAWN)),
    floorZone(ROOMS.sport, [0, 3.94], [18.06, 24], LAWN), floorZone(ROOMS.sport, [0, 3.94], [21.75, 22.1], ['checker', '#f4f6f6']),
  ],
  bilan: [floorZone(ROOMS.bilan, [1.55, 3.35], [24, 27.6], ['carpet', '#b5303a'])],
} satisfies Record<Room2, unknown>;
type WallBases = NonNullable<FloorPlanInput['rooms'][number]['wallBases']>;
const WOOD = { finish: { material: 'wood', tint: '#c08a62' }, trim: '#c9992e' } as const, READING = { height: 2.75, finish: { material: 'plaster', tint: '#25506b' } } as const;
/** What the foot of the walls wears (cut at the doors by the plan). Test 04: tiles, and a dark wall behind the far chart. */
const WALL_BASES: Partial<Record<Room2, WallBases>> = {
  sas: [{ height: 1, finish: { material: 'corrugated', tint: '#3d6480' }, sides: ['north', 'west', 'south'] }, { height: 1, finish: { material: 'corrugated', tint: '#3d6480' }, sides: ['east'], span: [0, 2] }],
  optique: [{ height: 0.9, finish: { material: 'tiles', tint: '#a4d6c8' }, trim: '#8fa6b5' }, { ...READING, sides: ['east'] }, { ...READING, sides: ['north'], span: [8.4, 12] }],
  memoire: [{ height: 0.95, finish: { material: 'wood', tint: '#dcb88f' }, trim: '#c9992e' }],
  reserve: [{ height: 2.95, finish: { material: 'corrugated', tint: '#9c86b3' }, sides: ['west'] }],
  sport: [{ height: 1.35, finish: { material: 'plaster', tint: '#2f6fae' }, trim: '#f2b632' }],
  bilan: [{ height: 1, ...WOOD, sides: ['north', 'south'] }, { height: 0.55, ...WOOD, sides: ['west'] }, { height: 0.85, ...WOOD, sides: ['east'] }],
};

/**
 * The plan, north up (x east, z south):
 *
 *     z 0  ┌──────┬──────────────────────────┐
 *          │ Sas  → 04 Acuité visuelle       │
 *     z 4  └──────┤                          │
 *     z 7         └────┬─────────↓───────────┤
 *            Réserve ← │ 05 Mémoire          │
 *     z 14 ┌───────────┴─────────↓───────────┴────────────┐
 *          │ 06 Sport : the circuit (`23-sport.ts`)       │
 *     z 24 ├──↓───┬───────────────────────────────────────┘
 *          │ Bilan│
 *     z 30 └────↓─┘  CLERK's duct
 */
export function niveau2Plan(): FloorPlanInput {
  const none = { fixtures: { kind: 'none' as const } };
  const concrete = (tint: string) => ({ material: 'concrete' as const, tint });
  const door = (id: string, x: number, z: number) => ({ id, x, z, kind: 'door' as const, width: 1.5, auto: false, look: 'industrial' as const, motion: 'slide2' as const, frame: 'metal' as const });
  return {
    version: 1, height: 3, wall: WALL,
    ambience: { level: 0.8, shadows: false },
    rooms: [
      room('sas', 'Sas de qualification', ROOMS.sas, 'corridor', { wallBases: WALL_BASES.sas!, floorZones: FLOOR_ZONES.sas, ...none, floor: concrete('#aeb3b3'), walls: { material: 'plaster', tint: '#d3d7d8' } }),
      room('optique', 'Test 04 · Acuité visuelle', ROOMS.optique, 'lab', { wallBases: WALL_BASES.optique!, floorZones: FLOOR_ZONES.optique, ...none, height: 4, floor: { material: 'resin', tint: '#dfe5e6' }, walls: { material: 'plaster', tint: '#f0ece0' }, ceiling: { material: 'panels', tint: '#f4f6f6' } }),
      room('memoire', 'Test 05 · Mémoire', ROOMS.memoire, 'office', { wallBases: WALL_BASES.memoire!, floorZones: FLOOR_ZONES.memoire, ...none, height: 3.5, floor: { material: 'carpet-tiles', tint: '#d9d0e6' }, walls: { material: 'wallpaper', tint: '#d9cfe2' } }),
      // Off the path: a small store to look at. With six rooms, the level draws only those in sight (docs/162).
      room('reserve', 'Réserve des souvenirs', ROOMS.reserve, 'office', { wallBases: WALL_BASES.reserve!, floorZones: FLOOR_ZONES.reserve, ...none, floor: concrete('#8b8494'), walls: { material: 'plaster', tint: '#a698b3' } }),
      room('sport', 'Test 06 · Sport', ROOMS.sport, 'technical', { wallBases: WALL_BASES.sport!, floorZones: FLOOR_ZONES.sport, ...none, height: 4, floor: concrete('#a7abab'), walls: { material: 'plaster', tint: '#dfe5e8' }, ceiling: { material: 'panels', tint: '#8d979c' } }),
      room('bilan', 'Résultats', ROOMS.bilan, 'corridor', { wallBases: WALL_BASES.bilan!, floorZones: FLOOR_ZONES.bilan, ...none, floor: { material: 'marble', tint: '#ddd5c4' }, walls: { material: 'wallpaper', tint: '#e2d3ab' } }),
    ],
    // The way out: CLERK holds its hatch, the level ends inside (`clerk-way-out.ts`), and the duct seems to go on.
    ducts: [{ id: WAY_OUT_DUCT, points: [[4.1, 29.6], [4.1, 42]], hatch: [true, false], capped: [false, true], leds: true }],
    doors: [door('test-04', 4, 2.9), door('test-05', 11.15, 7), door('test-06', 11, 14), door('resultats', 2.5, 24), { ...door('reserve', 7, 12.5), width: 1.1, auto: true, look: 'office' as const, motion: 'slide' as const }, ...shutDoors(SHUT_DOORS)],
    lamps: ([
      ['sas-1', 1.3, 1.6], ['sas-2', 2.9, 1.6],
      ['optique-1', 6, 3.8], ['optique-2', 10, 3.8], ['optique-3', 14, 3.8],
      ['memoire-1', 8.6, 10], ['memoire-2', 12.4, 9.6], ['memoire-3', 13.4, 12.4],
      ['reserve-1', 5.2, 11.4],
      ['sport-1', 5, 16.5], ['sport-2', 17.5, 16.5], ['sport-3', 5, 21.5], ['sport-4', 17.5, 21.5],
      ['bilan-1', 1.6, 26.5], ['bilan-2', 3.4, 26.5],
    ] as const).map(([id, x, z]) => ({ id, x, z, look: id.startsWith('sport') ? 'tubes' as const : 'panel' as const, color: id.startsWith('memoire') ? '#fff1dc' : '#eef6ff', intensity: id.startsWith('sas') || id.startsWith('bilan') ? 3 : id.startsWith('sport') ? 6 : 5 })),
  };
}

/** The zone of a whole room. */
export const room2Zone = (place: Room2) => {
  const [x, z, width, depth] = ROOMS[place];
  return zone(`zone-${place}`, `Zone · ${place}`, [x + width / 2, 0.5, z + depth / 2], [width - 0.2, 1, depth - 0.2]);
};

/** A low wall of the tool « Murets », in plaster: its points [x, z], its height and its openings (question 3192). */
export const lowWall = (id: string, points: readonly (readonly [number, number])[], { height, thick, tint, openings }: { height: number; thick: number; tint: string; openings?: readonly { at: number; width: number; from: number; to: number; gate?: string }[] }) =>
  ({ id, profile: 'barrier', kind: 'low-wall', color: 'white', finish: { material: 'plaster', tint }, radius: thick / 2, height, solid: true, points: points.map(([x, z]) => [x, 0, z, 3]), ...(openings ? { openings } : {}) });
