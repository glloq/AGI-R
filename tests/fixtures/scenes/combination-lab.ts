import { createClosedRoom } from '../../../src/content/room-builder';
import { type Room } from '../../../src/content/room';
import { roomSchema } from '../../../src/content/room-migrations';

/**
 * Gates of more than two inputs and the comparison of two numbers (docs/43, lot AT-12, schema
 * v32). West: three switches feed three gates at once — two of the three light a lamp (« au
 * moins 2 »), exactly one lights another (« une seule »), all three open the door (« toutes »).
 * East: a step button against a threshold that a switch moves from 2 to 3 — the lamp lights
 * when the button gives at least as much as the threshold (a comparator fed two numbers).
 * Every logic block is backstage: the atelier « Automatiser » is where the wiring is read.
 */
export function combinationsRoom(): Room {
  const shell = createClosedRoom('combination-lab', 'Combiner et comparer', { width: 7, depth: 5, height: 2.5 });
  const part = (id: string, label: string, position: [number, number, number], size: [number, number, number], color: string, mechanism: unknown, solid = false) =>
    ({ id, label, position, size, color, solid, mechanism });
  const block = (id: string, label: string, x: number, mechanism: unknown) =>
    ({ ...part(id, label, [x, 0.065, 1.9], [0.15, 0.13, 0.15], '#445566', mechanism), backstage: true });
  const lamp = (id: string, label: string, position: [number, number, number], color: string) => part(id, label, position, [0.16, 0.14, 0.16], color, { type: 'lamp' });
  const flip = (id: string, label: string, x: number, color: string) => part(id, label, [x, 0.5, 0.4], [0.2, 0.2, 0.2], color, { type: 'switch', initial: false });
  const three = (to: string) => ['switch-a', 'switch-b', 'switch-c'].map((from, index) => ({ from, to, input: 'abc'[index]! }));
  return roomSchema.parse({
    ...shell,
    spawn: [0, 0, 1.6],
    lighting: { ambient: 1.15, sun: false },
    entities: [
      ...shell.entities,
      // West: three switches, read three ways.
      flip('switch-a', 'Interrupteur A', -2.6, '#e0524c'), flip('switch-b', 'Interrupteur B', -2, '#f2c14e'), flip('switch-c', 'Interrupteur C', -1.4, '#3a8fd8'),
      block('two', 'Au moins 2', -2.4, { type: 'or', atLeast: 2 }),
      block('single', 'Une seule', -2, { type: 'xor' }),
      block('all', 'Toutes (ET)', -1.6, { type: 'and' }),
      lamp('two-lamp', 'Voyant « deux sur trois »', [-2.6, 1.1, -2.3], '#7ee0a1'),
      lamp('single-lamp', 'Voyant « une seule »', [-2, 1.1, -2.3], '#f2c14e'),
      part('all-door', 'Porte « les trois »', [-0.9, 0.45, -2.42], [0.8, 0.9, 0.13], '#dd8050', { type: 'door', travel: [0, 0.95, 0] }, true),
      // East: one number against another.
      part('level-button', 'Bouton à trois crans', [1.6, 0.4, 0.4], [0.18, 0.14, 0.18], '#3a8fd8', { type: 'step-button', count: 3 }),
      flip('high-switch', 'Interrupteur « seuil haut »', 2.4, '#ffcc00'),
      block('threshold', 'Seuil : 2 ou 3', 2.2, { type: 'to-number', low: 2, high: 3 }),
      block('enough', 'Bouton ≥ Seuil', 2, { type: 'compare', mode: 'at-least', value: 0 }),
      lamp('enough-lamp', 'Voyant « assez haut »', [2, 1.1, -2.3], '#7ee0a1'),
    ],
    links: [
      ...three('two'), ...three('single'), ...three('all'),
      { from: 'two', to: 'two-lamp', input: 'in' }, { from: 'single', to: 'single-lamp', input: 'in' }, { from: 'all', to: 'all-door', input: 'in' },
      { from: 'high-switch', to: 'threshold', input: 'in' }, { from: 'level-button', to: 'enough', input: 'in' }, { from: 'threshold', to: 'enough', input: 'with' },
      { from: 'enough', to: 'enough-lamp', input: 'in' },
    ],
  });
}
