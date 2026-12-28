// Complexe, lot ROBOTS-2 (docs/217, ADR 0289): the vacuum cleaner is back on its round at the feet of the
// actuators (validated in docs/178), and now goes round what bars its way.
// To try it: stand R-01 on its round, watch it stop, look, go round and take its round again.
import { travelling } from '../../../mobile-robots';
import { createPiece } from '../../../pieces';
import type { Entity } from '../../../room';
import type { ComplexePart } from '../commun';

export const DETOUR_TEST = { vacuum: 'robot-aspirateur-detour', from: [1.6, 1.85], to: [4.15, 3.05] } as const;

export default {
  entities: ({ add }) => {
    add({
      ...travelling(createPiece({ entities: [] }, 'kit:robot-vacuum', ...DETOUR_TEST.from)), id: DETOUR_TEST.vacuum, label: 'Robot aspirateur (contourne R-01)', yaw: 1,
      route: { points: [[2.55, 0, 0], [2.55, 0, 1.2], [0, 0, 1.2]], mode: 'cycle', closed: true, speed: 0.4, dwell: 0.5, around: 4 },
    } as Entity);
  },
} satisfies ComplexePart;
