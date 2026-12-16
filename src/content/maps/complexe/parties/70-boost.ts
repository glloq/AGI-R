// Complexe, lot ROBOT (greg 2026-12-16): an oil puddle in the hall's north-east corner to try the
// boost (Maj held) and its drift: on it a turn at full boost spins the tank out, the humanoid stumbles.
import type { Entity } from '../../../room';
import type { ComplexePart } from '../commun';

/** The puddle: a 2 cm slab of « huile » (grip 0.25), its middle and size on the floor (m). */
export const FLAQUE = { x: 6.9, z: 2.1, width: 2.6, depth: 1.3 } as const;

export default {
  entities: ({ add }) => {
    add({ id: 'flaque-huile', label: 'Flaque d’huile (boost : Maj)', position: [FLAQUE.x, 0.01, FLAQUE.z], size: [FLAQUE.width, 0.02, FLAQUE.depth],
      color: '#1a1c17', solid: true, physics: { material: 'oily' } } as Entity);
  },
  routes: [
    // The hazard line round the puddle.
    { id: 'ligne-huile', profile: 'floor-line', color: 'yellow', style: 'hazard', width: 0.08, points: [
      [FLAQUE.x - FLAQUE.width / 2 - 0.1, FLAQUE.z - FLAQUE.depth / 2 - 0.1], [FLAQUE.x + FLAQUE.width / 2 + 0.1, FLAQUE.z - FLAQUE.depth / 2 - 0.1],
      [FLAQUE.x + FLAQUE.width / 2 + 0.1, FLAQUE.z + FLAQUE.depth / 2 + 0.1], [FLAQUE.x - FLAQUE.width / 2 - 0.1, FLAQUE.z + FLAQUE.depth / 2 + 0.1],
      [FLAQUE.x - FLAQUE.width / 2 - 0.1, FLAQUE.z - FLAQUE.depth / 2 - 0.1]] },
  ],
} satisfies ComplexePart;
