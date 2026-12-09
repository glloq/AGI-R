import { createClosedRoom } from '../../../src/content/room-builder';
import { type Room } from '../../../src/content/room';
import { roomSchema } from '../../../src/content/room-migrations';

/**
 * AGI-R console and floppies: power the console on (boot logo, then its idle face), bring it the
 * access floppy to open the niche, or the corrupt one to see its error face. Only the faces
 * listed here are ever drawn.
 */
export function consoleRoom(): Room {
  const shell = createClosedRoom('console-lab', 'Console AGI-R et disquettes', { width: 4, depth: 4, height: 2.5 });
  return roomSchema.parse({
    ...shell,
    spawn: [0, 0, 1.2],
    lighting: { ambient: 0.9, sun: false },
    entities: [
      ...shell.entities,
      { id: 'console', label: 'Console AGI-R', position: [-0.6, 0.25, -1.74], size: [0.5, 0.5, 0.32], color: '#9aa63a', solid: true,
        mechanism: {
          type: 'ai-console', faces: ['friendly', 'blink', 'loading', 'happy', 'complete', 'error', 'confused', 'sad'],
          idle: 'friendly', accepts: ['disk-access'], greeting: 'Bonjour R-01',
        } },
      { id: 'disk-access', label: 'Disquette « Accès porte »', position: [-1.2, 0.01, 0.4], size: [0.12, 0.02, 0.12], color: '#3a6fd8', solid: false,
        mechanism: { type: 'item', disk: { kind: 'access', label: 'Accès porte', text: 'Niche déverrouillée.', face: 'happy' } } },
      { id: 'disk-corrupt', label: 'Disquette « Archive 7 »', position: [1.2, 0.01, 0.4], size: [0.12, 0.02, 0.12], color: '#c0392b', solid: false,
        mechanism: { type: 'item', disk: { kind: 'corrupt', label: 'Archive 7' } } },
      { id: 'disk-plan', label: 'Disquette « Plan B2 »', position: [-1.4, 0.01, 1.3], size: [0.12, 0.02, 0.12], color: '#2a9d8f', solid: false,
        mechanism: { type: 'item', disk: { kind: 'memory', label: 'Plan B2', image: 'blueprint' } } },
      { id: 'niche-west', label: 'Cloison', position: [0.8, 0.5, -1.6], size: [0.1, 1, 0.8], color: '#536a76', solid: true },
      { id: 'niche-door', label: 'Porte de la niche', position: [1.4, 0.5, -1.15], size: [1.1, 1, 0.1], color: '#8a5a3a', solid: true,
        mechanism: { type: 'door', travel: [0, 0.95, 0] } },
      { id: 'niche-plate', label: 'Fond de la niche', position: [1.4, 0.015, -1.65], size: [0.7, 0.03, 0.5], color: '#7ee0a1', solid: false,
        mechanism: { type: 'plate' } },
      { id: 'ceiling-light', label: 'Plafonnier', position: [0, 2.45, 0], size: [0.8, 0.08, 0.4], color: '#fff6e0', solid: false,
        mechanism: { type: 'light', kind: 'point', style: 'ceiling', intensity: 5, range: 5 } },
    ],
    links: [{ from: 'console', to: 'niche-door', input: 'in' }],
  });
}
