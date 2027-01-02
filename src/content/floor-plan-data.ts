import type { Entity, FloorPlan } from './room';
import { WINDOW_LOOK_SPECS } from './windows';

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

// The rectangles of a room live apart: the game reads them without the themes.
export { roomRects } from './room-rects';

/**
 * Lights of a theme: style, colour, power and reach of the ceiling lights a room gets when its
 * `lights` are on (an office has cool panels, a lounge warm bulbs, a technical room strips).
 * They are « traces » (ADR 0137): a faint light around the fitting, which shows where the lamp
 * is without lighting the room; the fill suns of the room carry its ambience.
 */
export const THEME_LIGHTS: Record<RoomTheme | 'none', { style: 'ceiling' | 'bulb' | 'strip'; color: string; intensity: number; range: number }> = {
  office: { style: 'ceiling', color: '#eef4ff', intensity: 1.4, range: 3 },
  corridor: { style: 'ceiling', color: '#f4f1e6', intensity: 1, range: 3 },
  meeting: { style: 'ceiling', color: '#f6f3ec', intensity: 1.4, range: 3 },
  break: { style: 'bulb', color: '#ffe2b8', intensity: 1, range: 3 },
  technical: { style: 'strip', color: '#e8f2ff', intensity: 1.4, range: 3 },
  lab: { style: 'ceiling', color: '#f2f8ff', intensity: 1.8, range: 3.5 },
  storage: { style: 'bulb', color: '#fff0d0', intensity: 1, range: 3 },
  lounge: { style: 'bulb', color: '#ffd9a8', intensity: 0.9, range: 3 },
  none: { style: 'ceiling', color: '#f4f1ea', intensity: 1.2, range: 3 },
};

import { ROOM_LIGHT_TINTS, type RoomLightMode } from './room-rects';
export type { RoomLightMode };

/**
 * Light modes of a room (EX-1, ADR 0145): what its lamps look like and what its ambience becomes.
 * `lamp`: the look of its generated lamps (absent: its theme's); `color` and `intensity`: its
 * lamps' light (absent: its theme's); `tint`: its ambience (`ROOM_LIGHT_TINTS`); `dark`: no lamp.
 */
export const ROOM_LIGHT_MODES: Record<RoomLightMode, { readonly label: string; readonly lamp?: LampLook; readonly color?: string; readonly intensity?: number; readonly tint: readonly [number, number, number]; readonly dark?: true }> = {
  cold: { label: 'Néons froids', lamp: 'tubes', color: '#d4e6ff', intensity: 1.6, tint: ROOM_LIGHT_TINTS.cold },
  warm: { label: 'Lumière chaude', lamp: 'globe', color: '#ffc98a', intensity: 1.2, tint: ROOM_LIGHT_TINTS.warm },
  emergency: { label: 'Secours (rouge)', lamp: 'cage', color: '#ff3424', intensity: 1.4, tint: ROOM_LIGHT_TINTS.emergency },
  // A green light (greg's point 308): a lab or a signal room, tubes like the cold neon.
  green: { label: 'Verte', lamp: 'tubes', color: '#5dff8a', intensity: 1.3, tint: ROOM_LIGHT_TINTS.green },
  dim: { label: 'Pénombre', intensity: 0.6, tint: ROOM_LIGHT_TINTS.dim },
  dark: { label: 'Noir complet', tint: ROOM_LIGHT_TINTS.dark, dark: true },
};

/** Skirting styles of a room (PL-17): the boards along the foot of its walls. */
export const SKIRTING_STYLES: Record<SkirtingStyle, { readonly label: string; readonly short: string; readonly height: number; readonly thickness: number; readonly material: string; readonly tint: string; readonly fromFloor?: true }> = {
  painted: { label: 'Peintes (blanches, 8 cm)', short: 'peintes', height: 0.08, thickness: 0.015, material: 'plaster', tint: '#f4f2ec' },
  wood: { label: 'Bois (12 cm)', short: 'en bois', height: 0.12, thickness: 0.02, material: 'wood', tint: '#8a5d3b' },
  // The floor's mat rising up the wall (greg 2026-12-11, question 260): the floor's own finish,
  // so it joins the floor's batch (no material, no draw call more); one box per run, no new mesh.
  cove: { label: 'En remontée du sol (12 cm)', short: 'en remontée du sol', height: 0.12, thickness: 0.012, material: 'plaster', tint: '#3a3f43', fromFloor: true },
};
export type SkirtingStyle = NonNullable<FloorPlan['rooms'][number]['skirting']>;
/** Heights a room may give its skirting (m), the schema's: a taller one is a low wall (« Murets »). */
export const SKIRTING_HEIGHT = { min: 0.03, max: 0.3 } as const;

/** The skirting of a room: its style, with the height and finish the author gave it (lot PLINTHES-1). */
export function skirtingLook(room: FloorPlan['rooms'][number]) {
  if (!room.skirting) return undefined;
  const style = SKIRTING_STYLES[room.skirting];
  return {
    thickness: style.thickness, fromFloor: style.fromFloor, height: room.skirtingHeight ?? style.height,
    finish: room.skirtingFinish ?? (style.fromFloor ? room.floor : { material: style.material, tint: style.tint }),
  };
}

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
  door: { label: 'Porte', width: 0.9, height: 2.1 },
  sliding: { label: 'Porte coulissante', width: 1.2, height: 2.1 },
  arch: { label: 'Arche (sans linteau)', width: 2, height: 2.5 },
  crawl: { label: 'Passage bas (robot)', width: 0.6, height: 0.55 },
  window: { label: 'Fenêtre', width: WINDOW_LOOK_SPECS.plain.width, height: WINDOW_LOOK_SPECS.plain.height },
};

/** Frame given to a new opening of each kind by the plan's tool (GR-8): none round an arch. */
export const OPENING_FRAMES: Record<OpeningKind, DoorFrame> = { passage: 'painted', door: 'painted', sliding: 'metal', arch: 'none', crawl: 'dark', window: 'painted' };
/** The frame of an opening: `none` or a style of `FRAME_STYLES`. */
export type DoorFrame = NonNullable<FloorPlan['doors'][number]['frame']>;

/** A look of a door (ADR 0084): absent, the plain panel of a door, or the robot flap of a low passage. */
export type DoorLook = NonNullable<FloorPlan['doors'][number]['look']>;

/**
 * Looks of the doors of a floor plan: the kit model that draws them, the kinds of opening they fit
 * (a door that rises or slides; a low passage), and whether they need the opening to lead nowhere
 * (a bricked doorway, a flap or a vent: they never open). The leaf still collides as its box.
 */
/** How a door opens (lot AC-1, docs/93): `DOOR_MOTIONS` of room.ts. */
export type DoorMotion = NonNullable<PlanDoor['motion']>;
/** Every motion, in the order of the picker (a plain panel allows them all). */
export const ALL_DOOR_MOTIONS: readonly DoorMotion[] = ['up', 'down', 'slide', 'slide2', 'swing', 'swing2'];
/** Names of the motions (tooltips of the picker, inspector). */
export const DOOR_MOTION_LABELS: Record<DoorMotion, string> = {
  up: 'Monte', down: 'Descend dans le sol', slide: 'Coulisse (1 vantail)', slide2: 'Coulisse (2 vantaux)',
  swing: 'Battante (1 battant)', swing2: 'Battante (2 battants)',
};

export const DOOR_LOOK_SPECS: Record<DoorLook, { readonly label: string; readonly model: Entity['model'] & string; readonly kinds: readonly OpeningKind[]; readonly nowhere?: true;
  /** Lot AC-1 (docs/93): the motions that fit the look, its default first (a barn door never rises). */
  readonly motions?: readonly DoorMotion[] }> = {
  wood: { label: 'Bois à panneaux', model: 'wooden-door', kinds: ['door', 'sliding'], motions: ['swing', 'swing2', 'slide'] },
  office: { label: 'Bureau', model: 'swing-door', kinds: ['door', 'sliding'], motions: ['swing', 'swing2', 'slide'] },
  glass: { label: 'Vitrée', model: 'glass-door', kinds: ['door', 'sliding'], motions: ['slide2', 'slide', 'swing', 'swing2'] },
  fire: { label: 'Coupe-feu', model: 'fire-door', kinds: ['door', 'sliding'], motions: ['swing', 'swing2'] },
  industrial: { label: 'Industrielle', model: 'blast-door', kinds: ['door', 'sliding'], motions: ['up', 'down', 'slide', 'slide2'] },
  bulkhead: { label: 'Étanche à volant', model: 'bulkhead-door', kinds: ['door', 'sliding'], motions: ['swing'] },
  airlock: { label: 'Sas', model: 'airlock-door', kinds: ['door', 'sliding'], motions: ['slide2', 'slide', 'up'] },
  rollup: { label: 'Rideau métallique', model: 'rollup-door', kinds: ['door', 'sliding'], motions: ['up'] },
  bars: { label: 'Grille', model: 'cell-bars', kinds: ['door', 'sliding'], motions: ['slide', 'up', 'down'] },
  cold: { label: 'Chambre froide', model: 'cold-room-door', kinds: ['door', 'sliding'], motions: ['swing', 'slide'] },
  barn: { label: 'Grange', model: 'barn-door', kinds: ['door', 'sliding'], motions: ['slide', 'slide2'] },
  elevator: { label: 'Ascenseur', model: 'elevator-doors', kinds: ['door', 'sliding'], motions: ['slide2', 'slide'] },
  bricked: { label: 'Murée', model: 'bricked-doorway', kinds: ['door', 'sliding'], nowhere: true },
  // Lot AC-5 (docs/93): with a room behind, the flap and the grille open (rise, sink or slide), auto or on a signal.
  flap: { label: 'Trappe robot', model: 'robot-flap', kinds: ['crawl'], motions: ['up', 'down', 'slide'] },
  vent: { label: 'Grille d’aération', model: 'vent-cover', kinds: ['crawl'], motions: ['up', 'slide', 'down'] },
  hatch: { label: 'Trappe basculante', model: 'tilt-hatch', kinds: ['crawl'], nowhere: true },
};

/** The motions a door may take with this look (every one for a plain panel). */
export function doorMotionsFor(look: DoorLook | undefined): readonly DoorMotion[] {
  const own = look ? DOOR_LOOK_SPECS[look].motions : undefined;
  return own?.length ? own : ALL_DOOR_MOTIONS;
}

/**
 * How a door opens (AC-1, question 740): its own motion when its look allows it; else, without one,
 * the old way (a door rises, a sliding door slides) when the look allows it; else the look's default.
 * `look` is the look it is built with (`doorLook`).
 */
export function doorMotion(door: { readonly kind: OpeningKind; readonly motion?: DoorMotion | undefined }, look: DoorLook | undefined): DoorMotion {
  const allowed = doorMotionsFor(look);
  if (door.motion && allowed.includes(door.motion)) return door.motion;
  const before: DoorMotion = door.kind === 'sliding' ? 'slide' : 'up';
  return !door.motion && allowed.includes(before) ? before : allowed[0]!;
}

/** Colours offered for a robot flap or a hatch (lot AC-5, question 747): yellow, red, blue, green, grey. */
export const ROBOT_HATCH_TINTS: readonly (readonly [string, string])[] = [['#e2b13c', 'Jaune'], ['#d84a3a', 'Rouge'], ['#3a8fd8', 'Bleu'], ['#3fa05a', 'Vert'], ['#8d979c', 'Gris']];

/** Default look of a shut low passage: the robot flap. A door has none (a plain panel). */
export const DEFAULT_CRAWL_LOOK: DoorLook = 'flap';

/**
 * The look a door is built with: its own when it fits its kind and its place, else the default
 * (a bricked doorway with a room behind is a plain door again; a flap on a door is ignored).
 */
export function doorLook(door: { readonly kind: OpeningKind; readonly look?: DoorLook | undefined }, nowhere: boolean): DoorLook | undefined {
  const own = door.look && DOOR_LOOK_SPECS[door.look];
  if (own && own.kinds.includes(door.kind) && (nowhere || !own.nowhere)) return door.look;
  return door.kind === 'crawl' && nowhere ? DEFAULT_CRAWL_LOOK : undefined;
}

/**
 * The looks offered for a kind of opening: those that fit it, and only those that open when a room
 * is behind (`nowhere` false). `nowhere` undefined (the tool, before the click): every look of the kind.
 */
export function doorLooksFor(kind: OpeningKind, nowhere: boolean | undefined): DoorLook[] {
  return (Object.keys(DOOR_LOOK_SPECS) as DoorLook[]).filter(id => DOOR_LOOK_SPECS[id].kinds.includes(kind) && (nowhere !== false || !DOOR_LOOK_SPECS[id].nowhere));
}

/**
 * The kinds offered for an opening: every kind with a room behind; on an outside wall, only what
 * may lead nowhere (a door, shut, or a low passage, shut by a flap), and the opening's own kind.
 */
export function openingKindsFor(nowhere: boolean | undefined, current?: OpeningKind): OpeningKind[] {
  // A window is another thing (its tool, its own settings): it never becomes a way, nor a way a window.
  if (current === 'window') return ['window'];
  const all = (Object.keys(OPENING_DEFAULTS) as OpeningKind[]).filter(kind => kind !== 'window');
  return nowhere ? all.filter(kind => kind === 'door' || kind === 'crawl' || kind === current) : all;
}

/** A look of a ceiling lamp of the plan (ADR 0085). */
export type LampLook = NonNullable<FloorPlan['lamps'][number]['look']>;

/**
 * Looks of the ceiling lamps: the kit lamp that draws them, the light style it lights as (where
 * the light hangs, room-lights.ts) and the size of its box. `model` absent: the light style's own
 * kit lamp. The top of the box touches the ceiling, but for the bulb (it hangs as before).
 */
export const LAMP_LOOK_SPECS: Record<LampLook, { readonly label: string; readonly style: 'ceiling' | 'bulb' | 'strip'; readonly size: readonly [number, number, number]; readonly model?: Entity['model'] & string; readonly long?: true; readonly pendant?: true }> = {
  ceiling: { label: 'Plaque', style: 'ceiling', size: [0.6, 0.05, 0.6] },
  bulb: { label: 'Ampoule', style: 'bulb', size: [0.22, 0.22, 0.22], pendant: true },
  strip: { label: 'Réglette', style: 'strip', size: [1.2, 0.05, 0.12], long: true },
  cone: { label: 'Suspension industrielle', style: 'bulb', size: [0.4, 0.5, 0.4], model: 'pendant-cone', pendant: true },
  globe: { label: 'Suspension globe', style: 'bulb', size: [0.32, 0.6, 0.32], model: 'pendant-globe', pendant: true },
  panel: { label: 'Dalle LED', style: 'ceiling', size: [0.6, 0.04, 0.6], model: 'led-panel' },
  tubes: { label: 'Double tube', style: 'strip', size: [1.3, 0.08, 0.26], model: 'twin-tube', long: true },
  cage: { label: 'Hublot grillagé', style: 'ceiling', size: [0.28, 0.18, 0.28], model: 'cage-lamp' },
  // Lot MS-3 (docs/78): a bare tube, a recessed spot, an enamel shade and a hanging batten.
  tube: { label: 'Tube néon', style: 'strip', size: [1.2, 0.05, 0.07], model: 'neon-tube', long: true },
  downlight: { label: 'Spot encastré', style: 'ceiling', size: [0.18, 0.03, 0.18], model: 'downlight' },
  dish: { label: 'Abat-jour émaillé', style: 'bulb', size: [0.46, 0.6, 0.46], model: 'pendant-dish', pendant: true },
  batten: { label: 'Réglette suspendue', style: 'strip', size: [1.2, 0.6, 0.12], model: 'pendant-batten', long: true, pendant: true },
};

/** The looks of one kind of ceiling lighting (MS-3): fittings on the ceiling, or hanging lamps. */
export function fixtureLooks(kind: 'ceiling' | 'pendant'): LampLook[] {
  return (Object.keys(LAMP_LOOK_SPECS) as LampLook[]).filter(look => Boolean(LAMP_LOOK_SPECS[look].pendant) === (kind === 'pendant'));
}

/** The look of a lamp without one: the lamp of its room's theme. */
export function themeLamp(theme: RoomTheme | undefined): LampLook {
  return THEME_LIGHTS[theme ?? 'none'].style;
}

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
