import { against, aside, clamp, clock, onWall, own, row, surfaces, type FurnishTheme, type FurnishUnit, type UnitPart } from './unit';

/** Two racks back to back: the aisles of a large store. */
const aisle: FurnishUnit = {
  place: 'middle', front: [[0, 1.1], [0, -1.1]],
  parts: () => [own('storage-rack', [0, 0.31], { tint: 'metal', garnish: ['tidy', 'sparse', 'messy'], arrangement: [0, 1, 2] }), own('storage-rack', [0, -0.31], { yaw: 2, tint: 'metal', garnish: ['tidy', 'sparse'], arrangement: [0, 1, 2] })],
};
const racks: readonly FurnishUnit[] = [
  against('storage-rack', { tint: 'metal', garnish: ['tidy', 'sparse', 'messy'], arrangement: [0, 1, 2] }),
  against('shelf', { tint: 'metal', garnish: ['tidy', 'sparse'], arrangement: [1] }),
  against('dry-store-shelf', { tint: 'metal', garnish: ['tidy', 'sparse'] }),
];
/** A loaded pallet, sometimes with the truck that brought it. */
const pallet: FurnishUnit = {
  place: 'middle', front: [[0, 0.9]],
  parts: random => [own('pallet', [0, 0], { tint: 'wood', lean: 6, garnish: ['tidy', 'sparse', 'tidy'], arrangement: [0, 1, 2, 3] }),
    ...(random() < 0.35 ? [own('hand-truck', [random() < 0.5 ? -1 : 1, 0], { lean: 15 })] : [])],
};
const barrels: FurnishUnit = {
  place: 'wall', corner: 0.6,
  parts: random => ([[0, 0], [0.54, 0.03], [0.26, 0.5]] as const).slice(0, 1 + Math.floor(random() * 3)).map((at): UnitPart => own('barrel', at, { tint: 'seat' })),
};
const crates: FurnishUnit = {
  place: 'wall', corner: 0.5,
  parts: random => [own('cargo-crate', [0, 0], { tint: 'wood' }), ...(random() < 0.6 ? [own('cargo-crate', [0.56, 0.02], { tint: 'wood' })] : []), ...(random() < 0.5 ? [own('cardboard-box', [0, 0], { up: 0.5, lean: 25 })] : [])],
};

/** Réserve: racks, pallets, crates and barrels. */
export const storage: FurnishTheme = {
  label: 'Réserve',
  help: 'Rayonnages garnis, palettes, caisses, fûts, diable et escabeau',
  most: 100,
  dress: ['storage', surfaces(['concrete', '#8c9296'], ['corrugated', '#9aa6ad'], ['panels']), surfaces(['resin', '#7d8589'], ['plaster', '#d3cfc4'], ['panels'])],
  palettes: [
    { wood: '#b08a5c', metal: '#8a949c', seat: '#2a6f97', screen: '#d9dde0' },
    { wood: '#9c7a4f', metal: '#c0632b', seat: '#3d5a40', screen: '#cfd4d6' },
    { wood: '#a67c52', metal: '#3d5a80', seat: '#c0392b', screen: '#d9dde0' },
    { wood: '#c8a878', metal: '#5a6066', seat: '#c9a227', screen: '#e4e0d4' },
  ],
  program: [
    { units: [aisle], count: (area, random) => (area >= 26 ? clamp(Math.floor(area / 28 + random()), 0, 3) : 0), stands: [] },
    { units: racks, count: (area, random) => clamp(area / (7 + 4 * random()), 1, 6), stands: ['storage-rack', 'shelf', 'dry-store-shelf'] },
    { units: [pallet], count: (area, random) => (area >= 12 ? clamp(area / 16 + random() - 0.3, 0, 4) : 0), stands: ['pallet'] },
    { units: [crates, barrels, aside('stacked-boxes', { lean: 4 })], count: (area, random) => clamp(area / 9 + random(), 1, 6), stands: ['cargo-crate', 'barrel', 'stacked-boxes'] },
    { units: [aside('hand-truck'), aside('stepladder'), aside('fire-extinguisher'), aside('trash-bin'), row('locker', 1, 1, { tint: 'metal' })], count: (area, random) => clamp(area / 14 + random(), 1, 4), stands: ['hand-truck', 'stepladder', 'fire-extinguisher', 'trash-bin', 'locker'] },
    { units: [onWall('planning-board', 1.6), onWall('evacuation-plan', 1.55), clock], count: (_, random) => 1 + Math.floor(random() * 2), stands: ['planning-board', 'evacuation-plan', 'clock'] },
  ],
};
