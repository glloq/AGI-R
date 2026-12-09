import { createClosedRoom } from '../../../src/content/room-builder';
import { type Room } from '../../../src/content/room';
import { roomSchema } from '../../../src/content/room-migrations';

/**
 * Closed-room lighting fixture: no sun, dim ambient light, switchable ceiling light and strip,
 * a shadow spot whose figure must be turned face-on (checked by angle, never by pixels), a light
 * sensor in a dark corner reached only by the robot head lamp, and the other fixture styles.
 */
export function lightingRoom(): Room {
  const shell = createClosedRoom('lighting-lab', 'Lampes, ombres et capteurs', { width: 6, depth: 6, height: 2.4 });
  return roomSchema.parse({
    ...shell,
    spawn: [0.8, 0, 2.2],
    lighting: { ambient: 0.45, ambientColor: '#9fb7c8', sun: false },
    entities: [...shell.entities,
      { id: 'ceiling-light', label: 'Plafonnier', position: [0, 2.35, 0.4], size: [0.8, 0.08, 0.4], color: '#fff2d6', solid: false,
        mechanism: { type: 'light', kind: 'point', style: 'ceiling', intensity: 4, range: 3.2 } },
      { id: 'strip', label: 'Réglette', position: [0, 2.35, 1.6], size: [1.2, 0.06, 0.1], color: '#e8f4ff', solid: false,
        mechanism: { type: 'light', kind: 'point', style: 'strip', intensity: 2, range: 2.5 } },
      { id: 'switch-base', label: 'Socle', position: [1.8, 0.19, 1.4], size: [0.4, 0.38, 0.4], color: '#5a6f79', solid: true },
      { id: 'ceiling-switch', label: 'Interrupteur du plafonnier', position: [1.8, 0.425, 1.4], size: [0.22, 0.09, 0.22], color: '#ffd166', solid: false,
        mechanism: { type: 'switch', initial: false } },
      { id: 'spot-base', label: 'Socle', position: [-1.8, 0.19, 1.4], size: [0.4, 0.38, 0.4], color: '#5a6f79', solid: true },
      { id: 'spot-switch', label: 'Interrupteur du projecteur', position: [-1.8, 0.425, 1.4], size: [0.22, 0.09, 0.22], color: '#e48a3c', solid: false,
        mechanism: { type: 'switch', initial: false } },
      { id: 'shadow-spot', label: 'Projecteur à ombre', position: [0, 1.15, 0.8], size: [0.2, 0.2, 0.3], color: '#fff6e0', solid: false,
        mechanism: { type: 'light', kind: 'spot', style: 'spot', intensity: 6, range: 6, angle: 0.5, yaw: 0, pitch: -0.06, shadows: true } },
      { id: 'glyph', label: 'Silhouette', position: [0, 1.05, -0.9], size: [0.6, 0.6, 0.06], color: '#c26b3f', solid: false, castShadow: true,
        model: 'gear', mechanism: { type: 'gear', axis: 'y', ratio: 1, offset: 0, positions: { start: 90, step: 90 } } },
      { id: 'glyph-stand', label: 'Pied de la silhouette', position: [0, 0.37, -0.9], size: [0.12, 0.74, 0.12], color: '#6f8794', solid: true, model: 'pillar' },
      { id: 'crank-base', label: 'Socle', position: [0.9, 0.19, -0.9], size: [0.4, 0.38, 0.4], color: '#5a6f79', solid: true },
      { id: 'glyph-crank', label: 'Manivelle de la silhouette', position: [0.9, 0.43, -0.9], size: [0.3, 0.08, 0.1], color: '#c48a4a', solid: false,
        mechanism: { type: 'crank', axis: 'y', stops: 4 } },
      // The shadow is aligned when the crank is on its fourth step (the shape turned a full turn).
      { id: 'glyph-aligned', label: 'Ombre alignée', position: [0.9, 1.2, -2.95], size: [0.05, 0.05, 0.05], color: '#7ee0a1', solid: false,
        mechanism: { type: 'compare', mode: 'equal', value: 4 } },
      { id: 'aligned-lamp', label: 'Voyant « ombre alignée »', position: [1.6, 1.6, -2.92], size: [0.25, 0.2, 0.14], color: '#7ee0a1', solid: false, mechanism: { type: 'lamp' } },
      { id: 'dark-sensor', label: 'Capteur du coin sombre', position: [-2.5, 0.06, -2.5], size: [0.18, 0.12, 0.18], color: '#6ed1ff', solid: false,
        mechanism: { type: 'light-sensor', robotLamp: true } },
      { id: 'sensor-lamp', label: 'Voyant du capteur', position: [-1.6, 1.6, -2.92], size: [0.25, 0.2, 0.14], color: '#6ed1ff', solid: false, mechanism: { type: 'lamp' } },
      { id: 'sconce', label: 'Applique', position: [1.5, 1.4, -2.84], size: [0.25, 0.3, 0.2], color: '#ffcf8a', solid: false,
        mechanism: { type: 'light', kind: 'point', style: 'wall', intensity: 1.2, range: 2 } },
      { id: 'bulb', label: 'Ampoule', position: [-1.6, 2.15, 0.6], size: [0.2, 0.4, 0.2], color: '#ffd9a0', solid: false,
        mechanism: { type: 'light', kind: 'point', style: 'bulb', intensity: 1.5, range: 2.2, on: false } },
      { id: 'floor-lamp', label: 'Lampadaire', position: [2.5, 0.75, 2.5], size: [0.4, 1.5, 0.4], color: '#ffe7b8', solid: true,
        mechanism: { type: 'light', kind: 'point', style: 'floor', intensity: 1.5, range: 2.5 } },
    ],
    links: [
      { from: 'ceiling-switch', to: 'ceiling-light', input: 'in' },
      { from: 'ceiling-switch', to: 'strip', input: 'in' },
      { from: 'ceiling-switch', to: 'bulb', input: 'in' },
      { from: 'spot-switch', to: 'shadow-spot', input: 'in' },
      { from: 'glyph-crank', to: 'glyph', input: 'in' },
      { from: 'glyph-crank', to: 'glyph-aligned', input: 'in' },
      { from: 'glyph-aligned', to: 'aligned-lamp', input: 'in' },
      { from: 'dark-sensor', to: 'sensor-lamp', input: 'in' },
    ],
  });
}
