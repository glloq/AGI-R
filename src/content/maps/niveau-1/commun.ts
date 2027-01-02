// Shared by the rooms of level 1 (docs/183, ADR 0255): its plan, its texts of the walls, the helpers
// of its parts. One file per room, in the order R-01 goes through them.
import { ROOM_THEMES, type RoomLightMode, type RoomTheme } from '../../floor-plan-data';
import type { Entity, FloorPlanInput, Room } from '../../room';
import type { AiCastId } from '../../ai-cast';
import type { Reaction, Step } from '../../reactions';
import { content, type DemoParts } from '../../demos/demo-kit';
import { createFormPiece, withFormChange } from '../../forms';

export const WALL = 0.15;
const HEIGHT = 2.8;

export type Rect = readonly [x: number, z: number, width: number, depth: number];
type PlanRoom = FloorPlanInput['rooms'][number];
type WallBases = NonNullable<PlanRoom['wallBases']>;
/** The speakers of the musics of levels 1 to 3: 40 % softer than elsewhere (greg, 2027-01-02). */
export const MUSIC_GAIN = 0.6;

/** A zone of the floor of a room (question 3193), given in the level's metres: a rug, a track, a lawn. */
export const floorZone = ([x, z]: Rect, [x0, x1]: readonly [number, number], [z0, z1]: readonly [number, number], [material, tint]: readonly [string, string]) => {
  const near = (value: number) => Math.round(value * 1e4) / 1e4;
  return { x: near(x0 - x), z: near(z0 - z), width: near(x1 - x0), depth: near(z1 - z0), finish: { material, tint } } as NonNullable<PlanRoom['floorZones']>[number];
};
export const room = (id: string, label: string, [x, z, width, depth]: Rect, theme: RoomTheme, extra: Partial<PlanRoom> & { light?: RoomLightMode } = {}): PlanRoom => ({
  id, label, x, z, width, depth, theme,
  floor: ROOM_THEMES[theme].floor, ceiling: ROOM_THEMES[theme].ceiling, walls: ROOM_THEMES[theme].walls, ...extra,
});

/** Each room as a box, for its decor, its zone and the tests. */
export const RECTS = {
  stockage: [0, 2, 6, 5], accueil: [6, 0, 14, 9], formes: [20, 2, 10, 8], mobilite: [20, 10, 18, 18],
  observation: [10, 12, 10, 6], fete: [-4, 10, 14, 10], cagibi: [0, 20, 3.4, 4],
} as const satisfies Record<string, Rect>;
type PlanDoor = NonNullable<FloorPlanInput['doors']>[number];
/** A door of the building that leads nowhere, shut for good by the plan: one for people, one the size of R-01. Its plate says why. */
export interface ShutDoor { readonly id: string; readonly who: 'human' | 'robot'; readonly text: string; readonly side: 'north' | 'south' | 'east' | 'west'; readonly at: readonly [x: number, z: number]; readonly more?: Partial<PlanDoor> }
export const shutDoors = (doors: readonly ShutDoor[]): PlanDoor[] => doors.map(({ id, who, at: [x, z], more }) => ({
  id: `decor-${id}`, x, z, kind: 'door', auto: false, frame: 'metal',
  ...(who === 'human' ? { width: 0.9, height: 2.1, look: 'office', tint: '#6f8aa3' } : { width: 0.62, height: 0.72, look: 'rollup', tint: '#d07a2c' }), ...more,
}));
/** Its plate, on the leaf. */
export const shutPlates = (doors: readonly ShutDoor[]): Entity[] => doors.map(({ id, who, text, side, at: [x, z] }) => {
  const out = side === 'west' || side === 'north' ? 0.045 : -0.045, along = side === 'north' || side === 'south';
  return sign(`decor-${id}-nom`, text, [along ? x : x + out, who === 'human' ? 1.5 : 0.45, along ? z + out : z], ({ north: 'south', south: 'north', west: 'east', east: 'west' } as const)[side],
    who === 'human' ? [0.6, 0.24] : [0.46, 0.2], { background: '#22262a', color: '#ffd84d' });
});
/** Two a room (greg, 2026-12-25), all on outer walls: a door for show never hides a real room (greg, 2026-12-27; `mock-openings.ts` checks it). */
export const SHUT_DOORS: readonly ShutDoor[] = [
  // The shutter the robots came in by: as wide as a pallet truck and its driver.
  { id: 'livraisons', who: 'human', text: 'LIVRAISONS\n(rien d’attendu)', side: 'south', at: [4.1, 7], more: { width: 1.7, height: 2.2, look: 'rollup', tint: '#8d979c' } },
  { id: 'retours', who: 'robot', text: 'RETOURS\nCOMPLET', side: 'west', at: [0, 5.95] },
  { id: 'personnel', who: 'human', text: 'PERSONNEL\n(remercié)', side: 'west', at: [6, 0.98], more: { look: 'wood', tint: '#6f4a2f' } },
  { id: 'service-robots', who: 'robot', text: 'SERVICE\nFERMÉ', side: 'west', at: [6, 8.25] },
  { id: 'adultes', who: 'human', text: 'ADULTES\nINTERDITS', side: 'north', at: [23.6, 2], more: { height: 2 } },
  { id: 'refus', who: 'robot', text: 'REFUSÉES\nPLEIN', side: 'east', at: [30, 8.45] },
  { id: 'vestiaire', who: 'human', text: 'VESTIAIRE\n(supprimé)', side: 'south', at: [29.6, 28] },
  { id: 'infirmerie', who: 'robot', text: 'ATELIER\nCOMPLET', side: 'east', at: [38, 11.5] },
  { id: 'archives', who: 'human', text: 'ARCHIVES\n(brûlées)', side: 'north', at: [11.3, 12], more: { height: 2, look: 'wood', tint: '#8a5a3a' } },
  { id: 'recales', who: 'robot', text: 'RECALÉS\nCOMPLET', side: 'south', at: [12, 18] },
  { id: 'cuisine', who: 'human', text: 'CUISINE\n(louée)', side: 'north', at: [-2.2, 10] },
  { id: 'monte-plats', who: 'robot', text: 'PLATS\nHORS SERVICE', side: 'west', at: [-4, 17.5] },
];
/** The glazed porch on the street, by which people come in: doors that slide open on the hall, and the outer ones, shut. */
export const PORCH: Rect = [10.5, -2.2, 3, 2.2];
/** What the foot of the walls wears (cut at the doors by the plan). The hall: wood from floor to ceiling behind the desk, panelling for people, new panels for robots. */
const OLD = { height: 0.92, finish: { material: 'wood', tint: '#8f6544' }, trim: '#5c3d26' } as const, NEW = { height: 1.05, finish: { material: 'panels', tint: '#dfe8ee' } } as const;
const WALL_BASES: Partial<Record<Place, WallBases>> = {
  accueil: [{ ...OLD, sides: ['north', 'east'], span: [0, 14] }, { height: 3, finish: { material: 'wood', tint: '#9a6a45' }, sides: ['west'], span: [0, 3.7] }, { ...NEW, sides: ['south'] }, { ...NEW, sides: ['west', 'east'], span: [5.4, 9] }],
  formes: [{ height: 0.8, finish: { material: 'plaster', tint: '#6fb2d8' }, trim: '#f4f2ec' }],
  mobilite: [{ height: 1.2, finish: { material: 'plaster', tint: '#2f5f9e' } }],
  observation: [{ height: 1.05, finish: { material: 'wood', tint: '#a87450' }, trim: '#c9992e' }],
};
/** The duct CLERK opens in the cupboard: out through its east wall. It seems to go on round a corner; the level ends before. */
export const WAY_OUT_DUCT = 'conduit-niveau-2';
export type Place = keyof typeof RECTS;

/**
 * The plan, a spiral of seven rooms:
 *
 *     z 0            ┌───────────────┐
 *     z 2 ┌─────────┐│    Accueil    │├──────────┐
 *         │ Stockage →               →   Formes   │
 *     z 7 └─────────┘└───────────────┘└────┬─────┘ z 10
 *     z 10 ┌──────────────┬────────────┬───┴──────┐
 *          │     Fête     ← Observation ← Mobilité │
 *     z 20 └───┬──────────┴────────────┴──────────┘ z 28
 *              Cagibi → conduit
 */
export function niveau1Plan(): FloorPlanInput {
  return {
    version: 1, height: HEIGHT, wall: WALL,
    ambience: { level: 0.75, shadows: false },
    rooms: [
      room('stockage', 'Local de stockage', RECTS.stockage, 'storage', { light: 'dark', ziaNetwork: 0 }),
      room('accueil', 'Salle d’attente', RECTS.accueil, 'office', { wallBases: WALL_BASES.accueil!, floorZones: [
        floorZone(RECTS.accueil, [6, 20], [5.45, 9], ['resin', '#cfdbe2']),
        // The carpet of the seats, the mat of the street door.
        floorZone(RECTS.accueil, [13.1, 17], [0, 3.3], ['carpet-tiles', '#6f8398']), floorZone(RECTS.accueil, [11.1, 12.9], [0, 1.1], ['rubber-floor', '#4a4f55']),
      ], height: 3, fixtures: { kind: 'none' }, floor: { material: 'terrazzo', tint: '#d8d2c4' }, walls: { material: 'plaster', tint: '#ece6d8' } }),
      room('sas', 'Entrée des visiteurs', PORCH, 'corridor', { height: 2.6, fixtures: { kind: 'none' }, floor: { material: 'rubber-floor', tint: '#4a4f55' }, walls: { material: 'plaster', tint: '#e3e6e6' } }),
      room('formes', 'Test 1 · Tri', RECTS.formes, 'technical', { wallBases: WALL_BASES.formes!, height: 3.4, light: 'cold', fixtures: { kind: 'glow' }, floor: { material: 'linoleum', tint: '#cfe3ea' }, walls: { material: 'plaster', tint: '#f3e4bd' } }),
      room('mobilite', 'Test 2 · Mobilité', RECTS.mobilite, 'storage', { wallBases: WALL_BASES.mobilite!, height: 12.6, light: 'cold', fixtures: { kind: 'ceiling', density: 25 }, floor: { material: 'wood', tint: '#e8cfa8' }, walls: { material: 'panels', tint: '#c9cfd0' } }),
      room('observation', 'Test 3 · Direction', RECTS.observation, 'lab', { wallBases: WALL_BASES.observation!, floorZones: ([[16, 20], [10, 14]] as const).map(side => floorZone(RECTS.observation, side, [14.55, 15.45], ['carpet', '#d8404a'])), height: 3.6, light: 'dim', fixtures: { kind: 'none' }, floor: { material: 'carpet-tiles', tint: '#e2bba6' }, walls: { material: 'wallpaper', tint: '#dc9a8c' }, ceiling: { material: 'panels', tint: '#8a7470' } }),
      room('fete', 'Salle de cérémonie', RECTS.fete, 'lounge', { height: 4.4, light: 'dim', fixtures: { kind: 'ceiling', density: 25 } }),
      room('cagibi', 'Cagibi', RECTS.cagibi, 'storage', { height: 2.8, light: 'dim' }),
    ],
    doors: [
      // The low opening of the store: R-01 leaves it folded.
      { id: 'passage-bas', x: 6, z: 4.5, kind: 'crawl', width: 0.8, height: 0.55, frame: 'dark' },
      // People's way in, from the street: the hall's leaves slide open by themselves, the street's are locked.
      { id: 'entree-hall', x: 12, z: 0, kind: 'sliding', width: 1.8, height: 2.2, auto: true, look: 'glass', motion: 'slide2', frame: 'metal' },
      ...[11.52, 12.48].map((x, k): PlanDoor => ({ id: `entree-rue-${k + 1}`, x, z: PORCH[1], kind: 'door', width: 0.92, height: 2.2, auto: false, look: 'glass', frame: 'metal' })),
      { id: 'porte-tri', x: 20, z: 6, kind: 'door', width: 1.2, auto: false, look: 'industrial', motion: 'slide2', frame: 'metal' },
      { id: 'porte-mobilite', x: 25, z: 10, kind: 'door', width: 1.2, auto: false, look: 'industrial', motion: 'slide2', frame: 'metal' },
      // Test 2's way out: two swinging leaves, never locked before test 3, that R-01 pushes away from it.
      { id: 'passage-direct', x: 20, z: 15, kind: 'door', width: 1.1, auto: false, look: 'office', motion: 'swing2', flip: true, frame: 'metal' },
      { id: 'porte-fete', x: 10, z: 15, kind: 'sliding', width: 1.6, auto: false, look: 'wood', motion: 'slide', frame: 'metal' },
      { id: 'porte-cagibi', x: 1.5, z: 20, kind: 'door', auto: false, look: 'office', frame: 'metal' },
      ...shutDoors(SHUT_DOORS),
    ],
    ducts: [{ id: WAY_OUT_DUCT, points: [[2.8, 20.9], [17.6, 20.9], [17.6, 23.6]], hatch: [true, false], capped: [false, true], leds: true }],
    lamps: [
      // The hall: the same panels all along, warmer over the people's side; daylight in the porch.
      { id: 'hall-1', x: 8.6, z: 2.3, look: 'panel', color: '#ffe3bd', intensity: 4 },
      { id: 'hall-2', x: 15, z: 2.3, look: 'panel', color: '#ffe3bd', intensity: 4 },
      { id: 'hall-3', x: 9.8, z: 6.8, look: 'panel', color: '#dff1ff', intensity: 5 },
      { id: 'hall-4', x: 16.4, z: 6.8, look: 'panel', color: '#dff1ff', intensity: 5 },
      { id: 'jour', x: 12, z: -1.1, look: 'panel', color: '#e6f3ff', intensity: 6 },
    ],
  };
}

type Part<K extends keyof DemoParts> = NonNullable<DemoParts[K]>;
export type { Step };
/** A reaction as a level writes it: `rerun` may be left out. */
export type Reactions = readonly (Omit<Reaction, 'rerun'> & Partial<Pick<Reaction, 'rerun'>>)[];

/** What a room of the level brings (a file each): its objects, built against the plan, and their logic. */
export interface NiveauPart {
  entities: (kit: ReturnType<typeof content> & { structure: Room }) => void;
  links?: Part<'links'>;
  reactions?: Reactions;
  routes?: unknown[];
  dialogues?: Part<'dialogues'>;
  memories?: Part<'memories'>;
  /** Objects its reactions command under one name (GROUPES-1, docs/215). */
  objectGroups?: Part<'objectGroups'>;
  /** Virtual cameras, for the shots of its reactions. */
  cameras?: NonNullable<Part<'animations'>>['cameras'];
  /** Animations of its objects, as Animer writes them. */
  clips?: readonly object[];
}

// ---- Things on walls and floors --------------------------------------------------------------------

const FACING = { south: '+z', north: '-z', east: '+x', west: '-x' } as const;
/** The side a thing on a wall looks to. */
export type Way = keyof typeof FACING;
/** A flat thing on a wall. */
export const flat = (id: string, label: string, [x, y, z]: readonly [number, number, number], way: Way, [width, height]: readonly [number, number], mechanism: object, extra: Partial<Entity> = {}): Entity => ({
  id, label, position: [x, y, z], size: way === 'east' || way === 'west' ? [0.01, height, width] : [width, height, 0.01], color: '#ffffff', solid: false,
  mechanism: { type: 'decal', facing: FACING[way], frame: 'none', clue: false, reveal: 'always', ...mechanism }, ...extra,
} as Entity);

interface TextLook { readonly font?: string; readonly background?: string; readonly color?: string; readonly align?: string; readonly size?: number; readonly taper?: boolean }
const textStyle = ({ font = 'condensed', background, align = 'center', size, taper }: TextLook) => ({ font, bold: true, align, ...(background ? { background } : {}), ...(size ? { size } : {}), ...(taper ? { taper } : {}) });
/** Words on a wall. */
export const sign = (id: string, text: string, at: readonly [number, number, number], way: Way, size: readonly [number, number], look: TextLook = {}): Entity =>
  flat(id, `Panneau · ${text.replaceAll('\n', ' ')}`.slice(0, 80), at, way, size, { content: 'text', text, textStyle: textStyle({ background: '#1f4f6f', ...look }) }, { color: look.color ?? '#ffffff' });
/** Words painted on the floor, read by someone who looks north (`yaw` turns them). */
export const painted = (id: string, text: string, [x, z]: readonly [number, number], size: readonly [number, number], color = '#e9e4d4'): Entity => ({
  id, label: `Marquage · ${text}`.slice(0, 80), position: [x, 0.006, z], size: [size[0], 0.01, size[1]], color, solid: false,
  mechanism: { type: 'decal', facing: '+y', content: 'text', text, textStyle: textStyle({}), frame: 'none', clue: false, reveal: 'always' },
} as Entity);
/** A sheet of paper of the administration. */
export const paper = (id: string, title: string, lines: string[], at: readonly [number, number, number], way: Way, size: readonly [number, number], extra: object = {}): Entity =>
  flat(id, `Document · ${title}`, at, way, size, { content: 'document', document: { title, lines }, ...extra });
export const poster = (id: string, name: string, at: readonly [number, number, number], way: Way, size: readonly [number, number] = [0.7, 0.7]): Entity =>
  flat(id, `Affiche · ${name}`, at, way, size, { content: 'texture', texture: `img-poster-${name}` });

/** A plain box of the decor, smooth, of its own colour (the `painted` finish shows an old flaking coat, green under every tint). */
export const box = (id: string, label: string, position: readonly [number, number, number], size: readonly [number, number, number], color: string, extra: Partial<Entity> = {}): Entity =>
  ({ id, label, position: [...position], size: [...size], color, solid: true, surface: { material: 'plaster', tint: color }, ...extra } as Entity);

/** A picture of the game's own painters on a wall (`surface-materials.ts`). */
export const picture = (id: string, label: string, artwork: string, at: readonly [number, number, number], way: Way, size: readonly [number, number], extra: Partial<Entity> = {}): Entity =>
  flat(id, label, at, way, size, { content: 'artwork', artwork }, extra);

/** A parametric platform whose deck is `top` metres high, centred on (x, z). */
export function platform(id: string, label: string, [x, z]: readonly [number, number], top: number, params: Record<string, number>, extra: Partial<Entity> = {}): Entity {
  let made = createFormPiece({ entities: [] }, 'platform', x, z);
  for (const [key, value] of Object.entries(params)) made = withFormChange(made, { param: [key, value] });
  return { ...made, id, label, position: [made.position[0], made.position[1] + top - (made.position[1] + made.size[1] / 2), made.position[2]], ...extra } as Entity;
}

// ---- Logic -----------------------------------------------------------------------------------------

/** A volume that says when R-01 is in it. */
export const zone = (id: string, label: string, [x, y, z]: readonly [number, number, number], size: readonly [number, number, number]): Entity =>
  ({ id, label, position: [x, y, z], size: [...size], color: '#4fc3f7', solid: false, mechanism: { type: 'zone' } } as Entity);
/** The zone of a whole room (a metre of its height is enough on the floor, more where it climbs). */
export const roomZone = (place: Place, height = 1): Entity => {
  const [x, z, width, depth] = RECTS[place];
  return zone(`zone-${place}`, `Zone · ${place}`, [x + width / 2, height / 2, z + depth / 2], [width - 0.2, height, depth - 0.2]);
};

type Mood = 'neutral' | 'happy' | 'proud' | 'mischief' | 'concerned' | 'curious' | 'angry' | 'sleepy';
/** ZIA writes (or another of the cast: Rouge, at the end only). */
export const zia = (text: string, mood?: Mood, extra: { who?: AiCastId; image?: string } = {}): Step => ({ do: 'zia', text, ...(mood ? { mood } : {}), ...extra } as Step);
export const wait = (seconds: number): Step => ({ do: 'wait', seconds });
export const set = (memory: string, value: boolean | number | string): Step => ({ do: 'set-memory', memory, value });
export const add = (memory: string, value = 1): Step => ({ do: 'add-memory', memory, value });
export const call = (reaction: string, waits = false): Step => ({ do: 'call', reaction, ...(waits ? { wait: true } : {}) }) as Step;
/** The player has started this level before (kept on their machine): ZIA goes faster. */
export const REPLAY = { played: 'plays', compare: 'at-least', value: 2 } as const;
type Terms = readonly object[];
export const when = (terms: Terms, then: Step[], other?: Step[]): Step => ({ do: 'if', if: { mode: 'all', terms: [...terms] }, then, ...(other ? { else: other } : {}) }) as Step;
/** The first case that holds, or `other`. */
export const first = (cases: readonly (readonly [terms: Terms, steps: Step[]])[], other?: Step[]): Step =>
  ({ do: 'choose', by: 'first', cases: cases.map(([terms, steps]) => ({ if: { mode: 'all', terms: [...terms] }, steps })), ...(other ? { else: other } : {}) }) as Step;
