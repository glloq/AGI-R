import { createClosedRoom } from './room-builder';
import { roomSchema, type Room } from './room';

/**
 * Limited exploration: the battery covers one careful route to the far switch, not a wander.
 * Resetting the scene is a new attempt; the Player offers the same restart per room.
 */
export function batteryRoom(): Room {
  const shell = createClosedRoom('battery-lab', 'Exploration à batterie limitée', { width: 6, depth: 6, height: 2.4 });
  return roomSchema.parse({
    ...shell,
    spawn: [2.2, 0, 2.2],
    battery: { capacity: 22, perMetre: 1.6, perRadian: 0.6, lampPerSecond: 1, perAction: 1 },
    lighting: { ambient: 0.9, sun: true },
    entities: [...shell.entities,
      { id: 'maze-a', label: 'Cloison', position: [0.8, 1.2, 0.9], size: [3.2, 2.4, 0.15], color: '#536a76', solid: true, finish: 'industrial-wall' },
      { id: 'maze-b', label: 'Cloison', position: [-0.8, 1.2, -0.9], size: [3.2, 2.4, 0.15], color: '#536a76', solid: true, finish: 'industrial-wall' },
      { id: 'far-base', label: 'Socle', position: [-2.3, 0.19, -2.3], size: [0.4, 0.38, 0.4], color: '#5a6f79', solid: true },
      { id: 'far-switch', label: 'Interrupteur lointain', position: [-2.3, 0.425, -2.3], size: [0.22, 0.09, 0.22], color: '#ffd166', solid: false,
        mechanism: { type: 'switch', initial: false } },
      { id: 'far-lamp', label: 'Voyant', position: [-2.3, 1.5, -2.93], size: [0.3, 0.2, 0.12], color: '#7ee0a1', solid: false, mechanism: { type: 'lamp' } },
    ],
    links: [{ from: 'far-switch', to: 'far-lamp', input: 'in' }],
  });
}
