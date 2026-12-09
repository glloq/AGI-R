import { createClosedRoom } from '../../../src/content/room-builder';
import { type Room } from '../../../src/content/room';
import { roomSchema } from '../../../src/content/room-migrations';

const lift = (id: string, label: string, x: number, mode: 'signal' | 'cycle' | 'auto', color: string) => ({
  id, label, position: [x, 0.03, -1.1], size: [0.8, 0.06, 0.8], color, solid: true,
  mechanism: { type: 'elevator', mode, travel: 0.84, speed: 0.4, dwell: 2 },
});

/**
 * Three lift modes up to a 0.9 m mezzanine: a call button (timed, signal mode), a cyclic lift
 * and an automatic one that rises under the robot. A switch on the mezzanine proves the way up.
 */
export function elevatorRoom(): Room {
  const shell = createClosedRoom('elevator-lab', 'Ascenseurs et mezzanine', { width: 6, depth: 6, height: 2.4 });
  return roomSchema.parse({
    ...shell,
    spawn: [0, 0, 2.2],
    entities: [...shell.entities,
      { id: 'mezzanine', label: 'Mezzanine', position: [0, 0.45, -2.25], size: [6, 0.9, 1.5], color: '#6f8794', solid: true, model: 'platform-block' },
      lift('lift-call', 'Ascenseur à bouton', -1.8, 'signal', '#e48a3c'),
      lift('lift-cycle', 'Ascenseur cyclique', 0, 'cycle', '#6fb4d8'),
      lift('lift-auto', 'Ascenseur automatique', 1.8, 'auto', '#7ee0a1'),
      { id: 'call-base', label: 'Socle du bouton', position: [-1.8, 0.19, 0.1], size: [0.4, 0.38, 0.4], color: '#5a6f79', solid: true },
      { id: 'call-button', label: 'Appel de l’ascenseur', position: [-1.8, 0.45, 0.1], size: [0.18, 0.14, 0.18], color: '#e48a3c', solid: false,
        mechanism: { type: 'timed-button', seconds: 8 } },
      { id: 'top-switch', label: 'Interrupteur de la mezzanine', position: [0, 0.945, -2.6], size: [0.22, 0.09, 0.22], color: '#ffd166', solid: false,
        mechanism: { type: 'switch', initial: false } },
      { id: 'top-lamp', label: 'Voyant de la mezzanine', position: [0, 1.7, -2.93], size: [0.3, 0.2, 0.12], color: '#ffd166', solid: false, mechanism: { type: 'lamp' } },
      { id: 'cycle-lamp', label: 'Voyant « cyclique en haut »', position: [1, 1.7, -2.93], size: [0.2, 0.2, 0.12], color: '#6fb4d8', solid: false, mechanism: { type: 'lamp' } },
    ],
    links: [
      { from: 'call-button', to: 'lift-call', input: 'in' },
      { from: 'top-switch', to: 'top-lamp', input: 'in' },
      { from: 'lift-cycle', to: 'cycle-lamp', input: 'in' },
    ],
  });
}
