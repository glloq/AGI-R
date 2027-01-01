import { against, aside, clamp, onWall, own, row, surfaces, type FurnishTheme, type FurnishUnit } from './unit';

/** Two basins, what one dries one's hands with beside them. */
const basins: FurnishUnit = {
  place: 'wall', corner: 0.3, front: [[0, 0.75]],
  parts: random => [own('sink-counter', [0, 0], { tint: 'wood', garnish: ['tidy', 'sparse', 'none'] }), own(random() < 0.5 ? 'hand-dryer' : 'towel-dispenser', [0.95, 0], { wall: 1.3 })],
};
/** Urinals in a row. */
const urinals: FurnishUnit = { place: 'wall-mounted', corner: 0.2, parts: random => Array.from({ length: 2 + Math.floor(random() * 2) }, (_, k) => own('urinal', [k * 0.72, 0], { wall: 0.85 })) };

/** Sanitaires: cubicles in a row, basins, a shower. */
export const washroom: FurnishTheme = {
  label: 'Sanitaires',
  help: 'Cabines de WC, vasques, urinoirs, douche, sèche-mains, chariot de ménage',
  most: 100,
  dress: [surfaces(['tiles', '#dfe6e6'], ['tiles', '#eef3f2']), surfaces(['checker'], ['tiles', '#dde8e6']), surfaces(['terrazzo', '#cfd2ce'], ['tiles', '#e6e2d8'])],
  palettes: [
    { wood: '#d8d4c8', metal: '#b9c0c6', seat: '#2a6f97', screen: '#e8eef0' },
    { wood: '#a67c52', metal: '#8a949c', seat: '#3d8a8a', screen: '#d9dde0' },
    { wood: '#8a949c', metal: '#6f8796', seat: '#5f7d6a', screen: '#e4e0d4' },
    { wood: '#c8b08a', metal: '#5a6066', seat: '#8c2f39', screen: '#e8eef0' },
  ],
  program: [
    { units: [row('toilet-cubicle', 1, 3, { tint: 'seat' })], count: (area, random) => clamp(area / (14 + 5 * random()), 1, 3), stands: ['toilet-cubicle'] },
    { units: [basins], count: (area, random) => clamp(area / (13 + 4 * random()), 1, 4), stands: ['sink-counter'] },
    { units: [urinals], count: (area, random) => (area >= 12 && random() < 0.7 ? 1 : 0), stands: ['urinal'] },
    { units: [against('shower-stall', {}, 0.9), against('hand-basin', {}, 0.2), against('detergent-shelf', { garnish: ['tidy', 'sparse'] })], count: (area, random) => clamp(area / 18 + random() - 0.3, 0, 3), stands: ['shower-stall', 'hand-basin', 'detergent-shelf'] },
    { units: [aside('mop-bucket'), aside('trash-bin'), against('cleaning-cart', { garnish: ['tidy', 'sparse'] }), aside('laundry-hamper')], count: (area, random) => clamp(area / 12 + random(), 1, 3), stands: ['mop-bucket', 'trash-bin', 'cleaning-cart', 'laundry-hamper'] },
    { units: [onWall('hand-dryer', 1.3), onWall('towel-dispenser', 1.4), onWall('soap-dispenser', 1.2), onWall('restroom-sign', 1.65)], count: (area, random) => clamp(area / 12 + random(), 1, 4), stands: ['hand-dryer', 'towel-dispenser', 'soap-dispenser', 'restroom-sign'] },
  ],
};
