import { against, aside, clamp, clock, onWall, own, surfaces, type FurnishTheme, type FurnishUnit, type UnitPart } from './unit';

const LIVED = ['tidy', 'tidy', 'sparse', 'messy'] as const;
const stool = (x: number, z: number): UnitPart => own('lab-stool', [x, z], { slack: 0.12, lean: 40, tint: 'seat' });
/** A bench against the wall, one or two stools at it. */
const post: FurnishUnit = {
  place: 'wall', front: [[0, 1.35]],
  parts: random => [own('lab-bench', [0, 0], { garnish: LIVED, arrangement: [0, 1] }), ...[-0.45, 0.45].filter(() => random() < 0.65).map(x => stool(x, 0.7))],
};
/** Two benches back to back, worked at from both sides. */
const island: FurnishUnit = {
  place: 'middle', front: [[0, 1.7], [0, -1.7]],
  parts: random => [own('lab-bench', [0, 0.385], { garnish: LIVED, arrangement: [0, 1] }), own('lab-bench', [0, -0.385], { yaw: 2, garnish: LIVED, arrangement: [0, 1] }),
    stool(random() < 0.5 ? -0.45 : 0.45, 1.08), stool(random() < 0.5 ? -0.45 : 0.45, -1.2)],
};
/** The optical table stands clear of the walls. */
const optics: FurnishUnit = { place: 'middle', front: [[0, 1]], parts: () => [own('optical-table', [0, 0], { garnish: ['tidy', 'sparse'] })] };

/** Laboratoire: benches, hoods, cold and safety. */
export const laboratory: FurnishTheme = {
  label: 'Laboratoire',
  help: 'Paillasses garnies, sorbonne, incubateur, table optique, douche de sécurité',
  most: 100,
  dress: ['lab', surfaces(['linoleum', '#c9d8dc'], ['tiles', '#eef1f2'], ['panels', '#eef1f2']), surfaces(['terrazzo', '#dfe2e0'], ['plaster', '#e6eef0'], ['panels', '#eef1f2'])],
  palettes: [
    { wood: '#d8d4c8', metal: '#b9c0c6', seat: '#2f4858', screen: '#e8eef0' },
    { wood: '#c8b08a', metal: '#8a949c', seat: '#3d5a40', screen: '#d9dde0' },
    { wood: '#d8c8a0', metal: '#9fb0b8', seat: '#8c2f39', screen: '#e4e0d4' },
    { wood: '#e0dcd0', metal: '#6f8796', seat: '#d9682b', screen: '#e8eef0' },
  ],
  program: [
    { units: [island], count: (area, random) => (area >= 28 ? clamp(Math.floor(area / 34 + random()), 0, 2) : 0), stands: [] },
    { units: [post], count: (area, random) => clamp(area / (12 + 5 * random()), 1, 5), stands: ['lab-bench'] },
    { units: [optics], count: (area, random) => (area >= 24 && random() < 0.5 ? 1 : 0), stands: ['optical-table'] },
    { units: [against('fume-hood'), against('incubator'), against('glovebox')], count: (area, random) => clamp(area / 16 + random() - 0.3, 0, 4), stands: ['fume-hood', 'incubator', 'glovebox'] },
    { units: [against('chemical-cabinet'), against('tambour-cabinet', { tint: 'metal', garnish: ['tidy', 'sparse', 'none'] }), against('filing-cabinet', { tint: 'metal' }), against('safety-shower')], count: (area, random) => clamp(area / 12 + random(), 1, 4), stands: ['chemical-cabinet', 'tambour-cabinet', 'filing-cabinet', 'safety-shower'] },
    { units: [aside('nitrogen-dewar'), aside('trash-bin'), aside('fire-extinguisher'), aside('hand-basin', {}, 0.2), aside('gas-bottle', { tint: 'metal' })], count: (area, random) => clamp(area / 13 + random(), 1, 4), stands: ['nitrogen-dewar', 'trash-bin', 'fire-extinguisher', 'hand-basin', 'gas-bottle'] },
    { units: [onWall('periodic-table', 1.65), onWall('whiteboard', 1.62, { tint: 'screen' }), onWall('lab-coat', 1.45), onWall('first-aid-cabinet', 1.5)], count: (area, random) => clamp(area / 12 + random(), 1, 4), stands: ['periodic-table', 'whiteboard', 'lab-coat', 'first-aid-cabinet'] },
    { units: [clock], count: (_, random) => (random() < 0.6 ? 1 : 0), stands: ['clock'] },
  ],
};
