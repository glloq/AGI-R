import { against, aside, clamp, clock, onWall, own, row, surfaces, type FurnishTheme, type FurnishUnit, type UnitPart } from './unit';

const LOCKER = { tint: 'metal' } as const;
/** Lockers back to back, a bench on one side: large changing rooms only. */
const island: FurnishUnit = {
  place: 'middle', front: [[0, 1.45], [0, -0.95]],
  parts: random => {
    const count = 2 + Math.floor(random() * 2), left = -(count - 1) * 0.31;
    const lockers = Array.from({ length: count }, (_, k): UnitPart[] => [own('locker', [left + k * 0.62, 0.23], LOCKER), own('locker', [left + k * 0.62, -0.23], { ...LOCKER, yaw: 2 })]).flat();
    return [...lockers, own('gym-bench', [0, 0.95], { tint: 'wood', lean: 3 })];
  },
};
/** A bench on its own, a bag left on it now and then. */
const bench: FurnishUnit = {
  place: 'middle', front: [[0, 0.6]],
  parts: random => [own('gym-bench', [0, 0], { tint: 'wood', lean: 5 }), ...(random() < 0.6 ? [own('backpack', [random() < 0.5 ? -0.5 : 0.5, 0], { up: 0.35, lean: 30, tint: 'seat' })] : [])],
};
/** The wash basin and its towels. */
const washing: FurnishUnit = {
  place: 'wall', corner: 0.2, front: [[0, 0.7]],
  parts: () => [own('hand-basin', [0, 0]), own('towel-dispenser', [0.6, 0], { wall: 1.4 })],
};

/** Vestiaire: lockers, benches, showers and what people leave there. */
export const changingRoom: FurnishTheme = {
  label: 'Vestiaire',
  help: 'Casiers, bancs, penderie, lave-mains, douche, chaussures et sacs',
  most: 100,
  dress: [surfaces(['tiles', '#cfd6d8'], ['painted', '#c8d8dc']), surfaces(['linoleum', '#b3c2c8'], ['tiles', '#e0e6e4']), surfaces(['linoleum', '#a9b6a0'], ['painted', '#dfe2d2'])],
  palettes: [
    { wood: '#c8a878', metal: '#6f8796', seat: '#3d5a40', screen: '#d9dde0' },
    { wood: '#a67c52', metal: '#8a949c', seat: '#8c2f39', screen: '#cfd4d6' },
    { wood: '#d8c8a0', metal: '#3d5a80', seat: '#d9682b', screen: '#e8eef0' },
    { wood: '#8a6a4a', metal: '#5f7d6a', seat: '#2f4858', screen: '#e4e0d4' },
  ],
  program: [
    { units: [island], count: (area, random) => (area >= 24 ? clamp(Math.floor(area / 30 + random()), 0, 3) : 0), stands: [] },
    { units: [row('locker', 2, 4, LOCKER)], count: (area, random) => clamp(area / (9 + 4 * random()), 1, 5), stands: [] },
    { units: [against('changing-bench', { tint: 'screen', garnish: ['tidy', 'sparse', 'none'] })], count: (area, random) => clamp(area / 14 + 0.6 * random(), 1, 4), stands: ['changing-bench'] },
    { units: [bench], count: (area, random) => (area >= 14 ? clamp(area / 24 + random() - 0.3, 0, 3) : 0), stands: ['gym-bench'] },
    { units: [washing, against('shower-stall', {}, 0.9), against('clothes-rail')], count: (area, random) => clamp(area / 12 + random() - 0.3, 0, 4), stands: ['hand-basin', 'shower-stall', 'clothes-rail'] },
    { units: [against('shoe-rack', { tint: 'wood', garnish: ['tidy', 'messy', 'sparse'] }), aside('laundry-hamper'), aside('trash-bin'), aside('laundry-cart')], count: (area, random) => clamp(area / 11 + random(), 1, 4), stands: ['shoe-rack', 'laundry-hamper', 'trash-bin', 'laundry-cart'] },
    { units: [onWall('towel-dispenser', 1.4), onWall('lab-coat', 1.45), onWall('hand-dryer', 1.3)], count: (area, random) => clamp(area / 14 + random(), 1, 4), stands: ['towel-dispenser', 'lab-coat', 'hand-dryer'] },
    { units: [clock], count: (_, random) => (random() < 0.6 ? 1 : 0), stands: ['clock'] },
  ],
};
