import type { KitAssetId } from '../asset-kit';
import type { Garnish } from '../dressed-prefabs';
import type { RoomTheme } from '../floor-plan-data';
import { kitAssets } from '../kit-catalog';
import type { FloorPlan } from '../room';

/**
 * What a theme of « Meubler » is made of (docs/241), and the furniture several themes share. One
 * file per theme beside this one; the places are worked out by `../furnish-room.ts`.
 */
type Vec3 = readonly [number, number, number];
export type Random = () => number;
export type Tint = 'wood' | 'metal' | 'seat' | 'screen';

export interface UnitPart {
  readonly model: KitAssetId;
  /** Middle of its foot in the unit (m): x to the right, z to the front. */
  readonly at: readonly [number, number];
  readonly size: Vec3;
  /** Quarter turns in the unit; `lean`: at most that many degrees more, either way. */
  readonly yaw?: number;
  readonly lean?: number;
  /** Pulled aside or forward by up to that much (m). */
  readonly slack?: number;
  readonly tint?: Tint;
  readonly color?: string;
  /** A dressed piece of furniture (`dressed-<model>`): the ways it may be filled, and its arrangements. */
  readonly garnish?: readonly Garnish[];
  readonly arrangement?: readonly number[];
  /** Fixed on the wall, its middle at that height over the floor (m). */
  readonly wall?: number;
  /** Set on the first part of the unit, its foot at that height (m): decor, it goes with it. */
  readonly up?: number;
}
export interface FurnishUnit {
  /** Against a wall, fixed on it, or in the middle of the room. */
  readonly place: 'wall' | 'wall-mounted' | 'middle';
  readonly parts: (random: Random) => readonly UnitPart[];
  /** Places R-01 must be able to come to, in the unit. */
  readonly front?: readonly (readonly [number, number])[];
  /** How often it goes in a corner (0 to 1). */
  readonly corner?: number;
  /** Away from the wall by between these (m). */
  readonly off?: readonly [number, number];
}
type Finish = FloorPlan['rooms'][number]['floor'];
export interface Surfaces { readonly floor: Finish; readonly walls: Finish; readonly ceiling: Finish }
export interface FurnishTheme {
  /** Also the name it gives a room that has none of its own. */
  readonly label: string;
  readonly help: string;
  /** Most objects a draw adds, small ones on the furniture included. */
  readonly most: number;
  /** The floor, walls and ceiling that go with it, one drawn: a style of the card « Style », or its own. */
  readonly dress: readonly (RoomTheme | Surfaces)[];
  /** One is drawn for the whole room: its furniture goes together. */
  readonly palettes: readonly Readonly<Record<Tint, string>>[];
  /** In this order, the most cumbersome first. `stands`: the models that already count for it; `backup`: goes in when not one finds a place. */
  readonly program: readonly { readonly units: readonly FurnishUnit[]; readonly backup?: FurnishUnit; readonly count: (area: number, random: Random) => number; readonly stands: readonly KitAssetId[] }[];
}

type Look = readonly [material: string, tint?: string];
const finish = ([material, tint]: Look) => ({ material, ...(tint ? { tint } : {}) }) as Finish;
export const surfaces = (floor: Look, walls: Look, ceiling: Look = ['ceiling-tiles']): Surfaces => ({ floor: finish(floor), walls: finish(walls), ceiling: finish(ceiling) });

export const step = (value: number) => Math.round(value * 20) / 20;
/** A model of the kit alone in its unit, at its own size. */
export const alone = (model: KitAssetId, extra: Partial<UnitPart> = {}): FurnishUnit['parts'] => () => [{ ...own(model, [0, 0]), ...extra }];
/** A model of the kit at its own size, somewhere in a unit. */
export const own = (model: KitAssetId, at: readonly [number, number], extra: Partial<UnitPart> = {}): UnitPart => ({ model, at, size: kitAssets[model].size, ...extra });
/** Against a wall, its front reached by R-01. */
export const against = (model: KitAssetId, extra: Partial<UnitPart> = {}, corner?: number): FurnishUnit =>
  ({ place: 'wall', front: [[0, kitAssets[model].size[2] / 2 + 0.45]], ...(corner === undefined ? {} : { corner }), parts: alone(model, extra) });
/** Small, in a corner or beside something, whether or not one comes to it. */
export const aside = (model: KitAssetId, extra: Partial<UnitPart> = {}, corner = 0.6): FurnishUnit => ({ place: 'wall', corner, parts: alone(model, extra) });
/** Fixed on a wall, its middle at that height. */
export const onWall = (model: KitAssetId, wall: number, extra: Partial<UnitPart> = {}): FurnishUnit => ({ place: 'wall-mounted', corner: 0, parts: alone(model, { wall, ...extra }) });
/** Several of the same in a row, side by side. */
export const row = (model: KitAssetId, from: number, to: number, extra: Partial<UnitPart> = {}): FurnishUnit => {
  const [width, , depth] = kitAssets[model].size;
  return { place: 'wall', front: [[0, depth / 2 + 0.45]], parts: random => Array.from({ length: from + Math.floor(random() * (to - from + 1)) }, (_, k) => own(model, [k * (width + 0.02), 0], extra)) };
};
export const clamp = (value: number, from: number, to: number) => Math.min(to, Math.max(from, value));

export const lounge: FurnishUnit = {
  place: 'wall', front: [[0, 1.75]],
  parts: () => [{ model: 'sofa', at: [0, 0], size: [1.6, 0.8, 0.8], tint: 'seat' }, { model: 'coffee-table', at: [0, 1.05], size: [1, 0.42, 0.55], tint: 'wood', garnish: ['tidy', 'sparse', 'messy'] }],
};
export const small: readonly FurnishUnit[] = [
  aside('plant', { size: [0.45, 0.9, 0.45], lean: 40 }, 0.85), aside('plant-snake', { size: [0.35, 0.8, 0.35], lean: 40 }, 0.85), aside('coat-rack', { tint: 'wood' }, 0.8),
];
export const clock: FurnishUnit = onWall('clock', 2.05, { tint: 'screen' });
