import { createClosedRoom } from '../../../src/content/room-builder';
import { type Room } from '../../../src/content/room';
import { roomSchema } from '../../../src/content/room-migrations';

/**
 * Vertical navigation fixture: a ramp up to a raised deck (switch on top), a low plate step,
 * a wall with a 0.32 m opening that R-01 only passes head down, and a drop back to the floor.
 */
export function terrainRoom(): Room {
  const shell = createClosedRoom('terrain-lab', 'Rampes, plateformes et passage bas', { width: 6, depth: 6, height: 2.4 });
  return roomSchema.parse({
    ...shell,
    spawn: [0, 0, 2.2],
    entities: [...shell.entities,
      { id: 'ramp', label: 'Rampe', position: [1.6, 0.15, 0.85], size: [0.8, 0.3, 1.4], color: '#8a9aa3', solid: false, shape: 'ramp', slope: '-z' },
      { id: 'deck', label: 'Plateforme haute', position: [1.6, 0.15, -0.9], size: [1.6, 0.3, 2.1], color: '#6f8794', solid: true, model: 'platform-block' },
      { id: 'deck-switch', label: 'Interrupteur de la plateforme', position: [1.6, 0.345, -1.5], size: [0.22, 0.09, 0.22], color: '#e48a3c', solid: false,
        mechanism: { type: 'switch', initial: false } },
      { id: 'deck-lamp', label: 'Voyant de la plateforme', position: [1.6, 1.4, -2.9], size: [0.3, 0.2, 0.15], color: '#ffd166', solid: false, mechanism: { type: 'lamp' } },
      { id: 'step-plate', label: 'Marche basse', position: [-1.4, 0.025, 1.6], size: [1, 0.05, 1], color: '#7d8f99', solid: true, model: 'platform-plate' },
      // Full-height wall with a low opening: R-01 lowers its head to pass under the yellow lintel.
      { id: 'wall-west', label: 'Mur', position: [-2.45, 1.2, -0.6], size: [1.1, 2.4, 0.15], color: '#536a76', solid: true, finish: 'industrial-wall' },
      { id: 'wall-east', label: 'Mur', position: [-0.2, 1.2, -0.6], size: [1.8, 2.4, 0.15], color: '#536a76', solid: true, finish: 'industrial-wall' },
      { id: 'lintel', label: 'Linteau du passage bas', position: [-1.5, 0.76, -0.6], size: [0.8, 0.88, 0.15], color: '#e2b13c', solid: true },
      { id: 'wall-over', label: 'Mur au-dessus du passage', position: [-1.5, 1.8, -0.6], size: [0.8, 1.2, 0.15], color: '#536a76', solid: true, finish: 'industrial-wall' },
      { id: 'module', label: 'Module derrière le passage', position: [-1.5, 0.08, -2], size: [0.22, 0.16, 0.18], color: '#e3a33c', solid: false, mechanism: { type: 'item' } },
      { id: 'socket-base', label: 'Socle', position: [-0.4, 0.19, 1.2], size: [0.4, 0.38, 0.4], color: '#5a6f79', solid: true },
      { id: 'socket', label: 'Socle du module', position: [-0.4, 0.465, 1.2], size: [0.33, 0.17, 0.33], color: '#e3a33c', solid: false,
        mechanism: { type: 'socket', item: 'module' } },
      { id: 'socket-lamp', label: 'Voyant du socle', position: [-0.4, 1.4, -2.9], size: [0.3, 0.2, 0.15], color: '#7ee0a1', solid: false, mechanism: { type: 'lamp' } },
    ],
    links: [
      { from: 'deck-switch', to: 'deck-lamp', input: 'in' },
      { from: 'socket', to: 'socket-lamp', input: 'in' },
    ],
  });
}
