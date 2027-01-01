import { content, demoRoom } from '../../../src/content/demos/demo-kit';
import type { Entity, FloorPlanInput, Room } from '../../../src/content/room';

/** A cupboard on the upper floor, 1.8 m high. */
const upstairs = (id: string, [x, z]: readonly [number, number]) => ({ id, label: 'Meuble', position: [x, 3.66, z], size: [0.5, 1.8, 0.5], color: '#3f7fb0', solid: true, mechanism: { type: 'push-block', weight: 1 } }) as Entity;

/** Two rooms on each storey, joined by a straight flight of human steps (ETAGE-VU-1): the upper storey is seen through the stairwell. */
export function escalierDroitRoom(): Room {
  const finish = { ceiling: { material: 'plaster' }, walls: { material: 'plaster' }, floor: { material: 'concrete' } } as const;
  const plan: FloorPlanInput = {
    version: 1, height: 2.6, wall: 0.15, ambience: { level: 1, shadows: false }, storeys: [{ label: 'Rez-de-chaussée' }, { label: 'Étage' }],
    rooms: [
      { id: 'salon', label: 'Salon', x: 0, z: 0, width: 9, depth: 6, ...finish },
      { id: 'reserve', label: 'Réserve', x: 9, z: 0, width: 5, depth: 6, ...finish },
      { id: 'palier', label: 'Palier', storey: 1, x: 0, z: 0, width: 9, depth: 6, ...finish, walls: { material: 'plaster', tint: '#d98f5c' }, fixtures: { kind: 'pendant', look: 'dish', density: 20, drop: 0.6 } },
      { id: 'bureau', label: 'Bureau', storey: 1, x: 9, z: 0, width: 5, depth: 6, ...finish, fixtures: { kind: 'pendant', look: 'dish', density: 20, drop: 0.6 } },
    ],
    doors: [{ id: 'bas', x: 9, z: 4.5, kind: 'passage' }, { id: 'haut', storey: 1, x: 9, z: 4.5, kind: 'passage' }],
    stairs: [{ id: 'droit', x: 2, z: 2, direction: '+x', width: 1.4, steps: 'human' }],
  };
  return demoRoom(plan, 'escalier-droit', 'Escalier droit', {
    spawn: [0.9, 0, 3.6], spawnHeading: -70,
    settings: { capabilities: { lamp: 'start' } },
    entities: structure => {
      const { entities, add } = content(structure);
      for (const n of [0, 1, 2, 3, 4, 5]) {
        add(upstairs(`meuble-palier-${n}`, [1 + n * 1.4, 5.3]), upstairs(`meuble-bureau-${n}`, [9.6 + n * 0.7, 1]));
      }
      return entities;
    },
  });
}
