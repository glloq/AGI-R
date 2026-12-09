import { createClosedRoom } from '../../../src/content/room-builder';
import { type Room } from '../../../src/content/room';
import { roomSchema } from '../../../src/content/room-migrations';

/**
 * Robot modes (ADR 0092): the selector at the upper left (M or a click) and what each mode
 * changes. The robot starts as the tall tank. Across the room a low beam (its underside at 33 cm)
 * stops the tall tank and the humanoid; the compact tank, head in the chassis, passes under it
 * to the plate behind. Under the beam the robot cannot stand up again (« pas la place »). East, a
 * table: its top, out of sight of the tanks' eyes, shows its marker to the humanoid (eyes at 76 cm).
 */
export function robotModesLabRoom(): Room {
  const shell = createClosedRoom('robot-modes-lab', 'Modes du robot', { width: 7, depth: 5, height: 2.5 });
  return roomSchema.parse({
    ...shell,
    spawn: [0, 0, 1.6],
    lighting: { ambient: 1.15, sun: false },
    settings: { robotModes: { allowed: ['compact', 'tall', 'humanoid'], start: 'tall' } },
    entities: [
      ...shell.entities,
      { id: 'low-beam', label: 'Poutre basse', position: [0, 0.38, 0], size: [7, 0.1, 0.2], color: '#c9a23a', solid: true },
      { id: 'beam-plate', label: 'Plaque derrière la poutre', position: [0, 0.02, -1.4], size: [0.7, 0.04, 0.7], color: '#4c8a5a', solid: false, mechanism: { type: 'plate' } },
      { id: 'table', label: 'Table', position: [2.4, 0.36, 1.2], size: [1, 0.72, 0.7], color: '#6b4f3a', solid: true },
      { id: 'table-marker', label: 'Repère sur la table', position: [2.4, 0.73, 1.2], size: [0.3, 0.02, 0.3], color: '#e0524c', solid: false },
    ],
    links: [],
  });
}
