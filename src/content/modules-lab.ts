import { createClosedRoom } from './room-builder';
import { roomSchema, type Room } from './room';

/**
 * Robot modules (docs/28-parametres-niveau.md § 3 bis): in this room the lamp and the jump wait
 * for their floppy (`disk`), the camera is forbidden (`off`). Insert « Module lampe » into the
 * powered console, then light the sensor in the dark corner with F; insert « Module saut », then
 * hop onto the 12 cm step with Space. Installed modules stay after the floppy is ejected.
 */
export function modulesRoom(): Room {
  const shell = createClosedRoom('modules-lab', 'Modules du robot', { width: 5, depth: 5, height: 2.5 });
  return roomSchema.parse({
    ...shell,
    spawn: [0, 0, 1.4],
    lighting: { ambient: 0.5, sun: false },
    settings: { capabilities: { lamp: 'disk', jump: 'disk', camera: 'off' } },
    entities: [
      ...shell.entities,
      { id: 'console', label: 'Console AGI-R', position: [-0.6, 0.25, -2.24], size: [0.5, 0.5, 0.32], color: '#9aa63a', solid: true,
        mechanism: {
          type: 'ai-console', faces: ['friendly', 'blink', 'loading', 'happy', 'complete', 'error', 'confused', 'sad'],
          idle: 'friendly', accepts: ['disk-lamp', 'disk-jump'], greeting: 'Modules R-01',
        } },
      { id: 'disk-lamp', label: 'Disquette « Module lampe »', position: [-1.2, 0.01, 0.6], size: [0.12, 0.02, 0.12], color: '#f2c14e', solid: false,
        mechanism: { type: 'item', disk: { kind: 'capability', grants: 'lamp', label: 'Module lampe', text: 'Lampe frontale installée (F).', face: 'happy' } } },
      { id: 'disk-jump', label: 'Disquette « Module saut »', position: [1.2, 0.01, 0.6], size: [0.12, 0.02, 0.12], color: '#3a6fd8', solid: false,
        mechanism: { type: 'item', disk: { kind: 'capability', grants: 'jump', label: 'Module saut', text: 'Saut installé (Espace).', face: 'happy' } } },
      // Dark corner: the sensor only sees the robot lamp.
      { id: 'dark-sensor', label: 'Capteur du coin sombre', position: [-2.2, 0.06, -1.2], size: [0.18, 0.12, 0.18], color: '#6ed1ff', solid: false,
        mechanism: { type: 'light-sensor', robotLamp: true } },
      { id: 'sensor-lamp', label: 'Voyant du capteur', position: [-1.6, 1.6, -2.42], size: [0.25, 0.2, 0.14], color: '#6ed1ff', solid: false, mechanism: { type: 'lamp' } },
      // A 12 cm step: too high to drive onto, a hop gets there.
      { id: 'high-step', label: 'Marche haute (sauter)', position: [1.6, 0.06, -1.6], size: [1.4, 0.12, 1.2], color: '#c9a227', solid: true },
      { id: 'on-high-step', label: 'Sur la marche haute', position: [1.6, 0.3, -1.6], size: [1.4, 0.3, 1.2], color: '#4cd9ff', solid: false, mechanism: { type: 'zone' } },
      { id: 'step-lamp', label: 'Voyant de la marche', position: [1.6, 1.6, -2.42], size: [0.25, 0.2, 0.14], color: '#f2c14e', solid: false, mechanism: { type: 'lamp' } },
      { id: 'ceiling-light', label: 'Plafonnier', position: [0.8, 2.45, 0.6], size: [0.8, 0.08, 0.4], color: '#fff6e0', solid: false,
        mechanism: { type: 'light', kind: 'point', style: 'ceiling', intensity: 2.5, range: 4 } },
    ],
    links: [
      { from: 'dark-sensor', to: 'sensor-lamp', input: 'in' },
      { from: 'on-high-step', to: 'step-lamp', input: 'in' },
    ],
  });
}
