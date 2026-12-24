// Complexe, lot ROBOTS-1 (docs/133), validated by greg (docs/178): the quadruped trots south of the way
// to the doors, never across it (it would wait for R-01, and R-01 for it); the drone takes off from the
// north-east corner, flies over and comes back to land.
import { robot } from '../../../../src/content/maps/complexe/parties/99-robots-mobiles';
import type { ComplexePart } from '../../../../src/content/maps/complexe/commun';

export const VALIDATED_ROBOTS = { quadruped: 'robot-quadrupede', drone: 'robot-drone' } as const;

export default {
  entities: ({ add }) => {
    add(
      robot('quadruped', VALIDATED_ROBOTS.quadruped, 'Robot quadrupède (patrouille)', [7.55, 4.5], 3,
        { points: [[-1.6, 0, 0]], mode: 'cycle', speed: 0.6, dwell: 2 }),
      robot('drone', VALIDATED_ROBOTS.drone, 'Drone (décolle, survole, se pose)', [8.2, 0.7], 0,
        { points: [[0, 1.5, 0], [0, 1.5, 3.9], [-2.2, 1.5, 3.9]], mode: 'cycle', speed: 0.8, dwell: 2, legs: [{}, {}, { wait: 1.5 }] }),
    );
  },
} satisfies ComplexePart;
