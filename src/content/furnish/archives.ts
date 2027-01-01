import { against, aside, clamp, clock, onWall, own, row, surfaces, type FurnishTheme, type FurnishUnit, type UnitPart } from './unit';

const FILLED = ['tidy', 'tidy', 'sparse', 'messy'] as const;
/** Two bookcases or binder shelves back to back: a row one walks round. */
const aisle: FurnishUnit = {
  place: 'middle', front: [[0, 1], [0, -1]],
  parts: random => {
    const count = 1 + Math.floor(random() * 2), tall = random() < 0.6;
    return Array.from({ length: count }, (_, k): UnitPart[] => {
      const x = (k - (count - 1) / 2) * (tall ? 0.92 : 1.02);
      const shelf = (z: number, yaw: number) => own(tall ? 'bookcase' : 'binder-shelf', [x, z], { yaw, tint: tall ? 'wood' : 'metal', garnish: FILLED });
      return [shelf(0.19, 0), shelf(-0.19, 2)];
    }).flat();
  },
};
const mobile: FurnishUnit = { place: 'middle', front: [[0, 1.1]], parts: () => [own('mobile-shelving', [0, 0], { tint: 'metal', garnish: ['tidy', 'sparse'] })] };
/** A table to read at, its chairs, or the microfiche reader's desk. */
const reading: FurnishUnit = {
  place: 'middle', front: [[0, 1.25]],
  parts: random => [own('table', [0, 0], { tint: 'wood', lean: 4 }), own('file-stack', [-0.3, 0], { up: 0.75, lean: 30 }), ...(random() < 0.6 ? [own('microfiche-reader', [0.28, 0], { up: 0.75 })] : [own('book-stack', [0.3, 0.05], { up: 0.75, lean: 30 })]),
    own('chair', [0, 0.72], { yaw: 2, lean: 20, slack: 0.1, tint: 'seat' }), ...(random() < 0.5 ? [own('chair', [0, -0.82], { lean: 20, slack: 0.1, tint: 'seat' })] : [])],
};
const boxes: FurnishUnit = {
  place: 'wall', corner: 0.6,
  parts: random => [own('archive-boxes', [0, 0], { lean: 4 }), ...(random() < 0.6 ? [own('archive-boxes', [0.46, 0.02], { lean: 4 })] : []), ...(random() < 0.5 ? [own('archive-boxes', [0, 0], { up: 0.4, lean: 12 })] : [])],
};

/** Archives: shelves in rows, card catalogue, boxes and a table to read at. */
export const archives: FurnishTheme = {
  label: 'Archives',
  help: 'Rangées de rayonnages, meubles à fiches, boîtes, chariot et table de lecture',
  most: 100,
  dress: [surfaces(['linoleum', '#8a7a62'], ['plaster', '#d8cfba']), surfaces(['wood', '#a08560'], ['wallpaper', '#d6cdb6']), surfaces(['concrete', '#8f9290'], ['painted', '#c4cbbf'])],
  palettes: [
    { wood: '#8a6a4a', metal: '#5f7d6a', seat: '#6b3f3a', screen: '#e4e0d4' },
    { wood: '#6e5033', metal: '#7d8a92', seat: '#3d5a40', screen: '#d9dde0' },
    { wood: '#a67c52', metal: '#8a949c', seat: '#2f4858', screen: '#cfd4d6' },
    { wood: '#c8a878', metal: '#6f8796', seat: '#8a6a3c', screen: '#e4e0d4' },
  ],
  program: [
    { units: [mobile], count: (area, random) => (area >= 26 ? clamp(Math.floor(area / 40 + random()), 0, 2) : 0), stands: ['mobile-shelving'] },
    { units: [aisle], count: (area, random) => (area >= 20 ? clamp(Math.floor(area / 26 + random()), 0, 3) : 0), stands: [] },
    { units: [reading], count: (area, random) => (area >= 14 ? clamp(Math.floor(area / 50 + 0.7 * random() + 0.3), 0, 2) : 0), stands: ['table'] },
    { units: [against('bookcase', { tint: 'wood', garnish: FILLED }), against('binder-shelf', { tint: 'metal', garnish: FILLED }), against('card-catalog', { tint: 'wood', garnish: ['tidy', 'sparse'] }), row('filing-cabinet', 1, 4, { tint: 'metal' })], count: (area, random) => clamp(area / (5 + 3 * random()), 1, 8), stands: ['bookcase', 'binder-shelf', 'card-catalog', 'filing-cabinet'] },
    { units: [boxes, against('archive-cart'), aside('stacked-boxes', { lean: 4 }), against('office-safe', { tint: 'metal', garnish: ['tidy', 'none'] })], count: (area, random) => clamp(area / 11 + random(), 1, 5), stands: ['archive-boxes', 'archive-cart', 'stacked-boxes', 'office-safe'] },
    { units: [aside('stepladder'), aside('shredder'), aside('trash-bin'), aside('fire-extinguisher')], count: (area, random) => clamp(area / 18 + random(), 1, 3), stands: ['stepladder', 'shredder', 'trash-bin', 'fire-extinguisher'] },
    { units: [onWall('corkboard', 1.6), onWall('evacuation-plan', 1.55), onWall('pneumatic-station', 1.2), onWall('wall-calendar', 1.55)], count: (area, random) => clamp(area / 16 + random(), 1, 3), stands: ['corkboard', 'evacuation-plan', 'pneumatic-station', 'wall-calendar'] },
    { units: [clock], count: (_, random) => (random() < 0.6 ? 1 : 0), stands: ['clock'] },
  ],
};
