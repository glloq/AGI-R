import { createClosedRoom } from '../../../src/content/room-builder';
import { type Room } from '../../../src/content/room';
import { roomSchema } from '../../../src/content/room-migrations';

/**
 * Reactions (docs/45, ADR 0078): what the atelier « Automatiser » writes as « Quand… seulement
 * si… faire… », stored as written and played by the runner. No wire, no backstage block.
 * West: the switch of « Sas » — the lamp, a second, the door, three seconds, the door shut, the
 * lamp off. Centre: a memory counts the presses of the yellow switch; at three, the green lamp,
 * a sound and a message. On the plate: once per game, an alarm sends a message and the beacon
 * blinks three times. At the start of the level, a message. East: a switch, a lamp and a door
 * that nothing commands yet, for a reaction of one's own.
 */
export function reactionsLabRoom(): Room {
  const shell = createClosedRoom('reactions-lab', 'Réactions', { width: 7, depth: 5, height: 2.5 });
  const part = (id: string, label: string, position: [number, number, number], size: [number, number, number], color: string, mechanism: unknown, solid = false) =>
    ({ id, label, position, size, color, solid, mechanism });
  const lamp = (id: string, label: string, x: number, color: string) => part(id, label, [x, 1.1, -2.3], [0.16, 0.14, 0.16], color, { type: 'lamp' });
  const flip = (id: string, label: string, x: number, color: string) => part(id, label, [x, 0.5, 0.4], [0.2, 0.2, 0.2], color, { type: 'switch', initial: false });
  const door = (id: string, label: string, x: number) => part(id, label, [x, 0.45, -2.42], [0.8, 0.9, 0.13], '#dd8050', { type: 'door', travel: [0, 0.95, 0] }, true);
  const on = (entity: string) => ({ do: 'set', entity, input: 'in', value: true });
  const off = (entity: string) => ({ do: 'set', entity, input: 'in', value: false });
  return roomSchema.parse({
    ...shell,
    spawn: [0, 0, 1.6],
    lighting: { ambient: 1.15, sun: false },
    entities: [
      ...shell.entities,
      flip('hall-switch', 'Interrupteur du sas', -2.4, '#e0524c'), lamp('hall-lamp', 'Voyant du sas', -2.9, '#f2c14e'), door('hall-door', 'Porte du sas', -2),
      flip('count-switch', 'Interrupteur jaune', 0, '#f2c14e'), lamp('three-lamp', 'Voyant « trois appuis »', 0.3, '#7ee0a1'),
      part('alarm-plate', 'Plaque d’alarme', [-0.9, 0.02, 1.4], [0.6, 0.04, 0.6], '#8a5a5a', { type: 'plate' }), lamp('beacon', 'Balise', -0.3, '#ff9d3c'),
      flip('free-switch', 'Interrupteur libre', 2.4, '#3a8fd8'), lamp('free-lamp', 'Voyant libre', 1.9, '#7ee0a1'), door('free-door', 'Porte libre', 2.8),
    ],
    links: [],
    memories: [
      { id: 'presses', label: 'Appuis', kind: 'counter', min: 0, max: 3, initial: 0 },
      { id: 'alarm-raised', label: 'Alarme déclenchée', kind: 'flag' },
    ],
    reactions: [
      { id: 'open-hall', label: 'Ouvrir le sas', group: 'Sas', when: [{ on: 'activated', entity: 'hall-switch' }],
        do: [on('hall-lamp'), { do: 'wait', seconds: 1 }, on('hall-door'), { do: 'wait', seconds: 3 }, off('hall-door'), { do: 'wait', seconds: 0.5 }, off('hall-lamp')] },
      { id: 'count-presses', label: 'Compter les appuis', group: 'Trois appuis', when: [{ on: 'activated', entity: 'count-switch' }], do: [{ do: 'add-memory', memory: 'presses', value: 1 }] },
      { id: 'three-presses', label: 'Trois appuis', group: 'Trois appuis', when: [{ on: 'memory-reaches', memory: 'presses', compare: 'equal', value: 3 }],
        do: [on('three-lamp'), { do: 'sound', cue: 'success' }, { do: 'say', text: 'Trois appuis : le voyant vert s’allume.', seconds: 3 }] },
      { id: 'alarm', label: 'Alarme', group: 'Alarme', once: true, when: [{ on: 'turns-on', entity: 'alarm-plate' }],
        do: [{ do: 'set-memory', memory: 'alarm-raised', value: true }, { do: 'send', message: 'alarme' },
          { do: 'repeat', times: 3, steps: [on('beacon'), { do: 'wait', seconds: 0.4 }, off('beacon'), { do: 'wait', seconds: 0.4 }] }] },
      { id: 'alarm-message', label: 'Message d’alarme', group: 'Alarme', when: [{ on: 'message', message: 'alarme' }], do: [{ do: 'say', text: 'Alarme !', seconds: 2 }, { do: 'sound', cue: 'error' }] },
      { id: 'intro', label: 'Intro', when: [{ on: 'level-starts' }], do: [{ do: 'say', text: 'Réactions : interrupteur rouge, trois appuis sur le jaune, puis la plaque.', seconds: 4 }] },
    ],
  });
}
