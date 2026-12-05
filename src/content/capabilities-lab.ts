import { createClosedRoom } from './room-builder';
import { roomSchema, type Room } from './room';

/**
 * Capability HUD (ADR 0087): every state of the bar at the lower left, and every way a level
 * changes them while playing. At the start: the lamp is out of order (red), the jump forbidden
 * (grey), the camera waits for its module (padlock), the zoom unknown (absent). West, the red
 * switch repairs the lamp. Centre, the terminal (« zoom ») makes the zoom known and installs the
 * camera. East, standing on the plate cuts the gripper; stepping off gives it back. Each change
 * is a reaction (« Capacité du robot »), stored with the room and replayed as written.
 */
export function capabilitiesLabRoom(): Room {
  const shell = createClosedRoom('capabilities-lab', 'Capacités du robot', { width: 7, depth: 5, height: 2.5 });
  const capability = (op: string, id: string) => ({ do: 'capability', op, capability: id });
  return roomSchema.parse({
    ...shell,
    spawn: [0, 0, 1.6],
    lighting: { ambient: 1.15, sun: false },
    settings: {
      capabilities: { jump: 'off', camera: 'disk' },
      capabilityStates: { lamp: { faulty: true }, zoom: { hidden: true } },
    },
    entities: [
      ...shell.entities,
      { id: 'repair-switch', label: 'Réparer la lampe', position: [-2.4, 0.5, 0.4], size: [0.2, 0.2, 0.2], color: '#e0524c', solid: false, mechanism: { type: 'switch', initial: false } },
      { id: 'terminal', label: 'Terminal des modules', position: [0, 0.32, 1.05], size: [0.4, 0.38, 0.22], color: '#eeae61', solid: false,
        mechanism: { type: 'terminal', prompt: 'Module à activer ?', answers: ['zoom'], hint: 'Le module de la lentille du robot.' } },
      { id: 'cut-plate', label: 'Plaque de coupure', position: [2.4, 0.02, 0.4], size: [0.7, 0.04, 0.7], color: '#8a5a5a', solid: false, mechanism: { type: 'plate' } },
    ],
    links: [],
    reactions: [
      { id: 'repair-lamp', label: 'Réparer la lampe', group: 'Lampe', when: [{ on: 'turns-on', entity: 'repair-switch' }],
        do: [capability('repair', 'lamp'), { do: 'say', text: 'Lampe réparée : F l’allume.', seconds: 3, style: 'note' }] },
      { id: 'install-modules', label: 'Installer les modules', group: 'Terminal', when: [{ on: 'activated', entity: 'terminal' }],
        do: [capability('reveal', 'zoom'), capability('grant', 'camera'), { do: 'say', text: 'Zoom et appareil photo installés.', seconds: 3, style: 'note' }] },
      { id: 'cut-gripper', label: 'Couper la pince', group: 'Plaque', when: [{ on: 'turns-on', entity: 'cut-plate' }], do: [capability('disable', 'gripper')] },
      { id: 'restore-gripper', label: 'Rétablir la pince', group: 'Plaque', when: [{ on: 'turns-off', entity: 'cut-plate' }], do: [capability('enable', 'gripper')] },
    ],
  });
}
