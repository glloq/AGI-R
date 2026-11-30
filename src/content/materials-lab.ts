import { createClosedRoom } from './room-builder';
import { roomSchema, type Entity, type Room } from './room';

type Surface = NonNullable<Entity['surface']>;

/**
 * Surface showcase: every wall, the floor and the ceiling carry a generated material at real scale,
 * with per-face overrides (the inner face of the north wall differs from its outer face) and
 * surfaced blocks, turned by a quarter, standing on the floor. Painted markings show the three
 * reveal modes: always, under the robot lamp, under a designated room light.
 */
export function materialsRoom(): Room {
  const shell = createClosedRoom('materials-lab', 'Matériaux et marquages', { width: 5, depth: 5, height: 2.4 });
  const surfaces: Record<string, Surface> = {
    floor: { material: 'tread-plate', faces: { top: { material: 'tiles', tint: '#d7dde0' } } },
    ceiling: { material: 'panels', tint: '#c3cbd0' },
    north: { material: 'concrete', faces: { south: { material: 'brick' } } },
    south: { material: 'concrete', faces: { north: { material: 'painted' } } },
    west: { material: 'panels' },
    east: { material: 'concrete', faces: { west: { material: 'brushed-metal', scale: 0.6 } } },
  };
  return roomSchema.parse({
    ...shell,
    spawn: [0, 0, 1.6],
    lighting: { ambient: 0.75 },
    entities: [
      ...shell.entities.map(entity => {
        const { finish: _finish, ...rest } = entity;
        void _finish;
        return surfaces[entity.id] ? { ...rest, surface: surfaces[entity.id] } : entity;
      }),
      { id: 'ceiling-lamp', label: 'Plafonnier', position: [0, 2.35, 0], size: [0.8, 0.08, 0.4], color: '#f4efe0', solid: false,
        mechanism: { type: 'light', kind: 'point', style: 'ceiling', intensity: 4, range: 5, on: true } },
      { id: 'lamp-base', label: 'Socle', position: [-1.9, 0.2, 1.2], size: [0.4, 0.4, 0.4], color: '#5a6f79', solid: true,
        surface: { material: 'hazard', faces: { top: { material: 'brushed-metal' } } } },
      { id: 'lamp-switch', label: 'Interrupteur du plafonnier', position: [-1.9, 0.445, 1.2], size: [0.22, 0.09, 0.22], color: '#ffd166', solid: false,
        mechanism: { type: 'switch', initial: false } },
      { id: 'crate', label: 'Caisse en bois', position: [-1.6, 0.35, -1.5], size: [0.9, 0.7, 0.6], color: '#9c6b3f', solid: true, yaw: 1,
        surface: { material: 'wood', faces: { top: { material: 'wood', tint: '#e0c9a6' } } } },
      { id: 'step', label: 'Marche de sécurité', position: [1.5, 0.06, -1.6], size: [1.2, 0.12, 0.8], color: '#3d4a52', solid: true,
        surface: { material: 'grating', faces: { south: { material: 'hazard' }, north: { material: 'hazard' } } } },
      { id: 'pillar', label: 'Pilier', position: [1.6, 1.2, 0.9], size: [0.4, 2.4, 0.4], color: '#6a6f73', solid: true,
        surface: { material: 'brick', scale: 0.6 } },
      // Markings (E5): a clue that is always painted, one revealed by the robot lamp only, one by the ceiling lamp.
      { id: 'code-mark', label: 'Code peint', position: [-2.495, 1.3, -0.4], size: [0.01, 0.4, 0.7], color: '#f2c14e', solid: false,
        mechanism: { type: 'decal', facing: '+x', content: 'text', text: 'CODE 42', clue: true } },
      { id: 'uv-mark', label: 'Œil invisible', position: [0, 0.4, -2.495], size: [0.5, 0.5, 0.01], color: '#7ef0ff', solid: false,
        mechanism: { type: 'decal', facing: '+z', content: 'symbol', symbol: 'eye', clue: true, reveal: 'robot-lamp' } },
      { id: 'lamp-mark', label: 'Flèche au sol', position: [0, 0.005, -0.6], size: [0.4, 0.01, 0.6], color: '#ff8c42', solid: false,
        mechanism: { type: 'decal', facing: '+y', content: 'symbol', symbol: 'arrow', reveal: 'light', light: 'ceiling-lamp' } },
    ],
    links: [{ from: 'lamp-switch', to: 'ceiling-lamp', input: 'in' }],
  });
}
