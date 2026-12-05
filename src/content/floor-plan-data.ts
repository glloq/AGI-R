import type { Entity, FloorPlan } from './room';
import type { Rect } from './plan-rects';

/**
 * Data of the floor plan shared with the game and the Studio's markup (themes, opening sizes, the
 * rectangles of a room), apart from the plan's construction code: playing a room never downloads
 * the plan editor's logic (docs/32 § 9, N2).
 */
type PlanRoom = FloorPlan['rooms'][number];
type PlanDoor = FloorPlan['doors'][number];
export type OpeningKind = PlanDoor['kind'];
export type PillarShape = NonNullable<FloorPlan['pillars'][number]['shape']>;
export type RoomTheme = NonNullable<PlanRoom['theme']>;
type Finish = PlanRoom['walls'];
const finish = (material: string, tint?: string): Finish => ({ material, ...(tint ? { tint } : {}) }) as Finish;

/** The rectangles of a room: its main rectangle, then its parts. */
export function roomRects(room: Pick<PlanRoom, 'x' | 'z' | 'width' | 'depth' | 'parts'>): Rect[] {
  return [{ x: room.x, z: room.z, width: room.width, depth: room.depth }, ...(room.parts ?? [])];
}

/**
 * Lights of a theme: style, colour, power and reach of the ceiling lights a room gets when its
 * `lights` are on (an office has cool panels, a lounge warm bulbs, a technical room strips).
 */
export const THEME_LIGHTS: Record<RoomTheme | 'none', { style: 'ceiling' | 'bulb' | 'strip'; color: string; intensity: number; range: number }> = {
  office: { style: 'ceiling', color: '#eef4ff', intensity: 4, range: 5 },
  corridor: { style: 'ceiling', color: '#f4f1e6', intensity: 3, range: 4.5 },
  meeting: { style: 'ceiling', color: '#f6f3ec', intensity: 4, range: 5 },
  break: { style: 'bulb', color: '#ffe2b8', intensity: 3, range: 4.5 },
  technical: { style: 'strip', color: '#e8f2ff', intensity: 4, range: 5 },
  lab: { style: 'ceiling', color: '#f2f8ff', intensity: 5, range: 5.5 },
  storage: { style: 'bulb', color: '#fff0d0', intensity: 3, range: 4.5 },
  lounge: { style: 'bulb', color: '#ffd9a8', intensity: 2.5, range: 4.5 },
  none: { style: 'ceiling', color: '#f4f1ea', intensity: 3.5, range: 5 },
};

/** Style presets of a room: its floor, ceiling and wall finishes (editable afterwards). */
export const ROOM_THEMES: Record<RoomTheme, { readonly label: string; readonly floor: Finish; readonly ceiling: Finish; readonly walls: Finish }> = {
  office: { label: 'Bureau', floor: finish('carpet', '#a9b6c6'), ceiling: finish('ceiling-tiles'), walls: finish('plaster', '#e1ddd3') },
  corridor: { label: 'Couloir', floor: finish('tiles', '#c9c4b8'), ceiling: finish('ceiling-tiles'), walls: finish('wallpaper', '#cfd6d2') },
  meeting: { label: 'Salle de réunion', floor: finish('wood'), ceiling: finish('ceiling-tiles'), walls: finish('plaster', '#d7dde3') },
  break: { label: 'Pause et cuisine', floor: finish('checker'), ceiling: finish('ceiling-tiles'), walls: finish('painted', '#d8e4d0') },
  technical: { label: 'Local technique', floor: finish('tread-plate', '#9aa3a8'), ceiling: finish('panels', '#8d979c'), walls: finish('panels', '#a7b0b4') },
  lab: { label: 'Laboratoire', floor: finish('tiles', '#e6ebee'), ceiling: finish('panels', '#eef1f2'), walls: finish('plaster', '#f1f4f5') },
  storage: { label: 'Réserve', floor: finish('concrete'), ceiling: finish('panels'), walls: finish('brick') },
  lounge: { label: 'Salon', floor: finish('wood', '#c9a77f'), ceiling: finish('plaster', '#f2efe8'), walls: finish('wallpaper', '#e8dcc8') },
};

/** Default size of each kind of opening (width, height in metres). */
export const OPENING_DEFAULTS: Record<OpeningKind, { readonly label: string; readonly width: number; readonly height: number }> = {
  passage: { label: 'Passage', width: 0.9, height: 2.1 },
  door: { label: 'Porte (monte)', width: 0.9, height: 2.1 },
  sliding: { label: 'Porte coulissante', width: 1.2, height: 2.1 },
  arch: { label: 'Arche (sans linteau)', width: 2, height: 2.5 },
  crawl: { label: 'Passage bas (robot)', width: 0.6, height: 0.55 },
};

/**
 * The shapes of a pillar: their name, and the low-poly kit model that draws them (a square
 * pillar is a plain box in the room's wall finish). Every shape collides as its square box.
 */
export const PILLAR_LOOKS: Record<PillarShape, { readonly label: string; readonly model?: Entity['model'] }> = {
  square: { label: 'Carré' },
  round: { label: 'Rond', model: 'round-column' },
  base: { label: 'Avec base', model: 'plinth-column' },
  octagon: { label: 'Octogonal', model: 'octagonal-column' },
  steel: { label: 'Métal en H', model: 'steel-column' },
  industrial: { label: 'Industriel', model: 'pillar' },
};
