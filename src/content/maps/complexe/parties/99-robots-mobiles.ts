// Complexe, lot ROBOTS-1 (greg 2026-12-21, docs/133): the four mobile robots of the kit, drawn again,
// travelling: three in the hall, the AGV upstairs. The vacuum cleaner makes its rounds at the feet of the actuators; the
// quadruped trots south of the way to the doors, never across it (it would wait for R-01, and R-01 for
// it); the drone takes off from the north-east corner, flies
// over and comes back to land; the AGV waits at the south wall of ZIA's storey: get on it (a small
// charged jump) and it carries R-01 to the duct (the hall's south wall has the human steps, docs/178). Any of them stops while R-01 stands in its way.
import { travelling } from '../../../mobile-robots';
import { createPiece } from '../../../pieces';
import type { Entity } from '../../../room';
import { up, type ComplexePart } from '../commun';

export const ROBOTS = { agv: 'robot-agv', vacuum: 'robot-aspirateur', quadruped: 'robot-quadrupede', drone: 'robot-drone' } as const;

type Route = NonNullable<Entity['route']>;
const robot = (model: string, id: string, label: string, [x, z]: [number, number], yaw: 0 | 1 | 2 | 3, route: Route): Entity =>
  ({ ...travelling(createPiece({ entities: [] }, `kit:${model}`, x, z)), id, label, ...(yaw ? { yaw } : {}), route }) as Entity;

export default {
  entities: ({ add }) => {
    add(
      robot('robot-vacuum', ROBOTS.vacuum, 'Robot aspirateur (tourne en rond)', [1.6, 1.85], 1,
        { points: [[2.55, 0, 0], [2.55, 0, 1.2], [0, 0, 1.2]], mode: 'cycle', closed: true, speed: 0.3, dwell: 0.5 }),
      robot('quadruped', ROBOTS.quadruped, 'Robot quadrupède (patrouille)', [7.55, 4.5], 3,
        { points: [[-1.6, 0, 0]], mode: 'cycle', speed: 0.6, dwell: 2 }),
      robot('drone', ROBOTS.drone, 'Drone (décolle, survole, se pose)', [8.2, 0.7], 0,
        { points: [[0, 1.5, 0], [0, 1.5, 3.9], [-2.2, 1.5, 3.9]], mode: 'cycle', speed: 0.8, dwell: 2, legs: [{}, {}, { wait: 1.5 }] }),
      up(robot('agv', ROBOTS.agv, 'AGV (monter dessus pour partir)', [2.9, 6.5], 1,
        { points: [[1.6, 0, 0]], mode: 'auto', speed: 0.6, dwell: 1.5 })),
    );
  },
} satisfies ComplexePart;
