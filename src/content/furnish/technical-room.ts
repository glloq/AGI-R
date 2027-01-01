import { against, aside, clamp, onWall, own, row, surfaces, type FurnishTheme, type FurnishUnit, type UnitPart } from './unit';

/** Server racks side by side in the room, reached from both sides. */
const bays: FurnishUnit = {
  place: 'middle', front: [[0, 1], [0, -0.9]],
  parts: random => { const count = 2 + Math.floor(random() * 3); return Array.from({ length: count }, (_, k): UnitPart => own('server-rack', [(k - (count - 1) / 2) * 0.62, 0], { tint: 'metal' })); },
};
/** A tank and the pump that empties it. */
const water: FurnishUnit = {
  place: 'wall', corner: 0.6, front: [[0, 0.9]],
  parts: random => { const side = random() < 0.5 ? -1 : 1; return [own('tank', [0, 0], { tint: 'screen' }), own('pump', [side * 0.76, -0.1]), ...(random() < 0.5 ? [own('motorized-valve', [side * 1.32, -0.12])] : [])]; },
};
/** Power: the transformer or the generator, its switch on the wall. */
const power: FurnishUnit = {
  place: 'wall', front: [[0, 0.75]],
  parts: random => [own(random() < 0.5 ? 'transformer' : 'generator', [0, 0], { tint: 'seat' }), own('disconnect-switch', [0, 0], { wall: 1.55 })],
};

/** Salle technique: power, servers, pumps and air. */
export const technicalRoom: FurnishTheme = {
  label: 'Salle technique',
  help: 'Baies, batteries, transformateur, citerne et pompe, ventilation, tableaux électriques',
  most: 100,
  dress: ['technical', surfaces(['resin', '#8d979c'], ['perforated', '#9aa3a8'], ['panels', '#8d979c']), surfaces(['concrete', '#767d80'], ['board-concrete'], ['panels'])],
  palettes: [
    { wood: '#8a6a4a', metal: '#2c343a', seat: '#5e6f3a', screen: '#7d8a8f' },
    { wood: '#8a6a4a', metal: '#4a5a66', seat: '#c9a227', screen: '#8a949c' },
    { wood: '#8a6a4a', metal: '#3d4a52', seat: '#3d5a80', screen: '#b9c0c6' },
    { wood: '#8a6a4a', metal: '#5a6066', seat: '#c0632b', screen: '#6f8796' },
  ],
  program: [
    { units: [bays], count: (area, random) => (area >= 22 ? clamp(Math.floor(area / 26 + random()), 0, 3) : 0), stands: [] },
    { units: [power, water, row('server-rack', 1, 3, { tint: 'metal' })], count: (area, random) => clamp(area / (8 + 3 * random()), 1, 6), stands: ['transformer', 'generator', 'tank'] },
    { units: [against('hydraulic-unit'), against('compressor', { tint: 'seat' }), against('centrifugal-fan', { tint: 'screen' }), against('water-chiller'), against('battery-rack', { tint: 'metal', garnish: ['tidy', 'sparse'] }), row('ups-unit', 1, 2)], count: (area, random) => clamp(area / 9 + random(), 1, 6), stands: ['hydraulic-unit', 'compressor', 'centrifugal-fan', 'water-chiller', 'battery-rack', 'ups-unit'] },
    { units: [against('control-console', { tint: 'screen' }), against('diagnostic-station')], count: (area, random) => (area >= 10 && random() < 0.7 ? 1 : 0), stands: ['control-console', 'diagnostic-station'] },
    { units: [aside('fire-extinguisher'), aside('cable-reel'), aside('stepladder'), aside('barrel', { tint: 'seat' })], count: (area, random) => clamp(area / 14 + random(), 1, 4), stands: ['fire-extinguisher', 'cable-reel', 'stepladder', 'barrel'] },
    { units: [onWall('breaker-panel', 1.5), onWall('electric-meter', 1.5), onWall('junction-box', 1.7), onWall('patch-panel', 1.5), onWall('fire-alarm-panel', 1.5), onWall('danger-sign', 1.65), onWall('pressure-gauge', 1.5)], count: (area, random) => clamp(area / 6 + 1.5 * random(), 2, 8), stands: ['breaker-panel', 'electric-meter', 'junction-box', 'patch-panel', 'fire-alarm-panel', 'danger-sign', 'pressure-gauge'] },
  ],
};
