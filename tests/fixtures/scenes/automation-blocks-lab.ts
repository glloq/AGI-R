import { createClosedRoom } from '../../../src/content/room-builder';
import { type Room } from '../../../src/content/room';
import { roomSchema } from '../../../src/content/room-migrations';

/**
 * Blocks of time, memory, numbers and level state (docs/43, schema v31): four cells from west to
 * east, and three lamps on the north wall that the level drives by itself. Every logic block is
 * backstage: the atelier « Automatiser » is where the wiring is read.
 * West: a plate opens its door for four seconds, even if the robot stays on it (pulse timer).
 * Next: each time the robot comes onto the plate, the lamp changes (toggle of a memory).
 * Next: a button counts, another clears; three presses light the lamp (counter, comparator).
 * East: a switch gives 1 or 3, a step button 1 to 3; their product, 6 or more, lights the lamp.
 */
export function automationBlocksRoom(): Room {
  const shell = createClosedRoom('automation-blocks-lab', 'Temps, mémoire et nombres', { width: 8, depth: 5, height: 2.5 });
  const part = (id: string, label: string, position: [number, number, number], size: [number, number, number], color: string, mechanism: unknown, solid = false) =>
    ({ id, label, position, size, color, solid, mechanism });
  const block = (id: string, label: string, x: number, mechanism: unknown) =>
    ({ ...part(id, label, [x, 0.065, 1.9], [0.15, 0.13, 0.15], '#445566', mechanism), backstage: true });
  const lamp = (id: string, label: string, position: [number, number, number], color: string) => part(id, label, position, [0.16, 0.14, 0.16], color, { type: 'lamp' });
  const plate = (id: string, label: string, x: number) => part(id, label, [x, 0.015, 0.6], [0.6, 0.03, 0.6], '#6f7f8a', { type: 'plate' });
  const button = (id: string, label: string, x: number, color: string) => part(id, label, [x, 0.4, 0.4], [0.18, 0.14, 0.18], color, { type: 'timed-button', seconds: 0.4 });
  return roomSchema.parse({
    ...shell,
    spawn: [0, 0, 1.6],
    lighting: { ambient: 1.15, sun: false },
    entities: [
      ...shell.entities,
      // West: open for four seconds from each arrival on the plate.
      plate('pulse-plate', 'Plaque de la porte', -3),
      block('pulse', 'Ouverte 4 s', -3, { type: 'signal-timer', seconds: 4, mode: 'pulse' }),
      part('pulse-door', 'Porte temporisée', [-3, 0.45, -2.42], [0.8, 0.9, 0.13], '#dd8050', { type: 'door', travel: [0, 0.95, 0] }, true),
      // Next: each arrival on the plate flips the lamp.
      plate('flip-plate', 'Plaque à bascule', -1),
      block('flip', 'Allumée, éteinte', -1, { type: 'latch', initial: false }),
      lamp('flip-lamp', 'Voyant à bascule', [-1, 1.1, -2.3], '#7ee0a1'),
      // Next: three presses, counted.
      button('count-button', 'Bouton « +1 »', 0.7, '#e0524c'),
      button('count-reset', 'Bouton « zéro »', 1.3, '#8d9da6'),
      block('total', 'Total des appuis', 0.9, { type: 'count', min: 0, max: 5, wrap: false }),
      block('three', 'Total égal à 3', 1.1, { type: 'compare', mode: 'equal', value: 3 }),
      lamp('three-lamp', 'Voyant « trois »', [1, 1.1, -2.3], '#f2c14e'),
      // East: a value chosen by a switch, times a step.
      part('fast-switch', 'Interrupteur « rapide »', [2.7, 0.5, 0.4], [0.2, 0.2, 0.2], '#ffcc00', { type: 'switch', initial: false }),
      part('gear-button', 'Bouton à trois crans', [3.3, 0.4, 0.4], [0.18, 0.14, 0.18], '#3a8fd8', { type: 'step-button', count: 3 }),
      block('speed', 'Valeur : 1 ou 3', 2.8, { type: 'to-number', low: 1, high: 3 }),
      block('product', 'Valeur × cran', 3, { type: 'sum', operation: 'multiply' }),
      block('six', 'Produit d’au moins 6', 3.2, { type: 'compare', mode: 'at-least', value: 6 }),
      lamp('product-lamp', 'Voyant « 6 ou plus »', [3, 1.1, -2.3], '#7ee0a1'),
      // The level itself: a beacon that blinks, a lamp from the first step, a lamp once all is done.
      block('blinker', 'Clignoteur 1 s', -0.2, { type: 'signal-timer', seconds: 1, mode: 'repeat' }),
      lamp('beacon', 'Balise clignotante', [-0.3, 1.9, -2.3], '#e0524c'),
      block('started', 'Début du niveau', 0, { type: 'game-state', read: 'started' }),
      lamp('running-lamp', 'Voyant « niveau en cours »', [0, 1.9, -2.3], '#7ee0a1'),
      block('all-done', 'Objectifs atteints', 0.2, { type: 'game-state', read: 'complete' }),
      lamp('done-lamp', 'Voyant « tout est fait »', [0.3, 1.9, -2.3], '#f2c14e'),
    ],
    links: [
      { from: 'pulse-plate', to: 'pulse', input: 'in' }, { from: 'pulse', to: 'pulse-door', input: 'in' },
      { from: 'flip-plate', to: 'flip', input: 'toggle' }, { from: 'flip', to: 'flip-lamp', input: 'in' },
      { from: 'count-button', to: 'total', input: 'up' }, { from: 'count-reset', to: 'total', input: 'reset' },
      { from: 'total', to: 'three', input: 'in' }, { from: 'three', to: 'three-lamp', input: 'in' },
      { from: 'fast-switch', to: 'speed', input: 'in' }, { from: 'speed', to: 'product', input: 'a' }, { from: 'gear-button', to: 'product', input: 'b' },
      { from: 'product', to: 'six', input: 'in' }, { from: 'six', to: 'product-lamp', input: 'in' },
      { from: 'blinker', to: 'beacon', input: 'in' }, { from: 'started', to: 'running-lamp', input: 'in' }, { from: 'all-done', to: 'done-lamp', input: 'in' },
    ],
  });
}
