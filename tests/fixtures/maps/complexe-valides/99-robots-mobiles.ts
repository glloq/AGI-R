// Complexe, lot ROBOTS-1 (greg 2026-12-21, docs/133): the vacuum cleaner makes its rounds at the feet of
// the actuators and stops while R-01 stands in its way. The quadruped, the drone and the AGV of ZIA's
// storey left the map (docs/178): tests/fixtures/maps/complexe-valides/.
import { travelling } from '../../../../src/content/mobile-robots';
import { createPiece } from '../../../../src/content/pieces';
import type { Entity } from '../../../../src/content/room';
import type { ComplexePart } from '../../../../src/content/maps/complexe/commun';

export const ROBOTS = { vacuum: 'robot-aspirateur' } as const;

type Route = NonNullable<Entity['route']>;
export const robot = (model: string, id: string, label: string, [x, z]: [number, number], yaw: 0 | 1 | 2 | 3, route: Route): Entity =>
  ({ ...travelling(createPiece({ entities: [] }, `kit:${model}`, x, z)), id, label, ...(yaw ? { yaw } : {}), route }) as Entity;

export default {
  entities: ({ add }) => {
    add(
      robot('robot-vacuum', ROBOTS.vacuum, 'Robot aspirateur (tourne en rond)', [1.6, 1.85], 1,
        { points: [[2.55, 0, 0], [2.55, 0, 1.2], [0, 0, 1.2]], mode: 'cycle', closed: true, speed: 0.3, dwell: 0.5 }),
    );
  },
} satisfies ComplexePart;
