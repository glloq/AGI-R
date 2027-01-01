import type { Garnish } from '../dressed-prefabs';
import { alone, clamp, clock, lounge, small, step, surfaces, type FurnishTheme, type FurnishUnit, type Random, type UnitPart } from './unit';

const LIVED: readonly Garnish[] = ['tidy', 'tidy', 'sparse', 'messy'];

const desk = (random: Random, at: readonly [number, number] = [0, 0], width = step(1.2 + 0.4 * random()), yaw = 0): UnitPart =>
  ({ model: 'desk', at, size: [width, 0.75, 0.7], yaw, tint: 'wood', garnish: LIVED, arrangement: [0, 1, 1, 2] });
const seat = (at: readonly [number, number], yaw: number): UnitPart => ({ model: 'office-chair', at, size: [0.6, 1, 0.6], yaw, lean: 35, slack: 0.12, tint: 'seat' });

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
const storage: readonly FurnishUnit[] = [
  { place: 'wall', front: [[0, 0.6]], parts: alone('bookcase', { size: [0.9, 1.9, 0.35], tint: 'wood', garnish: ['tidy', 'sparse'] }) },
  { place: 'wall', front: [[0, 0.6]], parts: alone('binder-shelf', { size: [1, 1.2, 0.35], tint: 'metal', garnish: ['tidy', 'sparse', 'none'] }) },
  { place: 'wall', front: [[0, 0.65]], parts: alone('tambour-cabinet', { size: [1, 1, 0.45], tint: 'metal', garnish: ['tidy', 'sparse', 'none'] }) },
  // One to three filing cabinets in a row.
  { place: 'wall', front: [[0, 0.7]], parts: random => Array.from({ length: 1 + Math.floor(random() * 3) }, (_, k) => ({ model: 'filing-cabinet', at: [k * 0.47, 0], size: [0.45, 1.3, 0.6], tint: 'metal' } as UnitPart)) },
];
const shared: readonly FurnishUnit[] = [
  { place: 'wall', front: [[0, 0.75]], parts: alone('photocopier', { size: [0.7, 1.15, 0.65] }) },
  { place: 'wall', front: [[0, 0.55]], corner: 0.4, parts: alone('water-cooler', { size: [0.32, 1.3, 0.32], tint: 'screen' }) },
  { place: 'wall', front: [[0, 0.65]], parts: alone('office-safe', { size: [0.55, 0.75, 0.55], tint: 'metal', garnish: ['tidy', 'none'] }) },
  { place: 'wall', front: [[0, 0.5]], parts: alone('shredder', { size: [0.4, 0.65, 0.3] }) },
];
const mounted: readonly FurnishUnit[] = [
  { place: 'wall-mounted', corner: 0, parts: alone('corkboard', { size: [1, 0.7, 0.03], wall: 1.6 }) },
  { place: 'wall-mounted', corner: 0, parts: alone('whiteboard', { size: [1.2, 0.8, 0.05], wall: 1.62, tint: 'screen' }) },
  { place: 'wall-mounted', corner: 0, parts: alone('planning-board', { size: [0.9, 0.6, 0.04], wall: 1.6 }) },
  { place: 'wall-mounted', corner: 0, parts: alone('wall-calendar', { size: [0.3, 0.45, 0.02], wall: 1.55 }) },
];

export const office: FurnishTheme = {
  label: 'Bureau',
  help: 'Bureaux et fauteuils, rangements, photocopieur, plantes, tableaux aux murs',
  most: 100,
  dress: ['office', surfaces(['carpet', '#b3c2b6'], ['plaster', '#e4e2da']), surfaces(['carpet', '#b5a08c'], ['wallpaper', '#dfe3e0'])],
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
};
