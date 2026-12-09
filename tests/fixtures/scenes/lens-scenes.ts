import { createClosedRoom } from '../../../src/content/room-builder';
import type { Entity, Room } from '../../../src/content/room';
import { positionsOfDetents } from '../../../src/content/positions';

/**
 * Lab scenes of lot O3 (docs/27): lenses and curved mirrors. Lasers make the effects exact and
 * readable (concentration on a receiver with a threshold, deviation of an off-axis ray); the
 * cylindrical lens works on the photo projector. Each scene opens a door when it is solved.
 */

const dim = { ambient: 0.55, ambientColor: '#d8e8ff', sun: false, fill: { intensity: 0.32, color: '#fff1db', azimuth: 15, elevation: 35 } };
const HEIGHT = 0.5;

const part = (id: string, label: string, position: Entity['position'], size: Entity['size'], color: string, solid: boolean, mechanism?: Entity['mechanism']) =>
  ({ id, label, position, size, color, solid, ...(mechanism ? { mechanism } : {}) }) as Entity;

const room = (id: string, title: string, spawn: Entity['position'], entities: Entity[], links: readonly { from: string; to: string; input?: string }[]) => {
  const base = createClosedRoom(id, title, { width: 4, depth: 4, height: 2.4 });
  return { ...base, spawn, lighting: dim, entities: [...base.entities, ...entities], links: links as Room['links'] };
};

/** A laser on its stand, pointing north (−Z), switched on with its switch. */
const laser = (x: number, z: number): Entity[] => [
  part('laser', 'Émetteur laser', [x, HEIGHT, z], [0.1, 0.1, 0.16], '#b87944', false, { type: 'projector', radians: 0, range: 5, controlled: true }),
  part('laser-stand', 'Pied du laser', [x, (HEIGHT - 0.05) / 2, z], [0.08, HEIGHT - 0.05, 0.08], '#3d4a52', true),
  part('laser-switch', 'Interrupteur du laser', [x + 0.35, 0.3, z], [0.16, 0.12, 0.1], '#e1a555', false, { type: 'switch', initial: false }),
];
const lensPart = (id: string, label: string, z: number, mechanism: Extract<Entity['mechanism'], { type: 'lens' }>, x = 0) =>
  part(id, label, [x, HEIGHT, z], [0.3, 0.3, 0.04], '#9fd6e8', false, mechanism);
const receiver = (id: string, label: string, position: Entity['position'], threshold?: number) =>
  part(id, label, position, [0.12, 0.12, 0.08], '#76da9b', false, { type: 'receiver', ...(threshold !== undefined ? { threshold } : {}) });
const lamp = (id: string, position: Entity['position']) => part(id, 'Voyant', position, [0.1, 0.1, 0.1], '#a6f0c4', false, { type: 'lamp' });
const door = (x: number) => part('door', 'Porte', [x, 0.45, -1.85], [0.8, 0.9, 0.13], '#dd8050', true, { type: 'door', travel: [0, 0.95, 0] });
const lever = (id: string, label: string, position: Entity['position'], detents: number[]) =>
  part(id, label, position, [0.16, 0.24, 0.12], '#3a8fd8', false, { type: 'lever', axis: 'x', detents });

/**
 * Converging lens, focus: the receiver wants the beam concentrated 8 times. Turn the lens face to
 * the beam (lever): its focus (0.6 m) falls on the receiver.
 */
export const lensConvergentRoom = () => room('lens-convergent-lab', 'Lentille convergente', [0.6, 0, 1.2], [
  ...laser(0, 1.3),
  lensPart('lens', 'Lentille convergente (f = 0,6 m)', -0.3, { type: 'lens', axis: 'y', focal: 0.6, form: 'spherical', power: 'horizontal', transmission: 0.95, positions: positionsOfDetents([-1.5708, 0]) }),
  lever('lever', 'Levier de la lentille', [0.6, 0.3, 0.4], [-1.5708, 0]),
  receiver('receiver', 'Détecteur (concentration × 8)', [0, HEIGHT, -0.9], 8),
  lamp('indicator', [0, 0.65, -0.9]),
  door(-1.2),
], [{ from: 'laser-switch', to: 'laser' }, { from: 'lever', to: 'lens' }, { from: 'receiver', to: 'indicator' }, { from: 'receiver', to: 'door' }]);

/**
 * Diverging lens: the laser passes 8 cm off its axis and is sent away from it (slope h / f):
 * moved with the lever (the lens turns), it reaches the receiver standing aside.
 */
export const lensDivergentRoom = () => room('lens-divergent-lab', 'Lentille divergente', [0.6, 0, 1.2], [
  ...laser(0.08, 1.3),
  lensPart('lens', 'Lentille divergente (f = −0,4 m)', 0, { type: 'lens', axis: 'y', focal: -0.4, form: 'spherical', power: 'horizontal', transmission: 0.95, positions: positionsOfDetents([-1.5708, 0]) }),
  lever('lever', 'Levier de la lentille', [0.6, 0.3, 0.4], [-1.5708, 0]),
  receiver('receiver', 'Détecteur latéral', [0.38, HEIGHT, -1.4]),
  receiver('straight', 'Détecteur dans l’axe (sans lentille)', [0.08, HEIGHT, -1.6]),
  lamp('indicator', [0.38, 0.65, -1.4]),
  door(-1.2),
], [{ from: 'laser-switch', to: 'laser' }, { from: 'lever', to: 'lens' }, { from: 'receiver', to: 'indicator' }, { from: 'receiver', to: 'door' }]);

/**
 * Cylindrical lens and the photo: two side sensors see the projector only once the picture is
 * stretched across; a middle sensor above must stay dark (widening the whole picture with
 * Page↑ lights it too). The indicator: left AND right AND NOT top (a bay, no door).
 */
export const lensCylinderRoom = () => {
  const sensor = (id: string, label: string, position: Entity['position']) =>
    part(id, label, position, [0.16, 0.16, 0.05], '#f2b632', false, { type: 'light-sensor', robotLamp: false, projector: true });
  return room('lens-cylinder-lab', 'Lentille cylindrique', [0, 0, 1.0], [
    part('screen', 'Écran', [0, 0.9, -1.85], [2.0, 1.8, 0.05], '#d8dde0', true),
    // On the axis of the robot's eye (0,34 m), like the projector.
    part('lens', 'Lentille cylindrique divergente (axe horizontal)', [0, 0.34, 0.4], [0.36, 0.3, 0.04], '#9fd6e8', false, { type: 'lens', axis: 'y', focal: -0.25, form: 'cylindrical', power: 'horizontal', transmission: 0.95, positions: positionsOfDetents([-1.5708, 0]) }),
    part('lens-stand', 'Pied de la lentille', [0, 0.09, 0.4], [0.06, 0.18, 0.06], '#3d4a52', true),
    lever('lever', 'Levier de la lentille', [0.6, 0.3, 0.6], [-1.5708, 0]),
    sensor('left', 'Capteur gauche', [-1.65, 0.34, -1.8]),
    sensor('right', 'Capteur droit', [1.65, 0.34, -1.8]),
    sensor('top', 'Capteur haut (doit rester sombre)', [0, 1.7, -1.8]),
    part('both', 'ET', [-1.6, 0.05, 1.6], [0.1, 0.1, 0.1], '#486572', false, { type: 'and' }),
    part('dark-top', 'NON haut', [-1.4, 0.05, 1.6], [0.1, 0.1, 0.1], '#486572', false, { type: 'not' }),
    part('solved', 'ET final', [-1.2, 0.05, 1.6], [0.1, 0.1, 0.1], '#486572', false, { type: 'and' }),
    lamp('indicator', [0, 1.95, -1.8]),
  ], [
    { from: 'lever', to: 'lens' },
    { from: 'left', to: 'both', input: 'a' }, { from: 'right', to: 'both', input: 'b' },
    { from: 'top', to: 'dark-top' },
    { from: 'both', to: 'solved', input: 'a' }, { from: 'dark-top', to: 'solved', input: 'b' },
    { from: 'solved', to: 'indicator' },
  ]);
};

/**
 * Concave mirror: turned by its lever, it sends the laser back 0.6 rad aside, focused at R/2 =
 * 0.6 m: the receiver there wants a concentration of 8 (a plane mirror would not do).
 */
export const mirrorConcaveRoom = () => {
  const focus: Entity['position'] = [-0.6 * Math.sin(0.6), HEIGHT, -1.2 + 0.6 * Math.cos(0.6)];
  return room('mirror-concave-lab', 'Miroir concave', [0.7, 0, 1.2], [
    ...laser(0, 1.3),
    part('mirror', 'Miroir concave (R = 1,2 m)', [0, HEIGHT, -1.2], [0.4, 0.4, 0.06], '#9fd6e8', false, { type: 'mirror', axis: 'y', curvature: 1.2, positions: positionsOfDetents([-0.6, -0.3, 0]) }),
    lever('lever', 'Levier du miroir', [0.6, 0.3, 0.4], [-0.6, -0.3, 0]),
    receiver('receiver', 'Détecteur au foyer (× 8)', focus.map(value => Number(value.toFixed(3))) as Entity['position'], 8),
    lamp('indicator', [focus[0], 0.65, focus[2]]),
    door(1.2),
  ], [{ from: 'laser-switch', to: 'laser' }, { from: 'lever', to: 'mirror' }, { from: 'receiver', to: 'indicator' }, { from: 'receiver', to: 'door' }]);
};

/**
 * Convex mirror: the laser hits it 10 cm west of its centre; the curved face sends it farther
 * aside than a plane mirror at the same angles could: the receiver to the west lights up.
 */
export const mirrorConvexRoom = () => room('mirror-convex-lab', 'Miroir convexe', [0.7, 0, 1.2], [
  ...laser(-0.1, 1.3),
  part('mirror', 'Miroir convexe (R = −0,6 m)', [0, HEIGHT, -1.2], [0.4, 0.4, 0.06], '#9fd6e8', false, { type: 'mirror', axis: 'y', curvature: -0.6, positions: positionsOfDetents([-0.3, 0, 0.3]) }),
  lever('lever', 'Levier du miroir', [0.6, 0.3, 0.4], [-0.3, 0, 0.3]),
  receiver('receiver', 'Détecteur sur le côté', [-1.22, HEIGHT, -0.36]),
  lamp('indicator', [-1.22, 0.65, -0.36]),
  door(1.2),
], [{ from: 'laser-switch', to: 'laser' }, { from: 'lever', to: 'mirror' }, { from: 'receiver', to: 'indicator' }, { from: 'receiver', to: 'door' }]);

/**
 * Two lenses: alone, the first one (f = 0,3 m) spreads the beam after its focus; the second one
 * (same focal, 0,6 m further, turned into place with its lever) makes it parallel again, and the
 * far receiver gets a beam as narrow as the source's.
 */
export const lensCombinationRoom = () => room('lens-combination-lab', 'Deux lentilles', [0.6, 0, 1.2], [
  ...laser(0, 1.3),
  lensPart('first', 'Lentille 1 (f = 0,3 m)', 0.6, { type: 'lens', axis: 'y', focal: 0.3, form: 'spherical', power: 'horizontal', transmission: 0.95 }),
  lensPart('second', 'Lentille 2 (f = 0,3 m)', 0, { type: 'lens', axis: 'y', focal: 0.3, form: 'spherical', power: 'horizontal', transmission: 0.95, positions: positionsOfDetents([-1.5708, 0]) }),
  lever('lever', 'Levier de la lentille 2', [0.6, 0.3, 0.3], [-1.5708, 0]),
  receiver('receiver', 'Détecteur lointain (× 0,8)', [0, HEIGHT, -1.6], 0.8),
  lamp('indicator', [0, 0.65, -1.6]),
  door(-1.2),
], [{ from: 'laser-switch', to: 'laser' }, { from: 'lever', to: 'second' }, { from: 'receiver', to: 'indicator' }, { from: 'receiver', to: 'door' }]);

/**
 * O5 — Beam splitter: turned to 45° with its lever, it sends half of the laser east to receiver
 * B and lets the other half through to receiver A: both at once open the door.
 */
export const beamSplitterRoom = () => room('beam-splitter-lab', 'Séparateur de faisceau', [0.6, 0, 1.2], [
  ...laser(0, 1.3),
  part('splitter', 'Séparateur (moitié réfléchie)', [0, HEIGHT, 0], [0.3, 0.3, 0.03], '#bfe3f0', false, { type: 'splitter', axis: 'y', reflect: 0.5, positions: positionsOfDetents([0, 0.7854]) }),
  lever('lever', 'Levier du séparateur', [0.6, 0.3, 0.6], [0, 0.7854]),
  receiver('receiver-a', 'Détecteur A (tout droit)', [0, HEIGHT, -1.2]),
  receiver('receiver-b', 'Détecteur B (réfléchi)', [1.2, HEIGHT, 0]),
  part('both', 'ET', [-1.6, 0.05, 1.6], [0.1, 0.1, 0.1], '#486572', false, { type: 'and' }),
  lamp('indicator', [-1.2, 0.65, -1.7]),
  door(-1.2),
], [
  { from: 'laser-switch', to: 'laser' }, { from: 'lever', to: 'splitter' },
  { from: 'receiver-a', to: 'both', input: 'a' }, { from: 'receiver-b', to: 'both', input: 'b' },
  { from: 'both', to: 'indicator' }, { from: 'both', to: 'door' },
]);

/** Where a colour of the prism lands, 1,4 m past it (turned by `angle` around the vertical). */
const prismSpot = (angle: number): Entity['position'] => [Number((-1.4 * Math.sin(angle)).toFixed(3)), HEIGHT, Number((-1.4 * Math.cos(angle)).toFixed(3))];

/**
 * O5 — Prism: it turns the laser and spreads its colours (red less, blue more). Set upright with
 * its lever, the fan of colours is horizontal: the red and blue receivers light up together.
 */
export const opticalPrismRoom = () => room('optical-prism-lab', 'Prisme', [0.6, 0, 1.2], [
  ...laser(0, 1.3),
  part('prism', 'Prisme (déviation 0,35 rad, dispersion 0,12)', [0, HEIGHT, 0], [0.2, 0.25, 0.2], '#bfe3f0', false, { type: 'prism', axis: 'x', deviation: 0.35, dispersion: 0.12, positions: positionsOfDetents([-0.5, 0]) }),
  lever('lever', 'Levier du prisme', [0.6, 0.3, 0.6], [-0.5, 0]),
  receiver('red', 'Détecteur rouge', prismSpot(0.23), undefined),
  receiver('blue', 'Détecteur bleu', prismSpot(0.47), undefined),
  part('both', 'ET', [-1.6, 0.05, 1.6], [0.1, 0.1, 0.1], '#486572', false, { type: 'and' }),
  lamp('indicator', [1.2, 0.65, -1.7]),
  door(1.2),
].map(entity => entity.id === 'red' || entity.id === 'blue'
  ? { ...entity, size: [0.08, 0.08, 0.08], mechanism: { type: 'receiver', spectrum: entity.id } } as Entity : entity), [
  { from: 'laser-switch', to: 'laser' }, { from: 'lever', to: 'prism' },
  { from: 'red', to: 'both', input: 'a' }, { from: 'blue', to: 'both', input: 'b' },
  { from: 'both', to: 'indicator' }, { from: 'both', to: 'door' },
]);

/**
 * O6 — Optical bench: on the table, a laser shoots east through a lens riding a carriage on a
 * graduated rail (crank, four detents), then a gimbal mirror (two levers: turn and tilt) sends it
 * up to a receiver on a shelf that wants a concentrated beam. Two carriage detents focus it.
 */
export const opticalBenchRoom = () => {
  const beam = 0.95;
  const yaw = -2.19;
  const tilt = 0.518;
  return room('optical-bench-lab', 'Banc optique', [0, 0, 1.5], [
    { ...part('table', 'Table optique', [0, 0.4, 0], [1.4, 0.8, 0.9], '#2c343a', true), model: 'optical-table' } as Entity,
    { ...part('rail', 'Rail gradué', [-0.2, 0.82, 0], [1.2, 0.04, 0.1], '#6c7a83', false), model: 'optical-rail' } as Entity,
    part('laser', 'Émetteur laser', [-0.75, beam, 0], [0.16, 0.1, 0.1], '#b87944', false, { type: 'projector', radians: 1.5708, range: 5, controlled: true }),
    part('laser-switch', 'Interrupteur du laser', [-0.65, 0.3, 0.75], [0.16, 0.12, 0.1], '#e1a555', false, { type: 'switch', initial: false }),
    { ...part('carriage', 'Chariot de la lentille', [-0.5, 0.88, 0], [0.14, 0.08, 0.14], '#3a8fd8', false, { type: 'slider', travel: [0.6, 0, 0], blocksLight: false, positions: { start: 0, step: 100 * (Math.PI / 2) / 4.7124 } }), model: 'optical-carriage' } as Entity,
    { ...part('lens', 'Lentille montée (f = 0,8 m)', [-0.5, beam, 0], [0.2, 0.2, 0.03], '#9fd6e8', false, { type: 'lens', axis: 'y', focal: 0.8, form: 'spherical', power: 'horizontal', transmission: 0.95, positions: { start: 1.5708 * 180 / Math.PI, step: 0 } }), mount: 'carriage' } as Entity,
    // The lens faces the beam: without a control, a part rests at its first position (90°).
    part('lens-mount', 'Monture de la lentille (90°)', [-0.5, 0.05, 0.6], [0.08, 0.08, 0.08], '#486572', false, { type: 'gear', axis: 'y', ratio: 1, offset: 0 }),
    part('crank', 'Manivelle du chariot', [-0.25, 0.3, 0.8], [0.16, 0.16, 0.16], '#e1a555', false, { type: 'crank', axis: 'z', stops: 4 }),
    part('mirror', 'Miroir à cardan', [0.4, beam, 0], [0.22, 0.22, 0.03], '#9fd6e8', false, { type: 'mirror', axis: 'y', gimbal: true, positions: positionsOfDetents([-2.6, yaw, -1.8]), tiltPositions: positionsOfDetents([0, tilt]) }),
    part('yaw', 'Levier du cardan (tourner)', [0.3, 0.3, 0.8], [0.16, 0.24, 0.12], '#3a8fd8', false, { type: 'lever', axis: 'x', detents: [-2.6, yaw, -1.8] }),
    part('tilt', 'Levier du cardan (incliner)', [0.75, 0.3, 0.8], [0.16, 0.24, 0.12], '#3a8fd8', false, { type: 'lever', axis: 'x', detents: [0, tilt] }),
    part('shelf', 'Étagère', [0.4, 1.2, -0.45], [0.4, 0.04, 0.2], '#536a76', true),
    receiver('receiver', 'Détecteur sur l’étagère (× 8)', [0.4, 1.3, -0.357], 8),
    lamp('indicator', [0.6, 1.3, -0.4]),
    door(-1.2),
  ], [
    { from: 'laser-switch', to: 'laser' }, { from: 'crank', to: 'carriage' },
    { from: 'yaw', to: 'mirror' }, { from: 'tilt', to: 'mirror', input: 'tilt' },
    { from: 'receiver', to: 'indicator' }, { from: 'receiver', to: 'door' },
  ]);
};
