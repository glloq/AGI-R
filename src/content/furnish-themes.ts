import type { KitAssetId } from './asset-kit';
import type { Garnish } from './dressed-prefabs';

/**
 * The themes of « Meubler » (docs/241): what stands in a room, in which company and how much of it.
 * Data only, the places are worked out by `furnish-room.ts`. A new theme is one more entry here.
 */
type Vec3 = readonly [number, number, number];
type Random = () => number;
type Tint = 'wood' | 'metal' | 'seat' | 'screen';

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
export interface FurnishTheme {
  readonly label: string;
  readonly help: string;
  /** Most objects a draw adds, small ones on the furniture included. */
  readonly most: number;
  /** One is drawn for the whole room: its furniture goes together. */
  readonly palettes: readonly Readonly<Record<Tint, string>>[];
  /** In this order, the most cumbersome first. `stands`: the models that already count for it. */
  readonly program: readonly { readonly units: readonly FurnishUnit[]; readonly count: (area: number, random: Random) => number; readonly stands: readonly KitAssetId[] }[];
}

const step = (value: number) => Math.round(value * 20) / 20;
const LIVED: readonly Garnish[] = ['tidy', 'tidy', 'sparse', 'messy'];

const desk = (random: Random, at: readonly [number, number] = [0, 0], width = step(1.2 + 0.4 * random()), yaw = 0): UnitPart =>
  ({ model: 'desk', at, size: [width, 0.75, 0.7], yaw, tint: 'wood', garnish: LIVED, arrangement: [0, 1, 1, 2] });
const seat = (at: readonly [number, number], yaw: number): UnitPart => ({ model: 'office-chair', at, size: [0.6, 1, 0.6], yaw, lean: 35, slack: 0.12, tint: 'seat' });
const alone = (model: KitAssetId, size: Vec3, extra: Partial<UnitPart> = {}): FurnishUnit['parts'] => () => [{ model, at: [0, 0], size, ...extra }];

/** A desk against the wall, its seat in front, sometimes its bin. */
const workstation: FurnishUnit = {
  place: 'wall', front: [[0, 1.5]],
  parts: random => {
    const table = desk(random), side = random() < 0.5 ? -1 : 1;
    return [table, seat([0, 0.86], 2), ...(random() < 0.55 ? [{ model: 'trash-bin', at: [side * (table.size[0] / 2 + 0.22), -0.1], size: [0.32, 0.45, 0.32] } as UnitPart] : [])];
  },
};
/** A desk facing the room, its seat against the wall, a visitor's chair before it. */
const facing: FurnishUnit = {
  place: 'wall', off: [0.15, 0.45], front: [[0, 1.2]],
  parts: random => [desk(random, [0, 0], step(1.4 + 0.3 * random()), 2), seat([0, -0.98], 0),
    ...(random() < 0.6 ? [{ model: 'meeting-chair', at: [random() < 0.5 ? -0.35 : 0.35, 0.78], size: [0.55, 0.85, 0.55], yaw: 2, lean: 20, tint: 'seat' } as UnitPart] : [])],
};
/** Two desks back to back in the room. */
const island: FurnishUnit = {
  place: 'middle', front: [[0, 1.75], [0, -1.75]],
  parts: random => {
    const width = step(1.3 + 0.3 * random());
    return [desk(random, [0, 0.36], width), desk(random, [0, -0.36], width, 2), seat([0, 1.22], 2), seat([0, -1.34], 0)];
  },
};
const meeting: FurnishUnit = {
  place: 'middle', front: [[1.8, 0]],
  parts: random => {
    const width = step(1.8 + 0.6 * random()), row = [-width * 0.27, width * 0.27];
    const chair = (at: readonly [number, number], yaw: number): UnitPart => ({ model: 'meeting-chair', at, size: [0.55, 0.85, 0.55], yaw, lean: 15, tint: 'seat' });
    const chairs = [...row.map(x => chair([x, 0.92], 2)), ...row.map(x => chair([x, -0.92], 0))];
    // One seat may be missing: somebody took it away.
    if (random() < 0.4) chairs.splice(Math.floor(random() * chairs.length), 1);
    return [{ model: 'conference-table', at: [0, 0], size: [width, 0.75, 1.1], tint: 'wood', garnish: ['tidy', 'sparse'] }, ...chairs];
  },
};
const lounge: FurnishUnit = {
  place: 'wall', front: [[0, 1.75]],
  parts: () => [{ model: 'sofa', at: [0, 0], size: [1.6, 0.8, 0.8], tint: 'seat' }, { model: 'coffee-table', at: [0, 1.05], size: [1, 0.42, 0.55], tint: 'wood', garnish: ['tidy', 'sparse', 'messy'] }],
};

const storage: readonly FurnishUnit[] = [
  { place: 'wall', front: [[0, 0.6]], parts: alone('bookcase', [0.9, 1.9, 0.35], { tint: 'wood', garnish: ['tidy', 'sparse'] }) },
  { place: 'wall', front: [[0, 0.6]], parts: alone('binder-shelf', [1, 1.2, 0.35], { tint: 'metal', garnish: ['tidy', 'sparse', 'none'] }) },
  { place: 'wall', front: [[0, 0.65]], parts: alone('tambour-cabinet', [1, 1, 0.45], { tint: 'metal', garnish: ['tidy', 'sparse', 'none'] }) },
  // One to three filing cabinets in a row.
  { place: 'wall', front: [[0, 0.7]], parts: random => Array.from({ length: 1 + Math.floor(random() * 3) }, (_, k) => ({ model: 'filing-cabinet', at: [k * 0.47, 0], size: [0.45, 1.3, 0.6], tint: 'metal' } as UnitPart)) },
];
const shared: readonly FurnishUnit[] = [
  { place: 'wall', front: [[0, 0.75]], parts: alone('photocopier', [0.7, 1.15, 0.65]) },
  { place: 'wall', front: [[0, 0.55]], corner: 0.4, parts: alone('water-cooler', [0.32, 1.3, 0.32], { tint: 'screen' }) },
  { place: 'wall', front: [[0, 0.65]], parts: alone('office-safe', [0.55, 0.75, 0.55], { tint: 'metal', garnish: ['tidy', 'none'] }) },
  { place: 'wall', front: [[0, 0.5]], parts: alone('shredder', [0.4, 0.65, 0.3]) },
];
const small: readonly FurnishUnit[] = [
  { place: 'wall', corner: 0.85, parts: alone('plant', [0.45, 0.9, 0.45], { lean: 40 }) },
  { place: 'wall', corner: 0.85, parts: alone('plant-snake', [0.35, 0.8, 0.35], { lean: 40 }) },
  { place: 'wall', corner: 0.8, parts: alone('coat-rack', [0.5, 1.75, 0.5], { tint: 'wood' }) },
];
const mounted: readonly FurnishUnit[] = [
  { place: 'wall-mounted', corner: 0, parts: alone('corkboard', [1, 0.7, 0.03], { wall: 1.6 }) },
  { place: 'wall-mounted', corner: 0, parts: alone('whiteboard', [1.2, 0.8, 0.05], { wall: 1.62, tint: 'screen' }) },
  { place: 'wall-mounted', corner: 0, parts: alone('planning-board', [0.9, 0.6, 0.04], { wall: 1.6 }) },
  { place: 'wall-mounted', corner: 0, parts: alone('wall-calendar', [0.3, 0.45, 0.02], { wall: 1.55 }) },
];
const clock: FurnishUnit = { place: 'wall-mounted', corner: 0, parts: alone('clock', [0.35, 0.35, 0.05], { wall: 2.05, tint: 'screen' }) };

/** A stretch of kitchen: one or two worktops, a microwave, the fridge at one end, the backs in line. */
const kitchen: FurnishUnit = {
  place: 'wall', corner: 0.6, front: [[0, 0.85]],
  parts: random => {
    const two = random() < 0.5, side = random() < 0.5 ? -1 : 1, width = step(1.1 + 0.3 * random());
    const second = side * -(width + 0.02);
    return [{ model: 'kitchen-counter', at: [0, 0], size: [width, 0.9, 0.6], tint: 'metal', garnish: ['tidy', 'tidy', 'sparse'] },
      ...(two ? [{ model: 'kitchen-counter', at: [second, 0], size: [width, 0.9, 0.6], tint: 'metal' }, { model: 'microwave', at: [second - 0.25, -0.05], size: [0.5, 0.3, 0.38], up: 0.9, tint: 'screen' }] as UnitPart[] : []),
      { model: 'fridge', at: [side * (width / 2 + 0.37), 0.05], size: [0.7, 1.8, 0.7], tint: 'screen' }];
  },
};
/** A table for two to four, a cup left on it. */
const breakTable: FurnishUnit = {
  place: 'middle', front: [[1.2, 0]],
  parts: random => {
    const width = step(1.1 + 0.3 * random());
    const chair = (x: number, z: number, yaw: number): UnitPart => ({ model: 'chair', at: [x, z], size: [0.45, 0.85, 0.45], yaw, lean: 20, tint: 'seat' });
    const chairs = [chair(-0.28, 0.68, 2), chair(0.3, 0.68, 2), chair(-0.3, -0.68, 0), chair(0.28, -0.68, 0)];
    while (chairs.length > 2 && random() < 0.45) chairs.splice(Math.floor(random() * chairs.length), 1);
    const cup = (x: number, z: number, color: string): UnitPart => ({ model: 'mug', at: [x, z], size: [0.11, 0.1, 0.09], up: 0.75, lean: 40, color });
    return [{ model: 'table', at: [0, 0], size: [width, 0.75, 0.7], tint: 'wood' }, ...chairs, cup(-0.25, 0.15, '#c0392b'), ...(random() < 0.6 ? [cup(0.3, -0.12, '#e8eef0')] : [])];
  },
};
const canteen: FurnishUnit = {
  place: 'middle', front: [[0, 1.15], [0, -1.15]],
  parts: () => [{ model: 'canteen-table', at: [0, 0], size: [1.8, 0.75, 1.4], tint: 'wood', garnish: ['tidy', 'sparse', 'none'] }],
};
const armchairs: FurnishUnit = {
  place: 'wall', front: [[0, 1.6]],
  parts: () => [{ model: 'armchair', at: [-0.5, 0], size: [0.8, 0.85, 0.8], lean: 8, tint: 'seat' }, { model: 'armchair', at: [0.5, 0], size: [0.8, 0.85, 0.8], lean: 8, tint: 'seat' },
    { model: 'coffee-table', at: [0, 0.95], size: [0.9, 0.42, 0.5], tint: 'wood', garnish: ['tidy', 'sparse', 'messy'] }],
};
const machines: readonly FurnishUnit[] = [
  { place: 'wall', front: [[0, 0.85]], parts: alone('vending-machine', [0.9, 1.85, 0.8]) },
  { place: 'wall', front: [[0, 0.55]], corner: 0.4, parts: alone('water-cooler', [0.32, 1.3, 0.32], { tint: 'screen' }) },
  { place: 'wall', front: [[0, 0.65]], parts: alone('waste-sorting', [1, 1, 0.45]) },
  { place: 'wall', front: [[0, 0.65]], parts: alone('tv-stand', [1.2, 1, 0.4], { tint: 'wood' }) },
  { place: 'wall', front: [[0, 0.75]], parts: alone('tray-return', [0.7, 1.6, 0.6], { garnish: ['tidy', 'sparse'] }) },
];
const breakSmall: readonly FurnishUnit[] = [
  ...small,
  { place: 'wall', corner: 0.8, parts: alone('stacked-chairs', [0.5, 1.3, 0.55], { tint: 'seat' }) },
  { place: 'wall', parts: alone('trash-bin', [0.32, 0.45, 0.32]) },
];
const breakMounted: readonly FurnishUnit[] = [
  { place: 'wall-mounted', corner: 0, parts: alone('menu-board', [0.8, 0.6, 0.03], { wall: 1.6 }) },
  { place: 'wall-mounted', corner: 0, parts: alone('dartboard', [0.45, 0.45, 0.18], { wall: 1.7 }) },
  { place: 'wall-mounted', corner: 0, parts: alone('corkboard', [1, 0.7, 0.03], { wall: 1.6 }) },
  { place: 'wall-mounted', corner: 0, parts: alone('wall-calendar', [0.3, 0.45, 0.02], { wall: 1.55 }) },
];

const clamp = (value: number, from: number, to: number) => Math.min(to, Math.max(from, value));

export const FURNISH_THEMES = {
  office: {
    label: 'Bureau',
    help: 'Bureaux et fauteuils, rangements, photocopieur, plantes, tableaux aux murs',
    most: 100,
    palettes: [
      { wood: '#c8b08a', metal: '#8a949c', seat: '#2f4858', screen: '#d9dde0' },
      { wood: '#8a6a4a', metal: '#5a6066', seat: '#6b3f3a', screen: '#cfd4d6' },
      { wood: '#d8d4c8', metal: '#b9c0c6', seat: '#3d5a40', screen: '#e8eef0' },
      { wood: '#a67c52', metal: '#6f8796', seat: '#3d4a52', screen: '#d9dde0' },
      { wood: '#6e5033', metal: '#7d8a92', seat: '#8a6a3c', screen: '#e4e0d4' },
    ],
    program: [
      { units: [meeting], count: (area, random) => (area >= 24 && random() < 0.55 ? 1 : 0), stands: ['conference-table'] },
      { units: [island], count: (area, random) => (area >= 20 ? Math.floor(random() * clamp(area / 16, 1, 4)) : 0), stands: [] },
      { units: [facing], count: (area, random) => (area >= 10 && random() < 0.5 ? 1 : 0), stands: [] },
      { units: [workstation], count: (area, random) => clamp(area / (9 + 5 * random()), 1, 6), stands: ['desk'] },
      { units: storage, count: (area, random) => clamp(area / (6 + 4 * random()), 1, 8), stands: ['bookcase', 'binder-shelf', 'tambour-cabinet', 'filing-cabinet'] },
      { units: [lounge], count: (area, random) => (area >= 30 && random() < 0.5 ? 1 : 0), stands: ['sofa'] },
      { units: shared, count: (area, random) => clamp(area / 14 + random(), 0, 4), stands: ['photocopier', 'water-cooler', 'office-safe', 'shredder'] },
      { units: small, count: (area, random) => clamp(area / 12 + 1.5 * random(), 1, 5), stands: ['plant', 'plant-snake', 'coat-rack'] },
      { units: mounted, count: (area, random) => clamp(area / 12 + random(), 1, 4), stands: ['corkboard', 'whiteboard', 'planning-board', 'wall-calendar'] },
      { units: [clock], count: (_, random) => (random() < 0.6 ? 1 : 0), stands: ['clock'] },
    ],
  },
  break: {
    label: 'Salle de pause',
    help: 'Coin cuisine, tables et chaises, fauteuils, distributeur, fontaine à eau, tableaux aux murs',
    most: 100,
    palettes: [
      { wood: '#c8b08a', metal: '#9fb0b8', seat: '#d9682b', screen: '#e4e8ea' },
      { wood: '#e8d9a8', metal: '#7d8f99', seat: '#2f4858', screen: '#cfd4d6' },
      { wood: '#a67c52', metal: '#c3ccd1', seat: '#3d5a40', screen: '#e8eef0' },
      { wood: '#d8d4c8', metal: '#6f8796', seat: '#9c4a3a', screen: '#d9dde0' },
    ],
    program: [
      { units: [kitchen], count: area => (area >= 7 ? 1 : 0), stands: ['kitchen-counter'] },
      { units: [canteen, breakTable], count: (area, random) => clamp(area / (10 + 5 * random()), 1, 6), stands: ['table', 'canteen-table'] },
      { units: [lounge, armchairs], count: (area, random) => (area >= 14 ? clamp(area / 25 + random() - 0.3, 0, 3) : 0), stands: ['sofa', 'armchair'] },
      { units: machines, count: (area, random) => clamp(area / 10 + random(), 1, 5), stands: ['vending-machine', 'water-cooler', 'waste-sorting', 'tv-stand', 'tray-return'] },
      { units: breakSmall, count: (area, random) => clamp(area / 12 + 1.5 * random(), 1, 5), stands: ['plant', 'plant-snake', 'coat-rack', 'stacked-chairs', 'trash-bin'] },
      { units: breakMounted, count: (area, random) => clamp(area / 14 + random(), 1, 4), stands: ['menu-board', 'dartboard', 'corkboard', 'wall-calendar'] },
      { units: [clock], count: (_, random) => (random() < 0.7 ? 1 : 0), stands: ['clock'] },
    ],
  },
} as const satisfies Readonly<Record<string, FurnishTheme>>;

export type FurnishThemeId = keyof typeof FURNISH_THEMES;
