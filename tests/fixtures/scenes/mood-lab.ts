import { createClosedRoom } from '../../../src/content/room-builder';
import { type Room } from '../../../src/content/room';
import { roomSchema } from '../../../src/content/room-migrations';

/**
 * R-01's moods (docs/36-animations-robot.md): the robot starts at the edge of a 50 cm crate,
 * facing the drop; the level's waiting delay is 10 s. Wait without touching anything: vertigo.
 * Drive off the crate: a fall that stuns it. The terminal nods or hangs its head, the switch
 * opens the far door 5 s later (a surprise if nobody touches anything), the right answer
 * unlocks the exit (a little dance).
 */
export function moodRoom(): Room {
  const shell = createClosedRoom('mood-lab', 'Humeurs de R-01', { width: 6, depth: 6, height: 2.4 });
  return roomSchema.parse({
    ...shell,
    spawn: [-1.5, 0.5, -1.3],
    lighting: { ambient: 1.1, sun: false, fill: { intensity: 1.09, color: '#fff1db', azimuth: 15, elevation: 35 } },
    settings: { idleReactions: { enabled: true, delay: 10 } },
    entities: [
      ...shell.entities,
      { id: 'crate', label: 'Caisse haute (50 cm)', position: [-1.5, 0.25, -1], size: [1, 0.5, 1], color: '#c49a74', solid: true },
      { id: 'switch', label: 'Interrupteur (porte dans 5 s)', position: [0.4, 0.06, -0.6], size: [0.22, 0.12, 0.22], color: '#ffd166', solid: false,
        mechanism: { type: 'switch', initial: false } },
      { id: 'delay', label: 'Retard de 5 s', position: [0.4, 0.02, -1.2], size: [0.1, 0.04, 0.1], color: '#536a76', solid: false,
        mechanism: { type: 'signal-timer', seconds: 5 } },
      { id: 'door', label: 'Porte', position: [1.2, 0.5, -1.4], size: [0.9, 1, 0.1], color: '#8a5a3a', solid: true,
        mechanism: { type: 'door', travel: [0, 0.95, 0] } },
      { id: 'terminal', label: 'Terminal (réponse : oui)', position: [0.4, 0.32, 1.4], size: [0.4, 0.38, 0.22], color: '#eeae61', solid: false,
        mechanism: { type: 'terminal', prompt: 'Le robot a-t-il des humeurs ?', answers: ['oui'], hint: 'Trois lettres.' } },
      { id: 'exit', label: 'Sortie', position: [2.4, 0.04, 2.4], size: [0.65, 0.08, 0.3], color: '#6ed1ff', solid: false,
        mechanism: { type: 'exit', locked: true } },
    ],
    links: [
      { from: 'switch', to: 'delay', input: 'in' },
      { from: 'delay', to: 'door', input: 'in' },
      { from: 'terminal', to: 'exit', input: 'in' },
    ],
  });
}
