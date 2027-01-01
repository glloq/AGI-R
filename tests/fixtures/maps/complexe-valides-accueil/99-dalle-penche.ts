// Complexe, a slab that leans (docs/224, ADR 0319): on ZIA's storey, by the east wall, it lifts R-01 and sets it down.
import type { ComplexePart } from '../../../../src/content/maps/complexe/commun';

export const SLAB = { slab: 'dalle-zia', tilt: 'dalle-zia-penche' } as const;

export default {
  entities: ({ add }) => {
    add({ id: SLAB.slab, label: 'Dalle qui penche', position: [7.7, 2.99, 2.9], size: [1.2, 0.06, 1.8], color: '#e8b23a', solid: true });
  },
  animations: {
    clips: [
      {
        id: SLAB.tilt, label: 'Dalle qui penche', duration: 9, loop: 'loop', autoplay: true,
        tracks: [{
          id: 'rotation', type: 'keys', targets: [SLAB.slab], property: 'transform.rotation', pivot: [0, 0, -0.9],
          keys: [{ t: 0, v: [0, 0, 0] }, { t: 3, v: [0, 0, 0] }, { t: 5, v: [-25, 0, 0], ease: 'ease-in-out' }, { t: 7, v: [-25, 0, 0] }, { t: 9, v: [0, 0, 0], ease: 'ease-in-out' }],
        }],
      },
    ],
  },
} satisfies ComplexePart;
