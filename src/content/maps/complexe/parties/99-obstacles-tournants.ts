// Complexe, obstacles that turn with their picture (docs/224, ADR 0296): in the room set high beside the
// tall hall, a barrier that lifts for three seconds at each round and a blade that sweeps the floor.
// A crate stands in the way of the blade, which pushes it out; on ZIA's storey, a slab lifts R-01 (ADR 0319).
// To try it: up the steps, drive into the barrier (down, then up), stop in the way of the blade, push the
// crate back under it; on ZIA's storey, by the east wall, stand on the slab and wait for it to lean.
// In the Lab: Animer, « Barrière qui se lève », « Pale qui tourne » and « Dalle qui penche », property « Rotation ».
import type { ComplexePart } from '../commun';

export const TURNING = { barrier: 'barriere-perche', blade: 'pale-perche', lift: 'barriere-perche-leve', spin: 'pale-perche-tourne', crate: 'caisse-perche', slab: 'dalle-zia', tilt: 'dalle-zia-penche' } as const;

export default {
  entities: ({ add }) => {
    add({ id: TURNING.barrier, label: 'Barrière du local perché', position: [7.7, 1.75, 9.5], size: [0.08, 0.14, 2.7], color: '#e8b23a', solid: true });
    add({ id: TURNING.blade, label: 'Pale tournante', position: [8.95, 1.7, 9.5], size: [0.12, 0.3, 1.8], color: '#c8553d', solid: true });
    add({ id: TURNING.crate, label: 'Caisse devant la pale', position: [8.4, 1.65, 10.1], size: [0.3, 0.3, 0.3], color: '#b98a4e', solid: true, mechanism: { type: 'push-block', weight: 4 } });
    add({ id: TURNING.slab, label: 'Dalle qui penche', position: [7.7, 2.99, 2.9], size: [1.2, 0.06, 1.8], color: '#e8b23a', solid: true });
  },
  animations: {
    clips: [
      {
        id: TURNING.lift, label: 'Barrière qui se lève', duration: 8, loop: 'loop', autoplay: true,
        tracks: [{
          id: 'rotation', type: 'keys', targets: [TURNING.barrier], property: 'transform.rotation', pivot: [0, 0, -1.35],
          keys: [{ t: 0, v: [0, 0, 0] }, { t: 3, v: [0, 0, 0] }, { t: 4, v: [-55, 0, 0], ease: 'ease-in-out' }, { t: 7, v: [-55, 0, 0] }, { t: 8, v: [0, 0, 0], ease: 'ease-in-out' }],
        }],
      },
      {
        id: TURNING.tilt, label: 'Dalle qui penche', duration: 9, loop: 'loop', autoplay: true,
        tracks: [{
          id: 'rotation', type: 'keys', targets: [TURNING.slab], property: 'transform.rotation', pivot: [0, 0, -0.9],
          keys: [{ t: 0, v: [0, 0, 0] }, { t: 3, v: [0, 0, 0] }, { t: 5, v: [-25, 0, 0], ease: 'ease-in-out' }, { t: 7, v: [-25, 0, 0] }, { t: 9, v: [0, 0, 0], ease: 'ease-in-out' }],
        }],
      },
      {
        id: TURNING.spin, label: 'Pale qui tourne', duration: 8, loop: 'loop', autoplay: true,
        tracks: [{ id: 'tour', type: 'behaviour', targets: [TURNING.blade], property: 'transform.rotation', behaviour: 'spin', params: { axis: 'y', speed: 45 }, start: 0 }],
      },
    ],
  },
} satisfies ComplexePart;
