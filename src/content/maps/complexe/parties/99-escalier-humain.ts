// Complexe, lot RIG-18 (greg 2026-12-24): three human steps (17 cm) up to a low landing, against the
// south wall of ZIA's storey. In humanoid (3), R-01 walks up them, one foot after the other; the
// tanks stay at their foot. Backwards, it walks down the same way.
import type { Entity } from '../../../room';
import { UP, type ComplexePart } from '../commun';

export const HUMAN_STAIRS = 'escalier-humain';
const RISER = 0.17, TREAD = 0.284, STEPS = 3;
const HEIGHT = RISER * STEPS, RUN = TREAD * STEPS, LANDING = 0.9, WIDTH = 0.9;
/** The foot of the flight (it rises towards −x) and the middle of its lane. */
export const STAIRS_FOOT = { x: 4.1, z: 6.45, top: HEIGHT, landing: 4.1 - RUN - LANDING / 2 } as const;

export default {
  entities: ({ add }) => {
    add(
      { id: HUMAN_STAIRS, label: 'Marches humaines (humanoïde)', position: [STAIRS_FOOT.x - RUN / 2, UP + HEIGHT / 2, STAIRS_FOOT.z], size: [RUN, HEIGHT, WIDTH], color: '#8a8f98', solid: false, shape: 'stairs', slope: '-x', riser: RISER } as Entity,
      { id: `${HUMAN_STAIRS}-palier`, label: 'Palier des marches humaines', position: [STAIRS_FOOT.landing, UP + HEIGHT / 2, STAIRS_FOOT.z], size: [LANDING, HEIGHT, WIDTH], color: '#8a8f98', solid: true } as Entity,
    );
  },
} satisfies ComplexePart;
