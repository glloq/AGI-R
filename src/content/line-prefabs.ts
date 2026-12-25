import { usualFittings } from './fitting-usual';
import type { Prefab } from './prefabs';
import type { Entity } from './room';

/*
 * Production lines ready to lay (lots USINE-1 and USINE-3, docs/161, docs/172): belts whose top is
 * at 50 cm, along x, and the machines astride them. To lengthen, to copy, to take a machine out of.
 */

/** A machine comes with its points, ready to be plugged. */
const part = (made: Record<string, unknown>) => { const entity = made as unknown as Entity; return { ...entity, ...usualFittings(entity, entity.fittings) } as Entity; };
const belt = (id: string, label: string, position: Entity['position'], size: Entity['size'], axis: 'x' | 'z', speed: number) =>
  part({ id, label, position, size, color: '#59636a', solid: true, model: 'conveyor', mechanism: { type: 'conveyor', axis, speed } });
const exit = (id: string, label: string, position: Entity['position']) => part({ id, label, position, size: [0.6, 0.8, 0.8], color: '#4cd9ff', solid: false, mechanism: { type: 'part-exit' } });
const RED = '#ff3424';
const switched = (from: string, ...to: string[]) => to.map(id => ({ from, to: id, input: 'in' as const }));

export const linePrefabs: Readonly<Record<string, Prefab>> = {
  // The shortest line that works.
  'part-line': {
    label: 'Petite ligne de production',
    entities: [
      belt('belt', 'Convoyeur', [0, 0.4, 0], [4.6, 0.2, 0.6], 'x', 0.5),
      part({ id: 'source', label: 'Arrivée de pièces', position: [-1.7, 2, 0], size: [0.7, 1.2, 0.7], color: '#5b8bb0', solid: false, model: 'part-chute',
        mechanism: { type: 'part-source', shape: 'cone', colors: ['#ff3424', '#f2c230', '#4cd9ff'], count: 6, every: 5, size: 0.24 } }),
      part({ id: 'press', label: 'Presse à cubes', position: [0.2, 1.15, 0], size: [1.4, 2.3, 1.4], color: '#d0492f', solid: true, model: 'cube-press', mechanism: { type: 'part-station', seconds: 2, shape: 'cube' } }),
      exit('exit', 'Enlèvement des pièces', [2, 0.8, 0]),
    ],
  },
  // Two belts end to end and an arm that hands the pieces from one to the other.
  'transfer-line': {
    label: 'Deux tapis et un bras',
    entities: [
      belt('first', 'Tapis d’arrivée', [-3, 0.4, 0], [4.2, 0.2, 0.6], 'x', 0.5),
      belt('second', 'Tapis de départ', [3, 0.4, 0], [4.2, 0.2, 0.6], 'x', 0.5),
      part({ id: 'source', label: 'Arrivée des cubes', position: [-4.7, 2, 0], size: [0.7, 1.2, 0.7], color: '#5b8bb0', solid: false, model: 'part-chute',
        mechanism: { type: 'part-source', shape: 'cube', colors: ['#4cd9ff', '#f2c230', RED], count: 8, every: 4, size: 0.24 } }),
      part({ id: 'rounder', label: 'Arrondisseuse', position: [-3.8, 0.9, 0], size: [1, 1.8, 1.1], color: '#a8574a', solid: true, model: 'part-rounder', mechanism: { type: 'part-station', seconds: 3, shape: 'cylinder' } }),
      part({ id: 'polish', label: 'Polissage', position: [-2.7, 0.7, 0], size: [1.2, 1.4, 1], color: '#8a7fb5', solid: true, model: 'polish-tunnel', mechanism: { type: 'part-station', seconds: 2.5, passage: 'through' } }),
      part({ id: 'arm', label: 'Bras de transfert', position: [0, 0.65, 0], size: [0.6, 1.3, 0.6], color: '#e8792b', solid: true, model: 'stacker-arm', mechanism: { type: 'part-arm', onto: ['second'], seconds: 2.6, reach: 1.6, columns: 1, rows: 1, layers: 1 }, fittings: [{ kind: 'cabinet', side: 'front' }] }),
      part({ id: 'wash', label: 'Lavage', position: [2.9, 0.7, 0], size: [1.2, 1.4, 1], color: '#7cc4d8', solid: true, model: 'wash-tunnel', mechanism: { type: 'part-station', seconds: 2.5, passage: 'through' } }),
      part({ id: 'assembler', label: 'Poste d’assemblage', position: [4.15, 0.85, 0], size: [0.9, 1.7, 1.1], color: '#4a9c9a', solid: true, model: 'part-assembler', mechanism: { type: 'part-station', seconds: 3, mark: 'cap' } }),
      exit('exit', 'Enlèvement des pièces', [4.75, 0.8, 0]),
      part({ id: 'start', label: 'Marche de la ligne', position: [-1.5, 0.42, 0.45], size: [0.16, 0.16, 0.08], color: '#35c46a', solid: false, mechanism: { type: 'switch', initial: true } }),
    ],
    links: switched('start', 'first', 'second', 'source', 'rounder', 'polish', 'arm', 'wash', 'assembler'),
  },
  // A check that finds one bad piece in three, and a pusher that takes them off: a cube goes on only if it is good.
  // Cubes made on the spot: moulded, cooled, checked.
  'mold-line': {
    label: 'Mouler et contrôler',
    entities: [
      belt('belt', 'Convoyeur', [0, 0.4, 0], [6.6, 0.2, 0.6], 'x', 0.5),
      part({ id: 'molder', label: 'Presse à injecter', position: [-2.2, 0.95, 0], size: [1.9, 1.9, 1.1], color: '#3a8f7d', solid: true, model: 'cube-molder',
        mechanism: { type: 'part-source', shape: 'cube', colors: ['#4cd9ff', '#f2c230', '#5be36b'], count: 10, every: 5, size: 0.24 } }),
      part({ id: 'cooler', label: 'Tunnel de refroidissement', position: [0.1, 0.75, 0], size: [2, 1.5, 1.14], color: '#4f8fc0', solid: true, model: 'cool-tunnel', mechanism: { type: 'part-station', seconds: 3, passage: 'through' } }),
      part({ id: 'check', label: 'Portique de contrôle', position: [1.8, 0.65, 0], size: [0.3, 1.3, 1], color: '#4cd9ff', solid: true, model: 'check-gantry', mechanism: { type: 'part-station', seconds: 1, passage: 'through' } }),
      exit('exit', 'Enlèvement des cubes', [2.9, 0.8, 0]),
      part({ id: 'start', label: 'Marche de la ligne', position: [-1, 0.42, 0.45], size: [0.16, 0.16, 0.08], color: '#35c46a', solid: false, mechanism: { type: 'switch', initial: true } }),
    ],
    links: switched('start', 'belt', 'molder', 'cooler', 'check'),
  },
  // Whatever comes in climbs, falls into the grinder, and leaves as cubes: one load at a time in the press.
  'recycle-line': {
    label: 'Broyer et presser',
    entities: [
      belt('belt', 'Tapis d’arrivée', [-4.95, 0.4, 0], [1.3, 0.2, 0.6], 'x', 0.6),
      part({ id: 'climb', label: 'Montée', position: [-2.65, 1.45, 0], size: [3.3, 1.9, 0.6], color: '#59636a', solid: false, model: 'conveyor', shape: 'ramp', slope: '+x', mechanism: { type: 'conveyor', axis: 'x', speed: 0.6, legs: 0.5, lead: 'belt' } }),
      part({ id: 'high', label: 'Tapis du haut', position: [-0.625, 2.35, 0], size: [0.75, 0.1, 0.6], color: '#59636a', solid: true, model: 'conveyor', mechanism: { type: 'conveyor', axis: 'x', speed: 0.6, legs: 2.3, lead: 'belt' } }),
      part({ id: 'out', label: 'Tapis de sortie', position: [2, 0.4, 0], size: [5.2, 0.2, 0.6], color: '#59636a', solid: true, model: 'conveyor', mechanism: { type: 'conveyor', axis: 'x', speed: 0.6, lead: 'belt' } }),
      part({ id: 'source', label: 'Arrivée des déchets', position: [-5.1, 2, 0], size: [0.7, 1.2, 0.7], color: '#5b8bb0', solid: false, model: 'part-chute',
        mechanism: { type: 'part-source', shape: 'cone', colors: ['#4cd9ff', '#f2c230', RED, '#5be36b'], count: 10, every: 3.5, size: 0.24 } }),
      part({ id: 'grinder', label: 'Broyeur', position: [0, 1.15, 0], size: [1.4, 2.3, 1.4], color: '#8d9a5b', solid: true, model: 'part-grinder', mechanism: { type: 'part-station', seconds: 2.4, passage: 'top', shape: 'granules' } }),
      part({ id: 'stopper', label: 'Vérin stoppeur', position: [1.6, 0.55, 0], size: [0.5, 1.1, 1], color: '#5b8bb0', solid: true, model: 'part-gate', mechanism: { type: 'part-station', seconds: 0.6, feeds: 'press' } }),
      part({ id: 'press', label: 'Presse à cubes', position: [2.65, 1.15, 0], size: [1.4, 2.3, 1.4], color: '#d0492f', solid: true, model: 'cube-press', mechanism: { type: 'part-station', seconds: 2.4, shape: 'cube' } }),
      exit('exit', 'Enlèvement des cubes', [4.3, 0.8, 0]),
      part({ id: 'start', label: 'Marche de la ligne', position: [-4.4, 0.42, 0.45], size: [0.16, 0.16, 0.08], color: '#35c46a', solid: false, mechanism: { type: 'switch', initial: true } }),
    ],
    links: switched('start', 'belt', 'source', 'grinder', 'press'),
  },
  // One cube makes two halves, then two halves make a cube again.
  'saw-line': {
    label: 'Scier et souder',
    entities: [
      belt('belt', 'Convoyeur', [0, 0.4, 0], [7, 0.2, 0.6], 'x', 0.5),
      part({ id: 'source', label: 'Arrivée des cubes', position: [-3, 2, 0], size: [0.7, 1.2, 0.7], color: '#5b8bb0', solid: false, model: 'part-chute',
        mechanism: { type: 'part-source', shape: 'cube', colors: ['#4cd9ff', '#5be36b', '#f2c230'], count: 14, every: 8, size: 0.24 } }),
      part({ id: 'saw', label: 'Scie à cubes', position: [-1.4, 0.85, 0], size: [1, 1.7, 1.1], color: '#3f7fa8', solid: true, model: 'cube-saw', mechanism: { type: 'part-station', seconds: 3, shape: 'prism', spread: 2 } }),
      part({ id: 'welder', label: 'Poste de soudure', position: [1.3, 0.8, 0], size: [1.2, 1.6, 1.2], color: '#e8792b', solid: true, model: 'part-welder', mechanism: { type: 'part-station', seconds: 2, shape: 'cube', gather: 2, mark: 'weld' } }),
      exit('exit', 'Enlèvement des cubes', [3.1, 0.8, 0]),
      part({ id: 'start', label: 'Marche de la ligne', position: [-0.1, 0.42, 0.45], size: [0.16, 0.16, 0.08], color: '#35c46a', solid: false, mechanism: { type: 'switch', initial: true } }),
    ],
    links: switched('start', 'belt', 'source', 'saw', 'welder'),
  },
  // Balls pressed into cubes, then stamped: they leave as dice.
  'dice-line': {
    label: 'Fabrique de dés',
    entities: [
      belt('belt', 'Convoyeur', [0, 0.4, 0], [6.4, 0.2, 0.6], 'x', 0.5),
      part({ id: 'source', label: 'Arrivée des billes', position: [-2.7, 2, 0], size: [0.7, 1.2, 0.7], color: '#5b8bb0', solid: false, model: 'part-chute',
        mechanism: { type: 'part-source', shape: 'icosphere', colors: ['#f4f1e6', RED, '#f2c230'], count: 8, every: 4.5, size: 0.24 } }),
      part({ id: 'press', label: 'Presse à cubes', position: [-1, 1.15, 0], size: [1.4, 2.3, 1.4], color: '#d0492f', solid: true, model: 'cube-press', mechanism: { type: 'part-station', seconds: 2, shape: 'cube' } }),
      part({ id: 'stamper', label: 'Marqueuse de dés', position: [1.1, 0.85, 0], size: [1, 1.7, 1.1], color: '#b8475c', solid: true, model: 'dice-stamper', mechanism: { type: 'part-station', seconds: 2.4, mark: 'pips' } }),
      exit('exit', 'Enlèvement des dés', [2.8, 0.8, 0]),
      part({ id: 'start', label: 'Marche de la ligne', position: [0.1, 0.42, 0.45], size: [0.16, 0.16, 0.08], color: '#35c46a', solid: false, mechanism: { type: 'switch', initial: true } }),
    ],
    links: switched('start', 'belt', 'source', 'press', 'stamper'),
  },
  'check-line': {
    label: 'Contrôle et rebuts',
    entities: [
      belt('belt', 'Convoyeur', [0, 0.4, 0], [6.4, 0.2, 0.6], 'x', 0.5),
      belt('side', 'Tapis des rebuts', [1.2, 0.4, -1.3], [0.6, 0.2, 2], 'z', -0.5),
      part({ id: 'source', label: 'Arrivée des cubes', position: [-2.7, 2, 0], size: [0.7, 1.2, 0.7], color: '#5b8bb0', solid: false, model: 'part-chute',
        mechanism: { type: 'part-source', shape: 'cube', colors: ['#4cd9ff', '#f2c230', '#5be36b'], count: 10, every: 4, size: 0.24 } }),
      part({ id: 'scale', label: 'Balance de contrôle', position: [-0.8, 0.75, 0], size: [0.8, 1.5, 1], color: '#7cc4d8', solid: true, model: 'part-scale', mechanism: { type: 'part-station', seconds: 1.5, reject: 3 } }),
      part({ id: 'pusher', label: 'Pousseur des rebuts', position: [1.2, 0.55, 0], size: [0.6, 1.1, 1.2], color: '#f2c230', solid: true, model: 'part-pusher', mechanism: { type: 'part-station', seconds: 1, passage: 'push', partMark: 'reject' } }),
      exit('exit', 'Enlèvement des bonnes pièces', [2.8, 0.8, 0]),
      part({ id: 'waste', label: 'Enlèvement des rebuts', position: [1.2, 0.8, -2.15], size: [0.8, 0.8, 0.5], color: '#4cd9ff', solid: false, mechanism: { type: 'part-exit' } }),
      part({ id: 'start', label: 'Marche de la ligne', position: [0.2, 0.42, 0.45], size: [0.16, 0.16, 0.08], color: '#35c46a', solid: false, mechanism: { type: 'switch', initial: true } }),
    ],
    links: switched('start', 'belt', 'side', 'source', 'scale', 'pusher'),
  },
  // The start of a line: cartons opened, and what was in them worked piece by piece.
  'unpack-line': {
    label: 'Déballer et assembler',
    entities: [
      belt('belt', 'Convoyeur', [0, 0.4, 0], [7.4, 0.2, 0.6], 'x', 0.6),
      part({ id: 'source', label: 'Arrivée des cartons', position: [-3.2, 2, 0], size: [0.7, 1.2, 0.7], color: '#5b8bb0', solid: false, model: 'part-chute',
        mechanism: { type: 'part-source', shape: 'cube', colors: ['#c79a5e'], count: 18, every: 12, size: 0.24 } }),
      part({ id: 'opener', label: 'Déballeuse', position: [-1.6, 0.95, 0], size: [1.2, 1.9, 1.2], color: '#7d8f4e', solid: true, model: 'carton-opener', mechanism: { type: 'part-station', seconds: 3, shape: 'cube', color: '#4cd9ff', spread: 4 } }),
      part({ id: 'assembler', label: 'Poste d’assemblage', position: [1.2, 0.85, 0], size: [0.9, 1.7, 1.1], color: '#4a9c9a', solid: true, model: 'part-assembler', mechanism: { type: 'part-station', seconds: 2.4, mark: 'cap' } }),
      exit('exit', 'Enlèvement des pièces', [3.3, 0.8, 0]),
      part({ id: 'start', label: 'Marche de la ligne', position: [-0.4, 0.42, 0.45], size: [0.16, 0.16, 0.08], color: '#35c46a', solid: false, mechanism: { type: 'switch', initial: true } }),
    ],
    links: switched('start', 'belt', 'source', 'opener', 'assembler'),
  },
  // The end of a line: cubes by eight on a vehicle that takes them away and comes back by itself.
  'pallet-line': {
    label: 'Palettisation et AGV',
    entities: [
      belt('belt', 'Convoyeur', [-2.6, 0.4, 0], [4.2, 0.2, 0.6], 'x', 0.5),
      part({ id: 'source', label: 'Arrivée des cubes', position: [-4.3, 2, 0], size: [0.7, 1.2, 0.7], color: '#5b8bb0', solid: false, model: 'part-chute',
        mechanism: { type: 'part-source', shape: 'cube', colors: ['#4cd9ff', '#f2c230', '#5be36b'], count: 24, every: 6, size: 0.24 } }),
      part({ id: 'gantry', label: 'Portique de contrôle', position: [-2.4, 0.65, 0], size: [0.3, 1.3, 1], color: '#5b8bb0', solid: true, model: 'check-gantry', mechanism: { type: 'part-station', seconds: 1, passage: 'through' } }),
      part({ id: 'arm', label: 'Bras de palettisation', position: [0.3, 0.65, 0], size: [0.6, 1.3, 0.6], color: '#e8792b', solid: true, model: 'stacker-arm', mechanism: { type: 'part-arm', onto: ['agv'], seconds: 2.6, reach: 1.6, columns: 2, rows: 2, layers: 2 } }),
      part({ id: 'wrapper', label: 'Filmeuse', position: [3.2, 0.95, 2.6], size: [1.4, 1.9, 1.7], color: '#6b7fb0', solid: true, model: 'pallet-wrapper', mechanism: { type: 'part-station', seconds: 5, passage: 'wrap', mark: 'film' } }),
      // Full, it goes, waits for its film, is unloaded and comes back under the arm.
      part({ id: 'agv', label: 'AGV porte-palette', position: [1.6, 0.15, 1.2], size: [0.9, 0.3, 0.9], color: '#e8792b', solid: true, model: 'pallet-agv',
        route: { points: [[0, 0, -1.2], [0, 0, 1.4], [1.6, 0, 1.4], [4, 0, 1.4], [0, 0, 1.4]], mode: 'cycle', closed: true, speed: 1, dwell: 0, legs: [{ wait: 1, on: 'full' }, { wait: 0 }, { wait: 0.5, on: 'wrapper' }, { wait: 2 }, { wait: 0 }] } }),
      part({ id: 'full', label: 'AGV plein sous le bras', position: [1.6, 0.8, 0], size: [1.2, 1.4, 1.2], color: '#4cd9ff', solid: false, mechanism: { type: 'zone', vehicle: 'full' } }),
      part({ id: 'exit', label: 'Déchargement de l’AGV', position: [5.6, 0.8, 2.6], size: [1.2, 1.4, 1.2], color: '#4cd9ff', solid: false, mechanism: { type: 'part-exit' } }),
      part({ id: 'start', label: 'Marche de la ligne', position: [-1.2, 0.42, 0.45], size: [0.16, 0.16, 0.08], color: '#35c46a', solid: false, mechanism: { type: 'switch', initial: true } }),
    ],
    links: switched('start', 'belt', 'source', 'gantry', 'arm'),
  },
  // Cubes drilled, marked, sorted by colour, then labelled, packed and strapped; the red ones leave by the side.
  'pack-line': {
    label: 'Ligne de tri et d’emballage',
    entities: [
      belt('belt', 'Convoyeur', [0.6, 0.4, 0], [11, 0.2, 0.6], 'x', 0.6),
      belt('side', 'Tapis des pièces écartées', [-0.5, 0.4, -1.35], [0.6, 0.2, 2.1], 'z', -0.6),
      part({ id: 'source', label: 'Arrivée des cubes', position: [-4.5, 2, 0], size: [0.7, 1.2, 0.7], color: '#5b8bb0', solid: false, model: 'part-chute',
        mechanism: { type: 'part-source', shape: 'cube', colors: ['#4cd9ff', '#f2c230', RED], count: 10, every: 4, size: 0.24 } }),
      part({ id: 'drill', label: 'Perceuse', position: [-3.2, 0.9, 0], size: [0.9, 1.8, 1.1], color: '#4f8f6b', solid: true, model: 'part-drill', mechanism: { type: 'part-station', seconds: 2, mark: 'hole' }, fittings: [{ kind: 'cabinet' }] }),
      part({ id: 'laser', label: 'Marqueur laser', position: [-1.8, 0.8, 0], size: [1, 1.6, 1], color: '#e8eef0', solid: true, model: 'laser-marker', mechanism: { type: 'part-station', seconds: 2.5, mark: 'engraving' } }),
      part({ id: 'pusher', label: 'Pousseur des cubes rouges', position: [-0.5, 0.55, 0], size: [0.6, 1.1, 1.2], color: '#f2c230', solid: true, model: 'part-pusher', mechanism: { type: 'part-station', seconds: 1, passage: 'push', partColor: RED } }),
      part({ id: 'labeller', label: 'Étiqueteuse', position: [0.8, 0.75, 0], size: [0.9, 1.5, 1], color: '#5b8bb0', solid: true, model: 'part-labeller', mechanism: { type: 'part-station', seconds: 2, passage: 'through', mark: 'label' } }),
      part({ id: 'packer', label: 'Mise en carton', position: [2.4, 0.95, 0], size: [1.4, 1.9, 1.2], color: '#d98a3a', solid: true, model: 'carton-packer', mechanism: { type: 'part-station', seconds: 3, shape: 'cube', color: '#c79a5e', gather: 3 } }),
      part({ id: 'strapper', label: 'Cercleuse', position: [3.75, 0.85, 0], size: [1, 1.7, 1.2], color: '#3f7f86', solid: true, model: 'carton-strapper', mechanism: { type: 'part-station', seconds: 2.5, mark: 'strap' } }),
      part({ id: 'sensor', label: 'Capteur de sortie', position: [4.6, 0.65, 0], size: [0.16, 0.5, 0.8], color: '#f2c230', solid: false, castShadow: false, model: 'part-sensor', mechanism: { type: 'zone', part: 'any' } }),
      part({ id: 'lamp', label: 'Voyant « carton prêt »', position: [4.6, 0.93, 0.36], size: [0.09, 0.05, 0.09], color: '#35c46a', solid: false, model: 'panel-lamp', mechanism: { type: 'lamp' } }),
      part({ id: 'count', label: 'Compteur de cartons', position: [2.4, 2.08, 0], size: [0.66, 0.36, 0.12], color: '#59636a', solid: false, model: 'count-display', mechanism: { type: 'count', min: 0, max: 999, wrap: true } }),
      exit('exit', 'Enlèvement des cartons', [5.75, 0.8, 0]),
      part({ id: 'waste', label: 'Enlèvement des pièces écartées', position: [-0.5, 0.8, -2.15], size: [0.8, 0.8, 0.5], color: '#4cd9ff', solid: false, mechanism: { type: 'part-exit' } }),
      part({ id: 'start', label: 'Marche de la ligne', position: [-3.9, 0.42, 0.45], size: [0.16, 0.16, 0.08], color: '#35c46a', solid: false, mechanism: { type: 'switch', initial: true } }),
    ],
    links: [...switched('start', 'belt', 'side', 'source', 'drill', 'laser', 'pusher', 'labeller', 'packer', 'strapper'), { from: 'sensor', to: 'lamp' }, { from: 'sensor', to: 'count', input: 'up' }],
  },
};
