import { createClosedRoom } from '../../../src/content/room-builder';
import { type Room } from '../../../src/content/room';
import { roomSchema } from '../../../src/content/room-migrations';

/**
 * Stacks of actions (docs/44 § 9, A13; ADR 0077). West: a switch starts « Sas » — the lamp, a
 * second, the door, three seconds, the door shut, then the lamp off. Centre: a switch starts
 * « Clignotant », three turns of a beacon; each turn counts one in a backstage counter, and a lamp
 * lights at three. East: a switch, a lamp and a door wired to nothing, for a stack of one's own.
 * The scene is plain data, as a saved room is: it carries exactly what the atelier « Automatiser »
 * writes for these two stacks (`tests/wiring-stack.test.ts` writes them again and compares), and
 * loading it brings none of the writing code.
 */
export function stackLabRoom(): Room {
  const shell = createClosedRoom('stack-lab', 'Suites d’actions', { width: 7, depth: 5, height: 2.5 });
  const part = (id: string, label: string, position: [number, number, number], size: [number, number, number], color: string, mechanism: unknown, solid = false) =>
    ({ id, label, position, size, color, solid, mechanism });
  const block = (id: string, label: string, x: number, mechanism: unknown) =>
    ({ ...part(id, label, [x, 0.065, 1.9], [0.15, 0.13, 0.15], '#445566', mechanism), backstage: true });
  const lamp = (id: string, label: string, x: number, color: string) => part(id, label, [x, 1.1, -2.3], [0.16, 0.14, 0.16], color, { type: 'lamp' });
  const flip = (id: string, label: string, x: number, color: string) => part(id, label, [x, 0.5, 0.4], [0.2, 0.2, 0.2], color, { type: 'switch', initial: false });
  const door = (id: string, label: string, x: number) => part(id, label, [x, 0.45, -2.42], [0.8, 0.9, 0.13], '#dd8050', { type: 'door', travel: [0, 0.95, 0] }, true);
  // What the writing puts backstage: one reader per input a stack commands, one controller per stack.
  const made = (id: string, label: string, position: [number, number, number], mechanism: unknown) =>
    ({ ...part(id, label, position, [0.15, 0.13, 0.15], '#d8a45f', mechanism), backstage: true });
  const reader = (id: string, label: string, position: [number, number, number], clip: string, channel: string) =>
    made(id, label, position, { type: 'animation-state', clip, read: 'channel', channel });
  const controller = (id: string, label: string, clip: string) => made(id, label, [0.3, 0.065, 1.9], { type: 'animation', clip, mode: 'trigger' });
  const output = (channel: string, label: string, keys: [number, boolean][]) =>
    ({ id: `signal-${channel}`, label, type: 'signal', channel, kind: 'boolean', keys: keys.map(([t, v]) => ({ t, v })) });
  return roomSchema.parse({
    ...shell,
    spawn: [0, 0, 1.6],
    lighting: { ambient: 1.15, sun: false },
    entities: [
      ...shell.entities,
      // West: one thing after the other.
      flip('hall-switch', 'Interrupteur du sas', -2.4, '#e0524c'), lamp('hall-lamp', 'Voyant du sas', -2.9, '#f2c14e'), door('hall-door', 'Porte du sas', -2),
      // Centre: three turns, counted.
      flip('beacon-switch', 'Interrupteur du clignotant', 0, '#f2c14e'), lamp('beacon', 'Balise', -0.3, '#ff9d3c'),
      block('turns', 'Tours', 0.2, { type: 'count', min: 0, max: 9, wrap: false }), block('three', 'Tours ≥ 3', 0.5, { type: 'compare', mode: 'at-least', value: 3 }),
      lamp('turns-lamp', 'Voyant « trois tours »', 0.3, '#7ee0a1'),
      // East: nothing wired.
      flip('free-switch', 'Interrupteur libre', 2.4, '#3a8fd8'), lamp('free-lamp', 'Voyant libre', 1.9, '#7ee0a1'), door('free-door', 'Porte libre', 2.8),
      // « Sas »: the lamp, a second, the door, three seconds, the door shut, half a second, the lamp off.
      reader('or-1', 'Sas · sortie 1', [-2.6, 0.065, -2], 'sas', 'sortie-1'), reader('or-2', 'Sas · sortie 2', [-1.7, 0.065, -2.12], 'sas', 'sortie-2'),
      controller('controle-sas', 'Contrôle · Sas', 'sas'),
      // « Clignotant »: the beacon on, 0.4 s, the beacon off and one counted, 0.4 s — three times.
      reader('or-3', 'Clignotant · sortie 1', [0, 0.065, -2], 'clignotant', 'sortie-1'), reader('or-4', 'Clignotant · sortie 2', [0.5, 0.065, 2.2], 'clignotant', 'sortie-2'),
      controller('controle-clignotant', 'Contrôle · Clignotant', 'clignotant'),
    ],
    links: [
      { from: 'turns', to: 'three', input: 'in' }, { from: 'three', to: 'turns-lamp', input: 'in' },
      { from: 'or-1', to: 'hall-lamp', input: 'in' }, { from: 'or-2', to: 'hall-door', input: 'in' }, { from: 'hall-switch', to: 'controle-sas', input: 'start' },
      { from: 'or-3', to: 'beacon', input: 'in' }, { from: 'or-4', to: 'turns', input: 'up' }, { from: 'beacon-switch', to: 'controle-clignotant', input: 'start' },
    ],
    animations: {
      clips: [
        { id: 'sas', label: 'Sas', duration: 4.5, end: 'hold', tracks: [
          output('sortie-1', 'Voyant du sas', [[0, true], [4.5, false]]),
          output('sortie-2', 'Porte du sas', [[0, false], [1, true], [4, false]]),
        ] },
        { id: 'clignotant', label: 'Clignotant', duration: 0.8, loop: 'loop', repeat: 3, end: 'hold', tracks: [
          output('sortie-1', 'Balise', [[0, true], [0.4, false]]),
          output('sortie-2', 'Tours', [[0, false], [0.4, true], [0.6, false]]),
        ] },
      ],
    },
  });
}
