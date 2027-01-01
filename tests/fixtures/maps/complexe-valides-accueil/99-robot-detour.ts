// Complexe, lot ROBOTS-2 (docs/217, ADR 0289): the vacuum cleaner is back on its round at the feet of the
// actuators (validated in docs/178), and now goes round what bars its way.
// To try it: stand R-01 on its round, watch it stop, look, go round and take its round again.
// Docs/238: at the far corner it shakes itself.
import { travelling } from '../../../../src/content/mobile-robots';
import { createPiece } from '../../../../src/content/pieces';
import type { Entity } from '../../../../src/content/room';
import type { ComplexePart } from '../../../../src/content/maps/complexe/commun';

export const DETOUR_TEST = { vacuum: 'robot-aspirateur-detour', from: [1.6, 1.85], to: [4.15, 3.05], shake: 'aspirateur-secoue' } as const;

export default {
  entities: ({ add }) => {
    add({
      ...travelling(createPiece({ entities: [] }, 'kit:robot-vacuum', ...DETOUR_TEST.from)), id: DETOUR_TEST.vacuum, label: 'Robot aspirateur (contourne R-01)', yaw: 1,
      route: { points: [[2.55, 0, 0], [2.55, 0, 1.2], [0, 0, 1.2]], mode: 'cycle', closed: true, speed: 0.4, dwell: 0.5, around: 4,
        // docs/238: at the far corner it stops and shakes its dust off (« Personnages », « Arrivé au point 2 »).
        legs: [{}, { wait: 1.5, play: DETOUR_TEST.shake }] },
    } as Entity);
  },
  animations: {
    clips: [{
      id: DETOUR_TEST.shake, label: 'Aspirateur : se secoue', duration: 1.5, end: 'reset',
      tracks: [{ type: 'keys', id: 'taille', targets: [DETOUR_TEST.vacuum], property: 'transform.scale',
        keys: [{ t: 0, v: [1, 1, 1] }, { t: 0.2, v: [1.15, 0.7, 1.15] }, { t: 0.45, v: [0.9, 1.5, 0.9] }, { t: 0.7, v: [1.12, 0.75, 1.12] }, { t: 0.95, v: [0.95, 1.3, 0.95] }, { t: 1.5, v: [1, 1, 1] }] }],
    }],
  },
} satisfies ComplexePart;
