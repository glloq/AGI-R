import { createClosedRoom } from '../../../src/content/room-builder';
import { type Room } from '../../../src/content/room';
import { roomSchema } from '../../../src/content/room-migrations';
import { behave, block, channel, clip, device, events, keys, lamp, link, part, toggle, type V3 } from './animation-scene-kit';

/**
 * Reference scenes of the animation workshop (docs/39, lot AN-14). Each one is plain room data
 * made with what the Studio offers to any author: clips, tracks, virtual cameras, the blocks
 * « animation », « état d’animation », « valeur d’animation » and « convoyeur ». No scene has code
 * of its own in the runtime.
 */
const strip = (id: string, label: string, position: V3, on: boolean, more: Record<string, unknown> = {}) =>
  device(id, label, position, [1.2, 0.06, 0.12], '#eaf6ff', { type: 'light', kind: 'point', style: 'strip', intensity: 2.4, range: 6, on, ...more });

/** Even working light for the scenes that are not about lighting. */
const daylight = { ambient: 0.7, ambientColor: '#e8f8ff', sun: true, key: { intensity: 0.9, color: '#fff1db', azimuth: -38.7, elevation: 51.3 } };

const range = (count: number) => Array.from({ length: count }, (_, index) => index);

/**
 * ANIM-01 — Industrial lighting: two real neon lights lit by a start-up sequence (one of them
 * faulty), decorative tubes and a chaser that only glow, a beacon with its emergency light, and a
 * marking that only the functional work light reveals.
 */
export function animationLightingRoom(): Room {
  const shell = createClosedRoom('anim-01-lighting', 'ANIM-01 · Éclairage industriel', { width: 8, depth: 6, height: 3 });
  const tubes = ['tube-1', 'tube-2', 'tube-3'];
  const chase = range(8).map(index => `chase-${index + 1}`);
  return roomSchema.parse({
    ...shell,
    spawn: [0, 0, 2],
    lighting: { ambient: 0.3, sun: false },
    entities: [
      ...shell.entities,
      strip('neon-a', 'Néon A (lumière réelle)', [-2, 2.9, 0], false),
      strip('neon-b', 'Néon B défectueux (lumière réelle)', [2, 2.9, 0], false),
      ...tubes.map((id, index) => part(id, `Tube décoratif ${index + 1}`, [-3 + index * 1.2, 2.5, -2.93], [1, 0.08, 0.06], '#dfefff')),
      device('work-light', 'Lampe de travail (fonctionnelle)', [-3, 2.2, -2.6], [0.3, 0.14, 0.3], '#fff2cf', { type: 'light', kind: 'point', style: 'wall', intensity: 3, range: 4, on: false }),
      device('consigne', 'Consigne révélée par la lampe de travail', [-3, 1.2, -2.93], [1.3, 0.5, 0.02], '#f4f1e8',
        { type: 'decal', facing: '+z', content: 'text', text: 'ISSUE DE SECOURS\nCODE 2 7 4', clue: true, reveal: 'light', light: 'work-light' }),
      device('cell', 'Cellule photoélectrique', [-1.9, 1.2, -2.9], [0.12, 0.12, 0.05], '#f2b632', { type: 'light-sensor', robotLamp: false }),
      lamp('cell-lamp', 'Voyant de la cellule', [-1.9, 1.6, -2.9]),
      ...chase.map((id, index) => part(id, `Voyant du chenillard ${index + 1}`, [0.3 + index * 0.36, 2, -2.93], [0.18, 0.18, 0.06], '#ffb347')),
      part('beacon-pole', 'Mât du gyrophare', [3.2, 0.5, -2.3], [0.12, 1, 0.12], '#3d4a52', true),
      part('beacon-head', 'Gyrophare', [3.2, 1.1, -2.3], [0.3, 0.2, 0.16], '#ff8a1e'),
      device('emergency-light', 'Éclairage de secours (lumière réelle)', [3.2, 1.5, -2.3], [0.2, 0.12, 0.2], '#ff3b30', { type: 'light', kind: 'point', style: 'bulb', intensity: 2.5, range: 5, on: false }),
      part('guide-1', 'Balise de secours ouest', [-3.9, 0.15, 1], [0.05, 0.1, 1.4], '#3ddc84'),
      part('guide-2', 'Balise de secours est', [3.9, 0.15, 1], [0.05, 0.1, 1.4], '#3ddc84'),
      toggle('power-switch', 'Mise sous tension', [-1.2, 0.5, 1.2]),
      toggle('alarm-switch', 'Alarme', [1.2, 0.5, 1.2], '#e0524c'),
      lamp('ready-lamp', 'Voyant « Éclairage prêt »', [-1.2, 0.9, 1.2]),
      block('power', 'Séquence d’allumage', [-0.2, 0.01, 2.8], { type: 'animation', clip: 'allumage' }),
      block('ready', 'Éclairage prêt', [0, 0.01, 2.8], { type: 'animation-state', clip: 'allumage', read: 'channel', channel: 'ready' }),
      block('alarm', 'Alarme en cours', [0.2, 0.01, 2.8], { type: 'animation', clip: 'alarme' }),
    ],
    links: [
      link('power-switch', 'power', 'start'), link('power-switch', 'power', 'enable'), link('ready', 'ready-lamp'),
      link('alarm-switch', 'alarm', 'start'), link('alarm-switch', 'alarm', 'enable'), link('cell', 'cell-lamp'),
    ],
    animations: { clips: [
      clip('allumage', 'Séquence d’allumage', 4, [
        keys('neon-a-on', 'neon-a', 'light.on', [[0, false], [0.6, true]], { group: 'Néons' }),
        // The starter hesitates, then the tube holds.
        keys('neon-a-start', 'neon-a', 'light.intensity', [[0.6, 0.2], [0.75, 1, 'step'], [0.9, 0.1, 'step'], [1.1, 1, 'step'], [1.3, 0.3, 'step'], [1.5, 1, 'step']], { group: 'Néons' }),
        keys('neon-b-on', 'neon-b', 'light.on', [[0, false], [1.6, true]], { group: 'Néons' }),
        keys('tubes', tubes, 'material.emission', [[0, 0], [0.3, 1.6, 'ease-out']], { stagger: { mode: 'fixed', step: 0.5 }, group: 'Décor' }),
        keys('work-on', 'work-light', 'light.on', [[0, false], [2.8, true]], { group: 'Fonctionnel' }),
        events('sons', [{ t: 0.6, do: 'sound', cue: 'lamp' }, { t: 1.6, do: 'sound', cue: 'lamp' }, { t: 2.8, do: 'sound', cue: 'click' }]),
        channel('pret', 'ready', 'boolean', [[0, false], [3.2, true]]),
      ], { folder: 'Éclairage', markers: [{ t: 0.6, label: 'Néon A' }, { t: 1.6, label: 'Néon B' }, { t: 2.8, label: 'Lampe de travail' }] }),
      clip('neon-panne', 'Néon défectueux', 8, [
        behave('panne', 'neon-b', 'light.intensity', 'neon', { fault: 0.35, low: 0.05, high: 1, seed: 4 }),
      ], { folder: 'Éclairage', loop: 'loop', autoplay: true }),
      clip('chenillard', 'Chenillard', 2.88, [
        // One lamp at a time: each target plays the same short flash, one step later than the previous one.
        keys('course', chase, 'material.emission', [[0, 0.05], [0.02, 2, 'step'], [0.36, 0.05, 'step']], { stagger: { mode: 'fixed', step: 0.36 } }),
      ], { folder: 'Éclairage', loop: 'loop', autoplay: true }),
      clip('alarme', 'Alarme et éclairage de secours', 2, [
        behave('gyro', 'beacon-head', 'transform.rotation', 'spin', { axis: 'y', speed: 360 }),
        behave('gyro-lueur', 'beacon-head', 'material.emission', 'pulse', { period: 0.5, low: 0.6, high: 2.5 }),
        keys('secours-on', 'emergency-light', 'light.on', [[0, true]]),
        behave('secours-pouls', 'emergency-light', 'light.intensity', 'pulse', { period: 1, low: 0.35, high: 1.2 }),
        behave('balises', ['guide-1', 'guide-2'], 'material.emission', 'pulse', { period: 2, low: 0.4, high: 1.8 }, { stagger: { mode: 'alternate', step: 1 } }),
      ], { folder: 'Sécurité', loop: 'loop' }),
    ] },
  });
}

/**
 * ANIM-02 — Conveyors. North: a decorative belt (scrolling texture, spinning rollers, boxes that
 * loop): picture only, nothing is carried. Middle: a functional belt that carries the crate and
 * the robot, with its speed, reverse, an automatic stop on the end plate and a barrier.
 */
export function animationConveyorRoom(): Room {
  const shell = createClosedRoom('anim-02-conveyor', 'ANIM-02 · Convoyeur', { width: 10, depth: 6, height: 2.6 });
  const rollers = range(4).map(index => `roller-${index + 1}`);
  return roomSchema.parse({
    ...shell,
    spawn: [0, 0, 2.3],
    lighting: daylight,
    entities: [
      ...shell.entities,
      part('deco-frame', 'Châssis du tapis décoratif', [-2.2, 0.17, -2.3], [3.8, 0.34, 0.6], '#4a555c', true),
      part('deco-belt', 'Tapis décoratif (texture défilante)', [-2.2, 0.39, -2.3], [4, 0.1, 0.7], '#3a3f44', true, { surface: { material: 'rubber-floor', scale: 0.5 } }),
      ...rollers.map((id, index) => part(id, `Rouleau ${index + 1}`, [-3.8 + index * 1.05, 0.39, -1.9], [0.12, 0.12, 0.1], '#aab4ba')),
      part('deco-box-1', 'Colis décoratif 1', [-3.9, 0.59, -2.3], [0.3, 0.3, 0.3], '#b58a55'),
      part('deco-box-2', 'Colis décoratif 2', [-3.9, 0.59, -2.3], [0.3, 0.3, 0.3], '#8fa3b0'),
      device('belt', 'Convoyeur fonctionnel', [-0.5, 0.03, 0.2], [5, 0.06, 1], '#2f3336', { type: 'conveyor', axis: 'x', speed: 0.8, acceleration: 0.8, on: false }, true),
      device('crate', 'Caisse', [-2.4, 0.31, 0.2], [0.5, 0.5, 0.5], '#996633', { type: 'push-block', weight: 5 }, true),
      device('end-plate', 'Plaque de fin de course', [2.45, 0.01, 0.2], [1.1, 0.02, 1.1], '#c9a23f', { type: 'weight-plate', threshold: 1 }),
      part('barrier', 'Barrière', [0.9, 0.95, 0.2], [0.12, 0.5, 1.1], '#e0524c', true),
      toggle('run-switch', 'Marche du convoyeur', [-3, 0.5, 1.8]),
      toggle('reverse-switch', 'Sens inverse', [-2, 0.5, 1.8], '#3a8fd8'),
      device('speed-selector', 'Vitesse du convoyeur', [-1, 0.6, 1.8], [0.3, 0.3, 0.12], '#c0392b', { type: 'selector', axis: 'z', labels: ['Lent', 'Normal', 'Rapide'] }),
      toggle('barrier-switch', 'Barrière', [0, 0.5, 1.8], '#e0524c'),
      lamp('running-lamp', 'Voyant « En marche »', [-3, 0.9, 1.8]),
      lamp('loaded-lamp', 'Voyant « Charge sur le tapis »', [1, 0.9, 1.8], '#f2b632'),
      lamp('arrived-lamp', 'Voyant « Arrivée »', [2, 0.9, 1.8]),
      device('speed', 'Vitesse en m/s', [3.6, 0.01, 2.8], [0.05, 0.02, 0.05], '#444444', { type: 'gear', axis: 'z', ratio: 0.4 }),
      block('not-arrived', 'Pas encore arrivée', [3.8, 0.01, 2.8], { type: 'not' }),
      block('running', 'Marche autorisée', [4, 0.01, 2.8], { type: 'and' }),
      block('barrier-ctrl', 'Barrière baissée', [4.2, 0.01, 2.8], { type: 'animation', clip: 'barriere', mode: 'follow' }),
    ],
    links: [
      link('speed-selector', 'speed'), link('speed', 'belt', 'speed'), link('reverse-switch', 'belt', 'reverse'),
      link('end-plate', 'not-arrived'), link('run-switch', 'running', 'a'), link('not-arrived', 'running', 'b'), link('running', 'belt'),
      link('running', 'running-lamp'), link('belt', 'loaded-lamp'), link('end-plate', 'arrived-lamp'), link('barrier-switch', 'barrier-ctrl', 'start'),
    ],
    animations: { clips: [
      clip('tapis-decor', 'Tapis décoratif', 6, [
        behave('bande', 'deco-belt', 'uv.offset', 'scroll', { u: 0.5, v: 0 }),
        behave('rouleaux', rollers, 'transform.rotation', 'spin', { axis: 'z', speed: -180 }),
        keys('colis-1', 'deco-box-1', 'motion.offset', [[0, [0, 0, 0]], [6, [3.4, 0, 0]]]),
        keys('colis-2', 'deco-box-2', 'motion.offset', [[0, [1.7, 0, 0]], [3, [3.4, 0, 0]], [3.02, [0, 0, 0], 'step'], [6, [1.7, 0, 0]]]),
      ], { folder: 'Décor', loop: 'loop', autoplay: true }),
      clip('barriere', 'Barrière', 1, [
        keys('descente', 'barrier', 'motion.offset', [[0, [0, 0, 0]], [1, [0, -0.5, 0], 'ease-in-out']]),
      ], { folder: 'Fonctionnel' }),
    ] },
  });
}

/**
 * ANIM-03 — Robotic cell: a low poly arm made of attached parts (turret, arm, forearm, claw:
 * each turns around its own pivot and carries the next ones), a pick-and-place cycle started by
 * the belt that brings the bin, with pause and speed from the signal graph.
 */
export function animationCellRoom(): Room {
  const shell = createClosedRoom('anim-03-cell', 'ANIM-03 · Cellule robotique', { width: 8, depth: 6, height: 2.8 });
  const steel = '#c9772e';
  return roomSchema.parse({
    ...shell,
    spawn: [0, 0, 2.2],
    lighting: daylight,
    entities: [
      ...shell.entities,
      device('belt', 'Convoyeur d’amenée', [-1.6, 0.03, -0.6], [3.6, 0.06, 0.9], '#2f3336', { type: 'conveyor', axis: 'x', speed: 0.6, acceleration: 1, on: false }, true),
      device('crate', 'Bac de pièces', [-3, 0.31, -0.6], [0.5, 0.5, 0.5], '#6f7a80', { type: 'push-block', weight: 5 }, true),
      device('pick-plate', 'Plaque de prise', [0.55, 0.01, -0.6], [1.1, 0.02, 1.1], '#c9a23f', { type: 'weight-plate', threshold: 1 }),
      part('arm-base', 'Socle du bras', [1.7, 0.15, -0.6], [0.5, 0.3, 0.5], '#3d4a52', true),
      part('arm-turret', 'Tourelle', [1.7, 0.4, -0.6], [0.36, 0.2, 0.36], '#4f5e68', false, { parent: 'arm-base' }),
      part('arm-upper', 'Bras', [1.7, 0.9, -0.6], [0.14, 0.8, 0.14], steel, false, { parent: 'arm-turret' }),
      part('arm-fore', 'Avant-bras', [1.7, 1.6, -0.6], [0.1, 0.6, 0.1], steel, false, { parent: 'arm-upper' }),
      part('arm-claw', 'Pince', [1.7, 1.95, -0.6], [0.24, 0.1, 0.24], '#2c343a', false, { parent: 'arm-fore' }),
      part('arm-part', 'Pièce tenue', [1.7, 2.07, -0.6], [0.16, 0.14, 0.16], '#3ddc84', false, { parent: 'arm-claw' }),
      part('drop-table', 'Table de dépose', [2.9, 0.22, -0.6], [0.6, 0.44, 0.6], '#7b6a55', true),
      part('part-placed', 'Pièce déposée', [2.85, 0.51, -0.6], [0.16, 0.14, 0.16], '#3ddc84'),
      toggle('belt-switch', 'Marche du convoyeur', [-2.4, 0.5, 1.6]),
      toggle('cycle-switch', 'Cycle manuel', [-1.2, 0.5, 1.6], '#3a8fd8'),
      toggle('pause-switch', 'Pause du bras', [0, 0.5, 1.6], '#e0524c'),
      device('speed-selector', 'Cadence du bras', [1.2, 0.6, 1.6], [0.3, 0.3, 0.12], '#c0392b', { type: 'selector', axis: 'z', labels: ['Normale', 'Rapide', 'Très rapide'] }),
      lamp('done-lamp', 'Voyant « Cycle terminé »', [2.4, 0.9, 1.6]),
      block('not-there', 'Bac pas encore en place', [3, 0.01, 2.8], { type: 'not' }),
      block('belt-run', 'Marche autorisée', [3.2, 0.01, 2.8], { type: 'and' }),
      block('cycle-start', 'Départ du cycle', [3.4, 0.01, 2.8], { type: 'or' }),
      device('cadence', 'Facteur de vitesse', [3.6, 0.01, 2.8], [0.05, 0.02, 0.05], '#444444', { type: 'gear', axis: 'z', ratio: 0.5, offset: 0.5 }),
      block('arm', 'Cycle du bras en cours', [3.8, 0.01, 2.8], { type: 'animation', clip: 'cycle' }),
      block('cycle-done', 'Cycle terminé', [3.6, 0.01, 2.6], { type: 'animation-state', clip: 'cycle', read: 'channel', channel: 'done' }),
    ],
    links: [
      link('pick-plate', 'not-there'), link('belt-switch', 'belt-run', 'a'), link('not-there', 'belt-run', 'b'), link('belt-run', 'belt'),
      link('pick-plate', 'cycle-start', 'a'), link('cycle-switch', 'cycle-start', 'b'), link('cycle-start', 'arm', 'start'),
      link('pause-switch', 'arm', 'pause'), link('speed-selector', 'cadence'), link('cadence', 'arm', 'speed'), link('cycle-done', 'done-lamp'),
    ],
    animations: { clips: [
      // Holds the two « part » props hidden until the cycle shows them (lower priority than the cycle).
      clip('repos', 'Pièces au repos', 0.1, [
        keys('cachees', ['arm-part', 'part-placed'], 'visible', [[0, false]]),
      ], { folder: 'Cellule', autoplay: true, priority: -1 }),
      clip('cycle', 'Cycle de prise et dépose', 8, [
        keys('tourelle', 'arm-turret', 'transform.rotation', [[0, [0, 0, 0]], [3.5, [0, 0, 0]], [5, [0, 180, 0], 'ease-in-out'], [6.6, [0, 180, 0]], [8, [0, 0, 0], 'ease-in-out']], { turn: 'raw', group: 'Bras' }),
        keys('bras', 'arm-upper', 'transform.rotation', [[0, [0, 0, 0]], [1.5, [0, 0, 50], 'ease-in-out'], [2.5, [0, 0, 50]], [3.5, [0, 0, 15], 'ease-in-out'], [5, [0, 0, 15]], [6, [0, 0, 50], 'ease-in-out'], [6.6, [0, 0, 50]], [8, [0, 0, 0], 'ease-in-out']],
          { pivot: [0, -0.4, 0], group: 'Bras' }),
        keys('avant-bras', 'arm-fore', 'transform.rotation', [[0, [0, 0, 0]], [1.5, [0, 0, 80], 'ease-in-out'], [2.5, [0, 0, 80]], [3.5, [0, 0, 40], 'ease-in-out'], [5, [0, 0, 40]], [6, [0, 0, 80], 'ease-in-out'], [6.6, [0, 0, 80]], [8, [0, 0, 0], 'ease-in-out']],
          { pivot: [0, -0.3, 0], group: 'Bras' }),
        keys('pince', 'arm-claw', 'transform.scale', [[0, [1, 1, 1]], [2, [1, 1, 1]], [2.3, [0.75, 1, 0.75]], [6.2, [0.75, 1, 0.75]], [6.5, [1, 1, 1]]], { group: 'Bras' }),
        keys('piece-tenue', 'arm-part', 'visible', [[0, false], [2.2, true, 'step'], [6.3, false, 'step']], { group: 'Pièce' }),
        keys('piece-posee', 'part-placed', 'visible', [[0, false], [6.3, true, 'step']], { group: 'Pièce' }),
        events('sons', [{ t: 2.2, do: 'sound', cue: 'click' }, { t: 6.3, do: 'sound', cue: 'thud' }]),
        channel('fin', 'done', 'boolean', [[0, false], [7.9, true]]),
      ], { folder: 'Cellule', markers: [{ t: 1.5, label: 'Approche' }, { t: 2.2, label: 'Prise' }, { t: 5, label: 'Transfert' }, { t: 6.3, label: 'Dépose' }] }),
    ] },
  });
}

/**
 * ANIM-04 — Industrial sequence: a start button launches a sequence that lights the hall, waits
 * for the guard to be closed (condition), runs the belt for a set time in a parallel clip, lowers
 * a press cylinder and opens the door. « Arrêt » pauses everything and resumes; « Remise à zéro »
 * interrupts and puts the line back.
 */
export function animationSequenceRoom(): Room {
  const shell = createClosedRoom('anim-04-sequence', 'ANIM-04 · Séquence industrielle', { width: 10, depth: 6, height: 2.8 });
  const steps = ['step-lamp-1', 'step-lamp-2', 'step-lamp-3', 'step-lamp-4'];
  return roomSchema.parse({
    ...shell,
    spawn: [0, 0, 2.3],
    lighting: { ambient: 0.55, sun: false },
    entities: [
      ...shell.entities,
      device('hall-light', 'Éclairage de la ligne', [0, 2.7, -0.4], [1.2, 0.06, 0.12], '#eaf6ff', { type: 'light', kind: 'point', style: 'strip', intensity: 2.6, range: 7, on: false }),
      device('belt', 'Convoyeur de la ligne', [-1.5, 0.03, -0.4], [5, 0.06, 1], '#2f3336', { type: 'conveyor', axis: 'x', speed: 0.6, acceleration: 1.2, on: false }, true),
      device('crate', 'Pièce à presser', [-3.5, 0.31, -0.4], [0.5, 0.5, 0.5], '#8fa3b0', { type: 'push-block', weight: 5 }, true),
      part('press-frame', 'Portique de la presse', [-0.6, 1.5, -1.15], [0.9, 0.2, 0.3], '#3d4a52', true),
      part('press', 'Vérin de la presse', [-0.6, 1.1, -0.4], [0.5, 0.6, 0.5], '#c9772e', true),
      part('sas-door', 'Porte de sortie', [4.2, 0.6, -2.4], [1, 1.2, 0.14], '#dd8050', true),
      part('beacon', 'Balise de cycle', [-4.2, 1.4, -2.6], [0.2, 0.2, 0.2], '#ff8a1e'),
      ...steps.map((id, index) => part(id, `Voyant d’étape ${index + 1}`, [1.2 + index * 0.4, 1.5, -2.93], [0.2, 0.2, 0.06], '#7ee0a1')),
      toggle('start-button', 'Départ cycle', [-2.4, 0.5, 1.6], '#3ddc84'),
      toggle('guard-switch', 'Carter fermé', [-1.2, 0.5, 1.6], '#3a8fd8'),
      toggle('stop-button', 'Arrêt (pause)', [0, 0.5, 1.6], '#e0524c'),
      toggle('reset-button', 'Remise à zéro', [1.2, 0.5, 1.6], '#b9b2a3'),
      lamp('waiting-lamp', 'Voyant « Attente du carter »', [-1.2, 0.9, 1.6], '#f2b632'),
      lamp('done-lamp', 'Voyant « Cycle terminé »', [2.4, 0.9, 1.6]),
      block('sequence', 'Séquence en cours', [3, 0.01, 2.8], { type: 'animation', clip: 'sequence' }),
      block('belt-ctrl', 'Tapis temporisé', [3.2, 0.01, 2.8], { type: 'animation', clip: 'tapis' }),
      block('signal-ctrl', 'Signalisation', [3.4, 0.01, 2.8], { type: 'animation', clip: 'signalisation' }),
      block('belt-run', 'Tapis demandé', [3.6, 0.01, 2.8], { type: 'animation-state', clip: 'tapis', read: 'channel', channel: 'run' }),
      block('not-stopped', 'Pas d’arrêt', [3.8, 0.01, 2.8], { type: 'not' }),
      block('belt-on', 'Tapis en marche', [4, 0.01, 2.8], { type: 'and' }),
      block('waiting', 'Séquence en attente', [3, 0.01, 2.6], { type: 'animation-state', clip: 'sequence', read: 'waiting' }),
      block('press-down', 'Presse en bas', [3.2, 0.01, 2.6], { type: 'animation-state', clip: 'sequence', read: 'channel', channel: 'press' }),
      block('sequence-done', 'Cycle terminé', [3.4, 0.01, 2.6], { type: 'animation-state', clip: 'sequence', read: 'channel', channel: 'done' }),
    ],
    links: [
      link('start-button', 'sequence', 'start'), link('stop-button', 'sequence', 'pause'), link('reset-button', 'sequence', 'stop'),
      link('stop-button', 'belt-ctrl', 'pause'), link('reset-button', 'belt-ctrl', 'stop'), link('reset-button', 'signal-ctrl', 'stop'),
      link('stop-button', 'not-stopped'), link('belt-run', 'belt-on', 'a'), link('not-stopped', 'belt-on', 'b'), link('belt-on', 'belt'),
      link('waiting', 'waiting-lamp'), link('sequence-done', 'done-lamp'),
    ],
    animations: { clips: [
      clip('sequence', 'Cycle de la ligne', 9, [
        keys('eclairage', 'hall-light', 'light.on', [[0, false], [0.4, true]], { group: 'Éclairage' }),
        keys('voyant-1', 'step-lamp-1', 'material.emission', [[0, 0], [0.4, 2, 'step']], { group: 'Voyants' }),
        keys('voyant-2', 'step-lamp-2', 'material.emission', [[0, 0], [1.2, 2, 'step']], { group: 'Voyants' }),
        keys('voyant-3', 'step-lamp-3', 'material.emission', [[0, 0], [3, 2, 'step']], { group: 'Voyants' }),
        keys('voyant-4', 'step-lamp-4', 'material.emission', [[0, 0], [8.5, 2, 'step']], { group: 'Voyants' }),
        events('etapes', [
          { t: 0.4, do: 'sound', cue: 'lamp' },
          // Condition: the guard must be closed before anything moves.
          { t: 1, do: 'wait', signal: 'guard-switch' },
          // Parallel: the belt runs for its own time and the beacon blinks while the sequence waits for the belt.
          { t: 1.2, do: 'play', clip: 'tapis' }, { t: 1.2, do: 'play', clip: 'signalisation' },
          { t: 1.4, do: 'wait-clip', clip: 'tapis' },
          { t: 3, do: 'sound', cue: 'lift' }, { t: 4, do: 'sound', cue: 'thud' },
          { t: 6.2, do: 'sound', cue: 'door-open' }, { t: 8.4, do: 'stop', clip: 'signalisation' }, { t: 8.5, do: 'sound', cue: 'success' },
        ]),
        keys('verin', 'press', 'motion.offset', [[0, [0, 0, 0]], [3, [0, 0, 0]], [4, [0, -0.2, 0], 'ease-in'], [4.8, [0, -0.2, 0]], [6, [0, 0, 0], 'ease-in-out']], { group: 'Mécanique' }),
        keys('porte', 'sas-door', 'motion.offset', [[0, [0, 0, 0]], [6.2, [0, 0, 0]], [8.2, [0, 1.3, 0], 'ease-in-out']], { group: 'Mécanique' }),
        channel('presse', 'press', 'boolean', [[0, false], [4, true], [4.8, false]]),
        channel('fin', 'done', 'boolean', [[0, false], [8.5, true]]),
      ], { folder: 'Ligne', markers: [{ t: 1, label: 'Carter ?' }, { t: 1.2, label: 'Tapis' }, { t: 3, label: 'Presse' }, { t: 6.2, label: 'Porte' }] }),
      clip('tapis', 'Tapis temporisé', 5.2, [
        channel('marche', 'run', 'boolean', [[0, true], [5, false]]),
      ], { folder: 'Ligne', end: 'reset' }),
      clip('signalisation', 'Balise de cycle', 1, [
        behave('balise', 'beacon', 'material.emission', 'blink', { period: 1, duty: 0.5, low: 0.1, high: 2.2 }),
      ], { folder: 'Ligne', loop: 'loop', end: 'reset' }),
    ] },
  });
}

/**
 * ANIM-05 — Cinematics. « Survol » is a camera-only cinematic (framings, a smooth camera move)
 * that the player may skip. « R-01 ouvre la porte » follows the robot, zooms on it, and makes it
 * act with its real capabilities: it turns its head, drives to the gate switch and presses it.
 * The player gets the camera and the controls back at the end of each.
 */
export function animationCinematicRoom(): Room {
  const shell = createClosedRoom('anim-05-cinematic', 'ANIM-05 · Cinématique', { width: 9, depth: 7, height: 2.8 });
  return roomSchema.parse({
    ...shell,
    spawn: [0, 0, 2.6],
    lighting: daylight,
    entities: [
      ...shell.entities,
      toggle('survol-switch', 'Survol de la salle (passable)', [-2, 0.5, 1.9], '#75d9af'),
      toggle('play-switch', 'R-01 ouvre la porte', [-1, 0.5, 1.9], '#3a8fd8'),
      toggle('gate-switch', 'Commande de la porte', [2.6, 0.5, -1.6], '#e0a23c'),
      device('gate', 'Porte', [0, 0.6, -3.42], [1.2, 1.2, 0.13], '#dd8050', { type: 'door', travel: [0, 1.25, 0] }, true),
      part('crate-a', 'Caisse', [-3, 0.3, -1.5], [0.6, 0.6, 0.6], '#996633', true),
      part('crate-b', 'Caisse', [-2.2, 0.25, -2.4], [0.5, 0.5, 0.5], '#8b6b4e', true),
      part('pillar', 'Pilier', [3.4, 1.4, 1], [0.4, 2.8, 0.4], '#6f7a80', true),
      part('sign', 'Enseigne', [0, 2, -3.42], [1.4, 0.3, 0.06], '#75d9af'),
      block('survol', 'Survol en cours', [3.8, 0.01, 3.3], { type: 'animation', clip: 'survol' }),
      block('visite', 'Cinématique en cours', [4, 0.01, 3.3], { type: 'animation', clip: 'visite' }),
    ],
    links: [link('survol-switch', 'survol', 'start'), link('play-switch', 'visite', 'start'), link('gate-switch', 'gate')],
    animations: {
      cameras: [
        { id: 'large', label: 'Plan large', position: [-3.6, 2.3, 3], target: [0.5, 0.5, -1], fov: 60 },
        { id: 'travelling-a', label: 'Travelling, départ', position: [-3.4, 1.2, 0.5], target: [0, 0.4, 1.5], fov: 50 },
        { id: 'travelling-b', label: 'Travelling, arrivée', position: [3.2, 1.2, 2.4], target: [0, 0.4, 1], fov: 50 },
        { id: 'suivi', label: 'Suivi du robot', position: [3.8, 1.6, 2.6], target: [0, 0.3, 0], follow: 'robot', fov: 45 },
        { id: 'zoom', label: 'Gros plan sur le robot', position: [3.8, 1.6, 2.6], target: [0, 0.3, 0], follow: 'robot', fov: 18 },
        { id: 'porte', label: 'La porte', position: [1.6, 1, -0.6], target: [0, 0.7, -3.4], follow: 'gate', fov: 50 },
      ],
      clips: [
        // Camera only: its end does not depend on the game, so the player may skip it.
        clip('survol', 'Survol de la salle', 8, [
          { id: 'cadrages', type: 'camera', path: 'smooth', shots: [
            { t: 0, camera: 'large' }, { t: 2.5, camera: 'travelling-a', ease: 'ease-in-out' }, { t: 5.5, camera: 'travelling-b', ease: 'ease-in-out' },
            { t: 7.5, camera: 'porte', ease: 'ease-in-out' },
          ] },
          keys('enseigne', 'sign', 'material.emission', [[0, 0], [5.5, 0], [7, 2, 'ease-out']]),
          events('sons', [{ t: 7, do: 'sound', cue: 'lamp' }]),
        ], { folder: 'Cinématiques', cinematic: { lock: 'all', skippable: true }, markers: [{ t: 2.5, label: 'Travelling' }, { t: 7.5, label: 'Porte' }] }),
        // R-01 acts with its real capabilities: what it reaches depends on the game, so this one cannot be skipped.
        clip('visite', 'R-01 ouvre la porte', 10, [
          { id: 'cadrages', type: 'camera', shots: [
            { t: 0, camera: 'suivi' }, { t: 5, camera: 'suivi' }, { t: 6.4, camera: 'zoom', ease: 'ease-in-out' }, { t: 7.6, camera: 'porte', ease: 'step' },
          ] },
          { id: 'robot', type: 'robot', actions: [
            { t: 0.3, do: 'look', yaw: 40, pitch: 10 }, { t: 1.1, do: 'look', yaw: -40, pitch: 10 }, { t: 1.9, do: 'look', yaw: 0, pitch: 0 },
            { t: 2.2, do: 'react', mood: 'surprise' },
            { t: 2.8, do: 'goto', to: [2.6, -1.1], timeout: 10 }, { t: 3, do: 'turn', heading: 0, timeout: 4 },
            { t: 6.5, do: 'lamp', on: true }, { t: 7.2, do: 'interact', entity: 'gate-switch' }, { t: 9, do: 'react', mood: 'victory' },
          ] },
          events('sons', [{ t: 7.3, do: 'sound', cue: 'unlock' }, { t: 9.2, do: 'sound', cue: 'success' }]),
        ], { folder: 'Cinématiques', cinematic: { lock: 'all' }, markers: [{ t: 2.8, label: 'Trajet' }, { t: 6.4, label: 'Zoom' }, { t: 7.2, label: 'Interrupteur' }] }),
      ],
    },
  });
}

/**
 * ANIM-07 — Time puzzle. The belt brings the crate onto a plate; the plate starts the power-up,
 * whose functional work light reveals the instruction; the dial of lamps then runs and must be
 * stopped on the lamp the instruction names, which powers the fixed projector; the photo of the
 * plan, taken by the robot and kept on the blank floppy, is then projected on the reader and
 * the exit opens. Every step is a generic block or track of the Studio.
 */
export function animationPuzzleRoom(): Room {
  const shell = createClosedRoom('anim-07-puzzle', 'ANIM-07 · Énigme temporelle', { width: 9, depth: 7, height: 2.8 });
  const dial = range(6).map(index => `dial-${index + 1}`);
  const EYE = 0.34;
  const STEP = 0.8;
  return roomSchema.parse({
    ...shell,
    spawn: [0, 0, 2.6],
    lighting: { ambient: 0.4, sun: false },
    entities: [
      ...shell.entities,
      device('belt', 'Convoyeur', [-2.3, 0.03, 1.6], [3, 0.06, 1], '#2f3336', { type: 'conveyor', axis: 'x', speed: 0.7, acceleration: 1, on: false }, true),
      device('crate', 'Caisse de fusibles', [-3.4, 0.31, 1.6], [0.5, 0.5, 0.5], '#996633', { type: 'push-block', weight: 5 }, true),
      device('crate-plate', 'Plaque d’alimentation', [-0.45, 0.01, 1.6], [1.1, 0.02, 1.1], '#c9a23f', { type: 'weight-plate', threshold: 1 }),
      toggle('belt-switch', 'Marche du convoyeur', [-2.3, 0.5, 2.5]),
      device('work-light', 'Lampe de travail', [-3, 2.2, -3.1], [0.3, 0.14, 0.3], '#fff2cf', { type: 'light', kind: 'point', style: 'wall', intensity: 3, range: 4.5, on: false }),
      part('tube-1', 'Tube décoratif', [-1, 2.5, -3.43], [1, 0.08, 0.06], '#dfefff'),
      part('tube-2', 'Tube décoratif', [1, 2.5, -3.43], [1, 0.08, 0.06], '#dfefff'),
      device('consigne', 'Consigne révélée par la lampe de travail', [-3, 1.4, -3.43], [1.5, 0.5, 0.02], '#f4f1e8',
        { type: 'decal', facing: '+z', content: 'text', text: 'ARRÊTER LE CADRAN\nSUR LE VOYANT 4', clue: true, reveal: 'light', light: 'work-light' }),
      device('photo-plate', 'Plan à photographier', [-3, 0.5, -3.4], [0.9, 0.6, 0.05], '#58c7d8', { type: 'photo-clue', code: 'cadence-plan' }, true),
      device('cell', 'Cellule photoélectrique', [-1.9, 1.4, -3.4], [0.12, 0.12, 0.05], '#f2b632', { type: 'light-sensor', robotLamp: false }),
      lamp('cell-lamp', 'Voyant « Sous tension »', [-1.9, 1.8, -3.4]),
      ...dial.map((id, index) => part(id, `Voyant ${index + 1} du cadran`, [-0.6 + index * 0.4, 1.4, -3.43], [0.22, 0.22, 0.06], '#ffb347')),
      toggle('stop-switch', 'Arrêt du cadran', [0.4, 0.5, -2.2], '#e0524c'),
      lamp('locked-lamp', 'Voyant « Cadran verrouillé »', [0.4, 0.9, -2.2]),
      part('stand', 'Pied du projecteur', [2.8, 0.11, -1.2], [0.22, 0.22, 0.22], '#3d4a52', true),
      device('slide', 'Projecteur à disquette', [2.8, EYE, -1.2], [0.3, 0.24, 0.34], '#c9a23f', { type: 'photo-projector', radians: 0, throwRatio: 1.5, controlled: true }, true),
      device('reader', 'Lecteur photo', [2.8, EYE, -2.6], [0.9, 0.6, 0.11], '#e7a25d', { type: 'photo-reader', code: 'cadence-plan' }, true),
      device('vierge', 'Disquette photo vierge', [1.4, 0.01, 1.4], [0.12, 0.02, 0.12], '#d83a3a', { type: 'item', disk: { kind: 'photo', label: 'VIERGE' } }),
      device('exit-door', 'Porte de sortie', [4.42, 0.6, 1], [0.13, 1.2, 1], '#dd8050', { type: 'door', travel: [0, 1.25, 0] }, true),
      block('not-there', 'Caisse pas encore arrivée', [3, 0.01, 3.3], { type: 'not' }),
      block('belt-run', 'Marche autorisée', [3.2, 0.01, 3.3], { type: 'and' }),
      block('power', 'Mise sous tension', [3.4, 0.01, 3.3], { type: 'animation', clip: 'mise-sous-tension' }),
      block('dial-ctrl', 'Cadran', [3.6, 0.01, 3.3], { type: 'animation', clip: 'cadran' }),
      block('position', 'Voyant allumé du cadran', [3.8, 0.01, 3.3], { type: 'animation-value', clip: 'cadran', read: 'channel', channel: 'position' }),
      block('on-four', 'Cadran sur le voyant 4', [4, 0.01, 3.3], { type: 'compare', mode: 'equal', value: 4 }),
      block('locked', 'Cadran arrêté sur le bon voyant', [3, 0.01, 3.1], { type: 'and' }),
      block('final', 'Ouverture', [3.2, 0.01, 3.1], { type: 'animation', clip: 'ouverture' }),
    ],
    links: [
      link('crate-plate', 'not-there'), link('belt-switch', 'belt-run', 'a'), link('not-there', 'belt-run', 'b'), link('belt-run', 'belt'),
      link('crate-plate', 'power', 'start'), link('cell', 'cell-lamp'),
      link('stop-switch', 'dial-ctrl', 'pause'), link('position', 'on-four'), link('stop-switch', 'locked', 'a'), link('on-four', 'locked', 'b'),
      link('locked', 'locked-lamp'), link('locked', 'slide'), link('reader', 'exit-door'), link('reader', 'final', 'start'),
    ],
    animations: { clips: [
      clip('mise-sous-tension', 'Mise sous tension', 3, [
        keys('tubes', ['tube-1', 'tube-2'], 'material.emission', [[0, 0], [0.2, 1.2, 'step'], [0.35, 0.1, 'step'], [0.6, 1.6, 'step']], { stagger: { mode: 'fixed', step: 0.5 } }),
        keys('lampe', 'work-light', 'light.on', [[0, false], [2, true]]),
        events('suite', [{ t: 0.2, do: 'sound', cue: 'lamp' }, { t: 2, do: 'sound', cue: 'click' }, { t: 2.5, do: 'play', clip: 'cadran' }]),
      ], { folder: 'Énigme' }),
      clip('cadran', 'Cadran', STEP * 6, [
        keys('course', dial, 'material.emission', [[0, 0.05], [0.02, 2.2, 'step'], [STEP, 0.05, 'step']], { stagger: { mode: 'fixed', step: STEP } }),
        // The signal changes with the lamps (0.02 s into each step), so a dial paused on a boundary shows what it reports.
        channel('position', 'position', 'number', [[0, 0], ...range(6).map(index => [index * STEP + 0.02, index + 1, 'step'] as const)]),
      ], { folder: 'Énigme', loop: 'loop' }),
      clip('ouverture', 'Ouverture', 2, [
        keys('vert', dial, 'material.color', [[0, '#ffb347'], [0.6, '#3ddc84', 'ease-out']]),
        keys('lueur', dial, 'material.emission', [[0, 0.5], [0.6, 2, 'ease-out']]),
        events('fin', [{ t: 0.1, do: 'sound', cue: 'success' }, { t: 0.4, do: 'react', mood: 'victory' }]),
      ], { folder: 'Énigme', priority: 2 }),
    ] },
  });
}
