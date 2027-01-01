import { against, aside, clamp, clock, onWall, own, surfaces, type FurnishTheme, type FurnishUnit, type UnitPart } from './unit';

/** A bed, its head to the wall, with what stands at its side. */
const bed: FurnishUnit = {
  place: 'wall', corner: 0.2, front: [[-0.95, 0.3]],
  parts: random => [own('hospital-bed', [0, 0]), ...(random() < 0.7 ? [own('iv-stand', [0.9, -0.68], { lean: 40 })] : [own('nightstand', [0.76, -0.84], { tint: 'wood', garnish: ['tidy', 'sparse'] })])],
};
/** The doctor's desk, the patient's chair before it. */
const visit: FurnishUnit = {
  place: 'wall', front: [[0, 1.5]],
  parts: random => [own('desk', [0, 0], { tint: 'wood', garnish: ['tidy', 'sparse'], arrangement: [0, 1] }), own('office-chair', [0, 0.86], { yaw: 2, lean: 35, slack: 0.1, tint: 'seat' }),
    ...(random() < 0.6 ? [own('chair', [1.1, 0], { lean: 15, tint: 'seat' })] : [])],
};
const wheeled: FurnishUnit = { place: 'middle', front: [[0, 1]], parts: random => [random() < 0.5 ? own('wheelchair', [0, 0], { lean: 35, tint: 'seat' }) : own('treatment-cart', [0, 0], { lean: 20, garnish: ['tidy', 'sparse'] })] };
const waiting: FurnishUnit = { place: 'wall', front: [[0, 0.8]], parts: random => Array.from({ length: 2 + Math.floor(random() * 2) }, (_, k): UnitPart => own('chair', [k * 0.52, 0], { tint: 'seat' })) };

/** Infirmerie: beds, care and the pharmacy. */
export const infirmary: FurnishTheme = {
  label: 'Infirmerie',
  help: 'Lits et perfusions, bureau de consultation, pharmacie, chariot de soins, brancard',
  most: 100,
  dress: [surfaces(['linoleum', '#b9d0c8'], ['plaster', '#eef3f0']), surfaces(['tiles', '#e6ebee'], ['painted', '#cfe0e4']), surfaces(['linoleum', '#d8cdb8'], ['plaster', '#f0ebe0'])],
  palettes: [
    { wood: '#d8c8a0', metal: '#b9c0c6', seat: '#3d8a8a', screen: '#e8eef0' },
    { wood: '#c8b08a', metal: '#9fb0b8', seat: '#2a6f97', screen: '#e4e0d4' },
    { wood: '#e0dcd0', metal: '#8a949c', seat: '#5f7d6a', screen: '#d9dde0' },
    { wood: '#c8a878', metal: '#b9c0c6', seat: '#8c2f39', screen: '#e8eef0' },
  ],
  program: [
    { units: [bed], count: (area, random) => clamp(area / (12 + 5 * random()), 1, 5), stands: ['hospital-bed'] },
    { units: [visit], count: (area, random) => (area >= 14 && random() < 0.8 ? 1 : 0), stands: ['desk'] },
    { units: [against('medicine-cabinet'), against('hand-basin', {}, 0.2), against('filing-cabinet', { tint: 'metal' })], count: (area, random) => clamp(area / 12 + random(), 1, 4), stands: ['medicine-cabinet', 'hand-basin', 'filing-cabinet'] },
    { units: [wheeled, against('stretcher'), against('folding-screen')], count: (area, random) => clamp(area / 16 + random() - 0.2, 0, 4), stands: ['wheelchair', 'treatment-cart', 'stretcher', 'folding-screen'] },
    { units: [waiting], count: (area, random) => (area >= 20 && random() < 0.6 ? 1 : 0), stands: [] },
    { units: [aside('medical-waste-bin'), aside('medical-scale', {}, 0.3), aside('oxygen-cylinder'), aside('crutches'), aside('plant', { lean: 40 }, 0.85)], count: (area, random) => clamp(area / 11 + random(), 1, 5), stands: ['medical-waste-bin', 'medical-scale', 'oxygen-cylinder', 'crutches', 'plant'] },
    { units: [onWall('eye-chart', 1.55), onWall('xray-viewer', 1.6), onWall('defibrillator', 1.4), onWall('first-aid-cabinet', 1.5), onWall('towel-dispenser', 1.4)], count: (area, random) => clamp(area / 11 + random(), 1, 5), stands: ['eye-chart', 'xray-viewer', 'defibrillator', 'first-aid-cabinet', 'towel-dispenser'] },
    { units: [clock], count: (_, random) => (random() < 0.6 ? 1 : 0), stands: ['clock'] },
  ],
};
