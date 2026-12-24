// Complexe, lot ROBOTS-1 (greg 2026-12-21, docs/133): two of the mobile robots of the kit, travelling.
// The vacuum cleaner makes its rounds at the feet of the actuators; the AGV waits at the south wall of
// ZIA's storey: get on it (a small charged jump) and it carries R-01 to the duct (the hall's south wall
// has the human steps, docs/178). Either stops while R-01 stands in its way. The quadruped and the drone,
// validated, are in tests/fixtures/maps/complexe-valides/99-chien-drone.ts.
import { travelling } from '../../../mobile-robots';
import { createPiece } from '../../../pieces';
import type { Entity } from '../../../room';
import { up, type ComplexePart } from '../commun';

export const ROBOTS = { agv: 'robot-agv', vacuum: 'robot-aspirateur' } as const;

type Route = NonNullable<Entity['route']>;
export const robot = (model: string, id: string, label: string, [x, z]: [number, number], yaw: 0 | 1 | 2 | 3, route: Route): Entity =>
  ({ ...travelling(createPiece({ entities: [] }, `kit:${model}`, x, z)), id, label, ...(yaw ? { yaw } : {}), route }) as Entity;

export default {
  entities: ({ add }) => {
    add(
      robot('robot-vacuum', ROBOTS.vacuum, 'Robot aspirateur (tourne en rond)', [1.6, 1.85], 1,
        { points: [[2.55, 0, 0], [2.55, 0, 1.2], [0, 0, 1.2]], mode: 'cycle', closed: true, speed: 0.3, dwell: 0.5 }),
      up(robot('agv', ROBOTS.agv, 'AGV (monter dessus pour partir)', [2.9, 6.5], 1,
        { points: [[1.6, 0, 0]], mode: 'auto', speed: 0.6, dwell: 1.5 })),
    );
  },
} satisfies ComplexePart;
