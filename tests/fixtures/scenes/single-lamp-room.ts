import { createClosedRoom } from '../../../src/content/room-builder';
import { type Entity, type Room } from '../../../src/content/room';
import { roomSchema } from '../../../src/content/room-migrations';
import { applyRoomStyle } from '../../../src/content/room-styles';

type Vec3 = [number, number, number];

const HEIGHT = 3;

/** A solid box given by its centre on the floor (x, z), its size and colour. */
const prop = (id: string, label: string, [x, z]: [number, number], [w, h, d]: Vec3, color: string, extra: Partial<Entity> = {}): Entity => ({
  id, label, position: [x, h / 2, z], size: [w, h, d], color, solid: true, ...extra,
} as Entity);

/**
 * « Une seule lampe » : a 7 × 7 m room under 3 m without sun, almost no ambient light. A single
 * bulb hangs in the middle, off; the switch by the entrance turns it on. It is a point light with
 * a shadow: the crates, the pillar, the cabinet and the table around it throw their shadows on the
 * floor and the walls. The robot lamp (F) casts its own shadows when the profile leaves it a slot.
 */
export function singleLampRoom(): Room {
  const shell = createClosedRoom('single-lamp', 'Une seule lampe', { width: 7, depth: 7, height: HEIGHT });
  const entities: Entity[] = [
    // The bulb: hung from the ceiling by its cable, off at the start, shadows asked for.
    { id: 'cable', label: 'Câble de la lampe', position: [0, HEIGHT - 0.3, 0], size: [0.03, 0.6, 0.03], color: '#1d2226', solid: false, castShadow: false } as Entity,
    { id: 'centre-lamp', label: 'Lampe centrale', position: [0, HEIGHT - 0.68, 0], size: [0.22, 0.16, 0.22], color: '#ffe2b0', solid: false,
      mechanism: { type: 'light', kind: 'point', style: 'bulb', intensity: 5, range: 9, on: false, angle: 0.6, yaw: 0, pitch: -Math.PI / 2, shadows: true } } as Entity,
    // The switch by the entrance, on a small post (reachable by R-01).
    prop('switch-post', 'Poteau de l’interrupteur', [-0.7, 2.55], [0.12, 0.34, 0.12], '#3a4248'),
    { id: 'lamp-switch', label: 'Interrupteur de la lampe', position: [-0.7, 0.4, 2.55], size: [0.2, 0.12, 0.2], color: '#ffd166', solid: false,
      mechanism: { type: 'switch', initial: false } } as Entity,
    // Around the lamp: things that throw long shadows.
    prop('crate-north', 'Caisse', [0, -1.6], [0.6, 0.6, 0.6], '#9b7b55'),
    prop('crate-north-top', 'Petite caisse', [0.05, -1.6], [0.4, 0.4, 0.4], '#a8875f', { position: [0.05, 0.8, -1.6] }),
    prop('pillar', 'Pilier', [1.7, 0.4], [0.35, HEIGHT, 0.35], '#6a6f73', { surface: { material: 'concrete' } }),
    prop('cabinet', 'Armoire', [-2.2, -1.2], [0.5, 1.8, 1.0], '#6c7a80'),
    prop('table-top', 'Table', [-1.3, 1.1], [1.2, 0.06, 0.7], '#7a5a3a', { position: [-1.3, 0.74, 1.1] }),
    ...[[-1.85, 0.8], [-0.75, 0.8], [-1.85, 1.4], [-0.75, 1.4]].map(([x, z], index) =>
      prop(`table-leg-${index + 1}`, 'Pied de table', [x!, z!], [0.06, 0.71, 0.06], '#5c4330')),
    prop('crate-east', 'Caisse', [2.4, -2.0], [0.7, 0.5, 0.5], '#9b7b55'),
    prop('barrel', 'Fût', [-2.6, 2.2], [0.5, 0.8, 0.5], '#4f6b7a'),
    // Painted on the floor, seen only under the lamp: the room answers the light.
    { id: 'floor-mark', label: 'Marquage au sol', position: [0.9, 0.005, -0.4], size: [0.9, 0.01, 0.5], color: '#f2c14e', solid: false,
      mechanism: { type: 'decal', facing: '+y', content: 'text', text: 'LUMIÈRE', clue: true, reveal: 'light', light: 'centre-lamp' } } as Entity,
    { id: 'board', label: 'Panneau · Une seule lampe', position: [1.4, 1.5, -3.44], size: [2, 0.7, 0.01], color: '#15222c', solid: false,
      mechanism: { type: 'decal', facing: '+z', content: 'document', frame: 'none', clue: true, reveal: 'always', document: { title: 'Une seule lampe', style: 'panel', lines: [
        'Salle noire : l’interrupteur [E] près de l’entrée',
        'allume la lampe du centre. Ses ombres tombent',
        'tout autour. La lampe du robot [F] fait les siennes.',
      ] } } } as Entity,
  ];
  const room = roomSchema.parse({
    ...shell,
    spawn: [0, 0, 2.9],
    // Almost black: the robot lamp and the bulb are the light. Not zero, so walls stay readable.
    lighting: { ambient: 0.06, ambientColor: '#9fb3c8', ground: '#101418', sun: false, contact: true },
    entities: [...shell.entities, ...entities],
    links: [{ from: 'lamp-switch', to: 'centre-lamp', input: 'in' }],
  });
  const styled = applyRoomStyle(room, 'workshop');
  return roomSchema.parse({ ...styled, lighting: room.lighting });
}
