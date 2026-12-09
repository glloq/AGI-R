import { createClosedRoom } from '../../../src/content/room-builder';
import { type Room } from '../../../src/content/room';
import { roomSchema } from '../../../src/content/room-migrations';

/**
 * Multi-step controls (docs/35, SN-3): three cells side by side. West, a rotary selector lights
 * its lamp on « Rapide » (position 3). Middle, a step button and a lever add up their steps: a
 * sum of 5 opens the door. East, a keypad opens the safe with the code written on the plate.
 */
export function numberControlsRoom(): Room {
  const shell = createClosedRoom('number-controls-lab', 'Crans et codes', { width: 6, depth: 5, height: 2.5 });
  const part = (id: string, label: string, position: [number, number, number], size: [number, number, number], color: string, mechanism: unknown, solid = false) =>
    ({ id, label, position, size, color, solid, mechanism });
  return roomSchema.parse({
    ...shell,
    spawn: [0, 0, 1.6],
    lighting: { ambient: 1.15, sun: false },
    entities: [
      ...shell.entities,
      // West: the selector, a comparator « position 3 », a lamp.
      part('selector', 'Sélecteur de vitesse', [-2, 0.6, 0.4], [0.3, 0.3, 0.12], '#c0392b', { type: 'selector', axis: 'z', labels: ['Arrêt', 'Lent', 'Rapide'] }),
      part('fast', 'Sélecteur sur « Rapide »', [-2, 0.02, 0.2], [0.05, 0.02, 0.05], '#444444', { type: 'compare', mode: 'equal', value: 3 }),
      part('fast-lamp', 'Voyant « Rapide »', [-2, 1.1, 0.4], [0.16, 0.14, 0.16], '#7ee0a1', { type: 'lamp' }),
      // Middle: a step button (4 steps) plus a lever (3 detents); their sum must be 5.
      part('button', 'Bouton à quatre crans', [-0.35, 0.4, 0.4], [0.18, 0.14, 0.18], '#e0524c', { type: 'step-button', count: 4 }),
      part('lever', 'Levier à trois crans', [0.35, 0.3, 0.4], [0.1, 0.4, 0.1], '#3a8fd8', { type: 'lever', axis: 'x', detents: [-0.6, 0, 0.6] }),
      part('sum', 'Bouton + levier', [0, 0.02, 0.2], [0.05, 0.02, 0.05], '#444444', { type: 'sum' }),
      part('five', 'Somme égale à 5', [0.1, 0.02, 0.2], [0.05, 0.02, 0.05], '#444444', { type: 'compare', mode: 'equal', value: 5 }),
      part('door', 'Porte du milieu', [0, 0.45, -2.42], [0.8, 0.9, 0.13], '#dd8050', { type: 'door', travel: [0, 0.95, 0] }, true),
      // East: a keypad and its code; the plate beside it gives the code.
      { ...part('keypad', 'Clavier du coffre', [2, 0.9, -0.2], [0.2, 0.3, 0.05], '#3a4a52', { type: 'keypad', digits: 3 }), model: 'keypad' },
      part('code', 'Code égal à 417', [2, 0.02, 0.2], [0.05, 0.02, 0.05], '#444444', { type: 'compare', mode: 'equal', value: 417 }),
      part('safe', 'Porte du coffre', [2, 0.45, -2.42], [0.8, 0.9, 0.13], '#8d9da6', { type: 'door', travel: [0, 0.95, 0] }, true),
      { id: 'plate', label: 'Plaque du coffre', position: [2.4, 0.9, -0.2], size: [0.3, 0.2, 0.02], color: '#b9b2a3', solid: false,
        mechanism: { type: 'decal', facing: '+z', content: 'text', text: 'CODE\n4 1 7', textStyle: { font: 'mono', bold: true, align: 'center', background: '#f4f1e8' }, clue: true } },
    ],
    links: [
      { from: 'selector', to: 'fast', input: 'in' }, { from: 'fast', to: 'fast-lamp', input: 'in' },
      { from: 'button', to: 'sum', input: 'a' }, { from: 'lever', to: 'sum', input: 'b' },
      { from: 'sum', to: 'five', input: 'in' }, { from: 'five', to: 'door', input: 'in' },
      { from: 'keypad', to: 'code', input: 'in' }, { from: 'code', to: 'safe', input: 'in' },
    ],
  });
}
