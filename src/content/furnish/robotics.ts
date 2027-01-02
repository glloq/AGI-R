import { against, aside, clamp, clock, onWall, own, row, surfaces, type FurnishTheme, type FurnishUnit, type UnitPart } from './unit';

const LIVED = ['tidy', 'messy', 'sparse'] as const;
/** A bench where a robot is being repaired (or its cards), the crate of its parts beside it now and then. */
const repair: FurnishUnit = {
  place: 'wall', front: [[0, 1.3]],
  parts: random => [own('workbench', [0, 0], { tint: 'wood', garnish: LIVED, arrangement: [2, 2, 1] }), own('lab-stool', [0, 0.64], { slack: 0.15, lean: 40, tint: 'seat' }),
    ...(random() < 0.5 ? [own('robot-parts-bin', [random() < 0.5 ? -0.9 : 0.9, -0.1], { lean: 8 })] : [])],
};
/** An arm behind its fence, and the cabinet that drives it. */
const cell: FurnishUnit = {
  place: 'middle', front: [[0, 1.75]],
  parts: random => [own('robot-arm', [0, 0], { tint: 'seat' }), own('safety-fence', [-0.63, 0.85]), own('safety-fence', [0.63, 0.85]), own('robot-controller', [random() < 0.5 ? -1 : 1, 0], { tint: 'metal' })],
};
/** What is being tried on the floor: a robot and what looks at it. */
const trial: FurnishUnit = {
  place: 'middle', front: [[0, 1]],
  parts: random => [random() < 0.5 ? own('quadruped', [0, 0], { lean: 40 }) : own('agv', [0, 0], { lean: 20 }),
    random() < 0.5 ? own('calibration-target', [0, -1.1], { lean: 10 }) : own('lidar-scanner', [0, -1.1], { lean: 20 })],
};
const crates: FurnishUnit = {
  place: 'wall', corner: 0.6,
  parts: random => [own('robot-crate', [0, 0], { tint: 'wood' }), ...(random() < 0.5 ? [own('robot-crate', [0.64, 0.02], { tint: 'wood' })] : []), ...(random() < 0.4 ? [own('robot-head', [0, 0], { up: 0.5, lean: 30 })] as UnitPart[] : [])],
};

/** Robotique: repair benches, an arm in its cell, trials and spare parts. */
export const robotics: FurnishTheme = {
  label: 'Robotique',
  help: 'Établis de réparation, bras et sa barrière, robots à l’essai, casiers, pièces détachées',
  most: 100,
  dress: [surfaces(['resin', '#8a949c'], ['panels', '#d3d8da'], ['panels']), surfaces(['linoleum', '#b4bcc0'], ['plaster', '#dfe3e6']), surfaces(['concrete', '#8c9296'], ['perforated', '#b0b8bc'], ['panels'])],
  palettes: [
    { wood: '#a67c52', metal: '#4a5a66', seat: '#d9682b', screen: '#d9dde0' },
    { wood: '#c8b08a', metal: '#6f8796', seat: '#c9a227', screen: '#cfd4d6' },
    { wood: '#8a6a4a', metal: '#2f4858', seat: '#c0392b', screen: '#e8eef0' },
    { wood: '#d8d4c8', metal: '#5a6066', seat: '#2a6f97', screen: '#d9dde0' },
  ],
  program: [
    { units: [cell], count: (area, random) => (area >= 24 ? clamp(Math.floor(area / 45 + random()), 0, 2) : 0), stands: ['robot-arm'] },
    { units: [repair], count: (area, random) => clamp(area / (11 + 5 * random()), 1, 4), stands: ['workbench'] },
    { units: [trial], count: (area, random) => (area >= 18 ? clamp(Math.floor(area / 32 + random()), 0, 2) : 0), stands: ['quadruped', 'agv'] },
    { units: [against('robot-lockers', { garnish: ['tidy', 'sparse'] }), against('shelf', { tint: 'metal', garnish: ['tidy', 'sparse'], arrangement: [0, 1] }), against('diagnostic-station'), against('ai-compute-rack')], count: (area, random) => clamp(area / 10 + random(), 1, 5), stands: ['robot-lockers', 'shelf', 'diagnostic-station', 'ai-compute-rack'] },
    { units: [crates, row('robot-parts-bin', 1, 2), against('charging-dock'), aside('agv-dock')], count: (area, random) => clamp(area / 12 + random(), 1, 4), stands: ['robot-crate', 'robot-parts-bin', 'charging-dock', 'agv-dock'] },
    { units: [aside('cable-reel'), aside('fire-extinguisher'), aside('trash-bin'), aside('wreck-headless', { lean: 30 }), aside('wreck-crushed', { lean: 30 }), aside('vision-camera')], count: (area, random) => clamp(area / 14 + random(), 1, 4), stands: ['cable-reel', 'fire-extinguisher', 'trash-bin', 'wreck-headless', 'wreck-crushed', 'vision-camera'] },
    { units: [onWall('tool-pegboard', 1.6), onWall('whiteboard', 1.62, { tint: 'screen' }), onWall('industrial-socket', 1.2), onWall('planning-board', 1.6)], count: (area, random) => clamp(area / 14 + random(), 1, 4), stands: ['tool-pegboard', 'whiteboard', 'industrial-socket', 'planning-board'] },
    { units: [clock], count: (_, random) => (random() < 0.5 ? 1 : 0), stands: ['clock'] },
  ],
};
