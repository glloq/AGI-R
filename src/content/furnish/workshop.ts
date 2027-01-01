import { against, aside, clamp, clock, onWall, own, surfaces, type FurnishTheme, type FurnishUnit, type UnitPart } from './unit';

const LIVED = ['tidy', 'messy', 'sparse'] as const;
/** A workbench, its stool, often the board of tools over it. */
const post: FurnishUnit = {
  place: 'wall', front: [[0, 1.3]],
  parts: random => [own('workbench', [0, 0], { tint: 'wood', garnish: LIVED, arrangement: [0, 0, 1, 2] }),
    own('lab-stool', [0, 0.62], { slack: 0.15, lean: 40, tint: 'seat' }), ...(random() < 0.65 ? [own('tool-pegboard', [0, 0], { wall: 1.75 })] : [])],
};
/** A table one can walk round, worked at from both sides. */
const middle: FurnishUnit = {
  place: 'middle', front: [[0, 1.3], [0, -1.3]],
  parts: random => {
    const stools: UnitPart[] = [own('lab-stool', [-0.3, 0.7], { slack: 0.1, lean: 40, tint: 'seat' }), own('lab-stool', [0.3, -0.8], { slack: 0.1, lean: 40, tint: 'seat' })];
    return [own('table', [0, 0], { size: [1.4, 0.75, 0.7], tint: 'wood', garnish: LIVED, arrangement: [0, 1] }), ...stools.slice(0, 1 + Math.floor(random() * 2))];
  },
};
const cylinders: FurnishUnit = {
  place: 'wall', corner: 0.6,
  parts: random => [own('gas-bottle', [0, 0], { tint: 'metal' }), ...(random() < 0.6 ? [own('gas-bottle', [0.34, 0.02], { tint: 'metal' })] : []), ...(random() < 0.5 ? [own('jerrycan', [-0.38, 0], { tint: 'seat' })] : [])],
};

/** Atelier: workbenches, machines and tools. */
export const workshop: FurnishTheme = {
  label: 'Atelier',
  help: 'Établis et tabourets, perceuse, soudure, rayonnages, outils aux murs',
  most: 100,
  dress: [surfaces(['concrete', '#80878b'], ['painted', '#c9cdbf'], ['panels']), surfaces(['resin', '#6f7a80'], ['brick'], ['panels']), surfaces(['tread-plate', '#8d979c'], ['panels', '#b0b8ba'], ['panels'])],
  palettes: [
    { wood: '#a67c52', metal: '#5e6f3a', seat: '#c0392b', screen: '#d9dde0' },
    { wood: '#8a6a4a', metal: '#6f8796', seat: '#2a3f5f', screen: '#cfd4d6' },
    { wood: '#c8a878', metal: '#c0632b', seat: '#3d5a40', screen: '#e4e0d4' },
    { wood: '#9c7a4f', metal: '#3d5a80', seat: '#c9a227', screen: '#d9dde0' },
  ],
  program: [
    { units: [middle], count: (area, random) => (area >= 18 ? clamp(Math.floor(area / 24 + random()), 0, 3) : 0), stands: ['table'] },
    { units: [post], count: (area, random) => clamp(area / (10 + 5 * random()), 1, 5), stands: ['workbench'] },
    { units: [against('drill-press', { tint: 'metal' }), against('welding-cart'), against('compressor', { tint: 'metal' }), against('dust-collector', {}, 0.7)], count: (area, random) => clamp(area / 11 + random() - 0.2, 0, 5), stands: ['drill-press', 'welding-cart', 'compressor', 'dust-collector'] },
    { units: [against('shelf', { tint: 'metal', garnish: ['tidy', 'sparse', 'messy'], arrangement: [0, 1] }), against('storage-rack', { tint: 'metal', garnish: ['tidy', 'sparse'], arrangement: [1, 2] }), against('chemical-cabinet')], count: (area, random) => clamp(area / 12 + random(), 1, 5), stands: ['shelf', 'storage-rack', 'chemical-cabinet'] },
    { units: [cylinders, aside('cable-reel'), aside('hand-truck'), aside('stepladder'), aside('barrel', { tint: 'seat' }), aside('fire-extinguisher'), aside('trash-bin')], count: (area, random) => clamp(area / 9 + 1.5 * random(), 1, 6), stands: ['gas-bottle', 'cable-reel', 'hand-truck', 'stepladder', 'barrel', 'fire-extinguisher', 'trash-bin'] },
    { units: [onWall('tool-pegboard', 1.6), onWall('first-aid-cabinet', 1.5), onWall('industrial-socket', 1.2), onWall('planning-board', 1.6)], count: (area, random) => clamp(area / 14 + random(), 1, 4), stands: ['tool-pegboard', 'first-aid-cabinet', 'industrial-socket', 'planning-board'] },
    { units: [clock], count: (_, random) => (random() < 0.6 ? 1 : 0), stands: ['clock'] },
  ],
};
