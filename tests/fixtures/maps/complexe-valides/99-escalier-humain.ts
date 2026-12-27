// Complexe, lot RIG-18 (greg 2026-12-24): three human steps (17 cm) up to a low landing, against the
// south wall of the hall, straight on from the capsule's corner (docs/178). In humanoid (3), R-01 walks up them, one foot after the other; the
// tanks stay at their foot. Backwards, it walks down the same way.
import type { Entity } from '../../../../src/content/room';
import type { ComplexePart } from '../../../../src/content/maps/complexe/commun';

export const HUMAN_STAIRS = 'escalier-humain';
const RISER = 0.17, TREAD = 0.284, STEPS = 3;
const HEIGHT = RISER * STEPS, RUN = TREAD * STEPS, LANDING = 0.9, WIDTH = 0.8;
/** The foot of the flight (it rises towards +x) and the middle of its lane. */
export const STAIRS_FOOT = { x: 2.3, z: 6.52, top: HEIGHT, landing: 2.3 + RUN + LANDING / 2 } as const;

export default {
  entities: ({ add }) => {
    add(
      { id: HUMAN_STAIRS, label: 'Marches humaines (humanoïde)', position: [STAIRS_FOOT.x + RUN / 2, HEIGHT / 2, STAIRS_FOOT.z], size: [RUN, HEIGHT, WIDTH], color: '#8a8f98', solid: false, shape: 'stairs', slope: '+x', riser: RISER } as Entity,
      { id: `${HUMAN_STAIRS}-palier`, label: 'Palier des marches humaines', position: [STAIRS_FOOT.landing, HEIGHT / 2, STAIRS_FOOT.z], size: [LANDING, HEIGHT, WIDTH], color: '#8a8f98', solid: true } as Entity,
    );
  },
} satisfies ComplexePart;
