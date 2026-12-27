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
export const room = (id: string, label: string, [x, z, width, depth]: Rect, theme: RoomTheme, extra: Partial<PlanRoom> & { light?: RoomLightMode } = {}): PlanRoom => ({
  id, label, x, z, width, depth, theme,
  floor: ROOM_THEMES[theme].floor, ceiling: ROOM_THEMES[theme].ceiling, walls: ROOM_THEMES[theme].walls, ...extra,
});

/** Each room as a box, for its decor, its zone and the tests. */
export const RECTS = {
  stockage: [0, 2, 6, 5], accueil: [6, 0, 14, 9], formes: [20, 2, 10, 8], mobilite: [20, 10, 12, 12],
  observation: [10, 12, 10, 6], fete: [-4, 10, 14, 10], cagibi: [0, 20, 3.4, 4],
} as const satisfies Record<string, Rect>;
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
 *     z 20 └───┬──────────┴────────────┴──────────┘ z 22
 *              Cagibi → conduit
 */
export function niveau1Plan(): FloorPlanInput {
  return {
    version: 1, height: HEIGHT, wall: WALL,
    ambience: { level: 0.75, shadows: false },
    rooms: [
      room('stockage', 'Local de stockage', RECTS.stockage, 'storage', { light: 'dark', ziaNetwork: 0 }),
      room('accueil', 'Salle d’attente', RECTS.accueil, 'office', { height: 3, fixtures: { kind: 'none' }, floor: { material: 'checker', tint: '#cfc6b2' }, walls: { material: 'plaster', tint: '#d9d2bf' } }),
      room('formes', 'Test 1 · Tri', RECTS.formes, 'technical', { height: 3.4, light: 'cold', fixtures: { kind: 'glow' }, floor: { material: 'linoleum', tint: '#cfe3ea' }, walls: { material: 'plaster', tint: '#f3e4bd' } }),
      room('mobilite', 'Test 2 · Mobilité', RECTS.mobilite, 'storage', { height: 7.8, light: 'cold', fixtures: { kind: 'ceiling', density: 25 }, floor: { material: 'wood', tint: '#e8cfa8' }, walls: { material: 'panels', tint: '#c9cfd0' } }),
      room('observation', 'Test 3 · Direction', RECTS.observation, 'lab', { height: 3.6, light: 'dim', fixtures: { kind: 'none' }, floor: { material: 'carpet-tiles', tint: '#e2bba6' }, walls: { material: 'wallpaper', tint: '#dc9a8c' }, ceiling: { material: 'panels', tint: '#8a7470' } }),
      room('fete', 'Salle de cérémonie', RECTS.fete, 'lounge', { height: 4.4, light: 'dim', fixtures: { kind: 'ceiling', density: 25 } }),
      room('cagibi', 'Cagibi', RECTS.cagibi, 'storage', { height: 2.8, light: 'dim' }),
    ],
    doors: [
      // The low opening of the store: R-01 leaves it folded.
      { id: 'passage-bas', x: 6, z: 4.5, kind: 'crawl', width: 0.8, height: 0.55, frame: 'dark' },
      { id: 'porte-tri', x: 20, z: 6, kind: 'door', width: 1.2, auto: false, look: 'industrial', motion: 'slide2', frame: 'metal' },
      { id: 'porte-mobilite', x: 25, z: 10, kind: 'door', width: 1.2, auto: false, look: 'industrial', motion: 'slide2', frame: 'metal' },
      // Test 2's way out: two swinging leaves, never locked before test 3, that R-01 pushes away from it.
      { id: 'passage-direct', x: 20, z: 15, kind: 'door', width: 1.1, auto: false, look: 'office', motion: 'swing2', flip: true, frame: 'metal' },
      { id: 'porte-fete', x: 10, z: 15, kind: 'sliding', width: 1.6, auto: false, look: 'wood', motion: 'slide', frame: 'metal' },
      { id: 'porte-cagibi', x: 1.5, z: 20, kind: 'door', auto: false, look: 'office', frame: 'metal' },
    ],
    ducts: [{ id: WAY_OUT_DUCT, points: [[2.8, 20.9], [17.6, 20.9], [17.6, 23.6]], hatch: [true, false], capped: [false, true], leds: true }],
    lamps: [
      // The waiting room: warm bulbs over the old side, cold panels over the robots' one.
      { id: 'vieille-1', x: 9.5, z: 2, look: 'globe', color: '#ffc98a', intensity: 3.2 },
      { id: 'vieille-2', x: 16, z: 2, look: 'globe', color: '#ffb56b', intensity: 1.8 },
      { id: 'neuve-1', x: 10, z: 7, look: 'panel', color: '#dff1ff', intensity: 5 },
      { id: 'neuve-2', x: 16.5, z: 7, look: 'panel', color: '#dff1ff', intensity: 5 },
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
  /** Virtual cameras, for the shots of its reactions. */
  cameras?: NonNullable<Part<'animations'>>['cameras'];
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

interface TextLook { readonly font?: string; readonly background?: string; readonly color?: string; readonly align?: string; readonly size?: number }
const textStyle = ({ font = 'condensed', background, align = 'center', size }: TextLook) => ({ font, bold: true, align, ...(background ? { background } : {}), ...(size ? { size } : {}) });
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

/** A plain box of the decor, painted. */
export const box = (id: string, label: string, position: readonly [number, number, number], size: readonly [number, number, number], color: string, extra: Partial<Entity> = {}): Entity =>
  ({ id, label, position: [...position], size: [...size], color, solid: true, surface: { material: 'painted', tint: color }, ...extra } as Entity);

/** A picture of the game's own painters on a wall (`surface-materials.ts`). */
export const picture = (id: string, label: string, artwork: string, at: readonly [number, number, number], way: Way, size: readonly [number, number], extra: Partial<Entity> = {}): Entity =>
  flat(id, label, at, way, size, { content: 'artwork', artwork }, extra);

/** An open, empty cardboard box: its bottom, its four sides, two flaps folded back. */
export function openBox(id: string, label: string, [x, y, z]: readonly [number, number, number], [w, h, d]: readonly [number, number, number], tint = '#b98d57'): Entity[] {
  const side = (name: string, dx: number, dy: number, dz: number, size: readonly [number, number, number], color = tint) => box(`${id}-${name}`, label, [x + dx, y + dy, z + dz], size, color);
  return [
    side('fond', 0, 0.01, 0, [w, 0.02, d], '#8f6a3e'),
    side('gauche', -w / 2 + 0.01, h / 2, 0, [0.02, h, d]), side('droite', w / 2 - 0.01, h / 2, 0, [0.02, h, d]),
    side('arriere', 0, h / 2, -d / 2 + 0.01, [w - 0.04, h, 0.02]), side('avant', 0, h / 2, d / 2 - 0.01, [w - 0.04, h, 0.02]),
    side('rabat-g', -w / 2 - 0.07, h - 0.01, 0, [0.14, 0.015, d - 0.02], '#cda06a'), side('rabat-d', w / 2 + 0.07, h - 0.01, 0, [0.14, 0.015, d - 0.02], '#cda06a'),
  ];
}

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
