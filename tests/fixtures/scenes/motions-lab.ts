import { createClosedRoom } from '../../../src/content/room-builder';
import { type Room } from '../../../src/content/room';
import { roomSchema } from '../../../src/content/room-migrations';

/**
 * Mouvements des réactions (docs/46, ADR 0081): what a reaction moves, shows and films, stored as
 * written and played by the one animation engine. West: the red switch lifts the grille by 1.1 m in
 * two seconds while the lamp blinks and the lock clicks (actions that go together), then the camera
 * shows the grille and a note is shown. At the start, the camera shows R-01 and a title. East: the
 * blue switch plays the saved mouvement « Salut » on the crate; the crate in the middle is free,
 * for keys posed in the view.
 */
export function motionsLabRoom(): Room {
  const shell = createClosedRoom('motions-lab', 'Mouvements', { width: 7, depth: 5, height: 2.5 });
  const part = (id: string, label: string, position: [number, number, number], size: [number, number, number], color: string, mechanism: unknown, solid = false) =>
    ({ id, label, position, size, color, solid, ...(mechanism ? { mechanism } : {}) });
  return roomSchema.parse({
    ...shell,
    spawn: [0, 0, 1.6],
    lighting: { ambient: 1.15, sun: false },
    entities: [
      ...shell.entities,
      part('gate-switch', 'Levier de la grille', [-2.4, 0.5, 0.4], [0.2, 0.2, 0.2], '#e0524c', { type: 'switch', initial: false }),
      part('gate', 'Grille', [-2, 0.6, -2.3], [1, 1.2, 0.08], '#8f9aa3', undefined, true),
      part('gate-lamp', 'Voyant de la grille', [-2.9, 1.1, -2.3], [0.16, 0.14, 0.16], '#f2c14e', { type: 'lamp' }),
      part('free-crate', 'Caisse libre', [0.6, 0.25, -1.2], [0.5, 0.5, 0.5], '#b07a4a', undefined, false),
      part('wave-switch', 'Interrupteur bleu', [2.4, 0.5, 0.4], [0.2, 0.2, 0.2], '#3a8fd8', { type: 'switch', initial: false }),
      part('wave-crate', 'Caisse qui salue', [2.2, 0.3, -1.6], [0.6, 0.6, 0.6], '#c0a070', undefined, false),
    ],
    links: [],
    motions: [
      { id: 'salut', label: 'Salut', tracks: [{ property: 'transform.rotation', keys: [{ t: 0, v: [0, 0, 0] }, { t: 0.4, v: [0, 0, 20], ease: 'ease-out' }, { t: 0.8, v: [0, 0, -20], ease: 'ease-in-out' }, { t: 1.2, v: [0, 0, 0], ease: 'ease-in' }] }], pivot: [0, -0.3, 0] },
    ],
    reactions: [
      { id: 'open-gate', label: 'Ouvrir la grille', group: 'Grille', once: true, when: [{ on: 'activated', entity: 'gate-switch' }], do: [
        { do: 'animate', entity: 'gate', tracks: [{ property: 'motion.offset', keys: [{ t: 0, v: [0, 0, 0] }, { t: 2, v: [0, 1.1, 0], ease: 'ease-in-out' }] }] },
        { do: 'behave', entity: 'gate-lamp', behaviour: 'blink', property: 'material.emission', params: { period: 0.5 }, for: 2, start: 'with' },
        { do: 'sound', cue: 'unlock', start: 'with', delay: 0.3 },
        { do: 'shot', of: 'gate', framing: 'wide', seconds: 1.5 },
        { do: 'say', text: 'La grille est ouverte.', seconds: 3, style: 'note' },
      ] },
      { id: 'present', label: 'Présentation', group: 'Intro', lock: 'move', when: [{ on: 'level-starts' }], do: [
        { do: 'shot', of: 'robot', framing: 'wide', seconds: 2 },
        { do: 'say', text: 'Mouvements', seconds: 2, style: 'title', start: 'with' },
        { do: 'robot', action: { do: 'react', mood: 'yes' }, start: 'with', delay: 0.5 },
      ] },
      { id: 'wave', label: 'Saluer', group: 'Caisses', when: [{ on: 'activated', entity: 'wave-switch' }], do: [
        { do: 'motion', motion: 'salut', entity: 'wave-crate' },
      ] },
    ],
  });
}
