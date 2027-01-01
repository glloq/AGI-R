import { alone, clamp, clock, lounge, small, step, surfaces, type FurnishTheme, type FurnishUnit, type UnitPart } from './unit';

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
  { place: 'wall', front: [[0, 0.85]], parts: alone('vending-machine', { size: [0.9, 1.85, 0.8] }) },
  { place: 'wall', front: [[0, 0.55]], corner: 0.4, parts: alone('water-cooler', { size: [0.32, 1.3, 0.32], tint: 'screen' }) },
  { place: 'wall', front: [[0, 0.65]], parts: alone('waste-sorting', { size: [1, 1, 0.45] }) },
  { place: 'wall', front: [[0, 0.65]], parts: alone('tv-stand', { size: [1.2, 1, 0.4], tint: 'wood' }) },
  { place: 'wall', front: [[0, 0.75]], parts: alone('tray-return', { size: [0.7, 1.6, 0.6], garnish: ['tidy', 'sparse'] }) },
];
const breakSmall: readonly FurnishUnit[] = [
  ...small,
  { place: 'wall', corner: 0.8, parts: alone('stacked-chairs', { size: [0.5, 1.3, 0.55], tint: 'seat' }) },
  { place: 'wall', parts: alone('trash-bin', { size: [0.32, 0.45, 0.32] }) },
];
const breakMounted: readonly FurnishUnit[] = [
  { place: 'wall-mounted', corner: 0, parts: alone('menu-board', { size: [0.8, 0.6, 0.03], wall: 1.6 }) },
  { place: 'wall-mounted', corner: 0, parts: alone('dartboard', { size: [0.45, 0.45, 0.18], wall: 1.7 }) },
  { place: 'wall-mounted', corner: 0, parts: alone('corkboard', { size: [1, 0.7, 0.03], wall: 1.6 }) },
  { place: 'wall-mounted', corner: 0, parts: alone('wall-calendar', { size: [0.3, 0.45, 0.02], wall: 1.55 }) },
];

export const breakRoom: FurnishTheme = {
  label: 'Salle de pause',
  help: 'Coin cuisine, tables et chaises, fauteuils, distributeur, fontaine à eau, tableaux aux murs',
  most: 100,
  dress: ['break', surfaces(['linoleum', '#c9b79a'], ['painted', '#e6d3b8']), surfaces(['tiles', '#cfd8d4'], ['plaster', '#dbe4e2'])],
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
};
