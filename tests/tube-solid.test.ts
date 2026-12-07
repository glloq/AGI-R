import { describe, expect, it } from 'vitest';
import type { Room } from '../src/content/room';
import { createClosedRoom } from '../src/content/room-builder';
import { roomSchema } from '../src/content/room-migrations';
import { routeIssues, type Pipe } from '../src/content/route-schema';
import { levelIssues } from '../src/content/level-checks';
import { tubesInTheWay } from '../src/content/tube-checks';
import { MAX_PIPE_BODIES, pipeBodies, staleBodies, withSolidBodies } from '../src/content/tube-solid';
import { routeBodies } from '../src/content/collision-bodies';
import { World } from '../src/runtime/world';

/** A pipe 12 cm thick laid on the floor across the room, at z = −1. */
const low: Pipe = { id: 'barriere', profile: 'pipe', color: 'yellow', radius: 0.06, clamps: false, solid: true, points: [[-1.5, 0.06, -1, 3], [1.5, 0.06, -1, 3]] };
const roomWith = (routes: unknown[]): Room => {
  const shell = createClosedRoom('solide', 'Tuyau solide', { width: 4, depth: 4, height: 2.4 });
  return roomSchema.parse({ ...shell, spawn: [0, 0, 0.5], routes });
};
/** Drives the robot north (−z) for 3 s of simulation and gives where it stops. */
const driveNorth = (room: Room) => {
  const world = new World(room);
  for (let i = 0; i < 90; i++) world.step(0, -1, 1 / 30);
  return world.player[2];
};

describe('tuyaux solides (lot T3c)', () => {
  it('une boîte par partie droite, un rayon autour de ses deux centres', () => {
    const elbow = pipeBodies({ radius: 0.05, points: [[0, 0.05, 0, 3], [2, 0.05, 0, 3], [2, 1.05, 0]] });
    expect(elbow).toEqual([
      { position: [1, 0.05, 0], size: [2.1, 0.1, 0.1] },
      { position: [2, 0.55, 0], size: [0.1, 1.1, 0.1] },
    ]);
  });

  it('une partie en biais est coupée en morceaux d’environ un diamètre, au plus 64 boîtes', () => {
    const slanted = pipeBodies({ radius: 0.05, points: [[0, 1, 0], [1, 2, 0]] });
    expect(slanted).toHaveLength(Math.ceil(Math.SQRT2 / 0.1));
    // Each piece is close to the tube: its box is a tenth of the part's, plus the radius.
    for (const body of slanted) expect(body.size[0]).toBeLessThan(0.21);
    const long = pipeBodies({ radius: 0.015, points: Array.from({ length: 6 }, (_, index) => [index * 3, index % 2 ? 4 : 0, index] as [number, number, number]) });
    expect(long.length).toBeLessThanOrEqual(MAX_PIPE_BODIES);
    expect(long.length).toBeGreaterThan(MAX_PIPE_BODIES / 2);
  });

  it('le Studio garde les boîtes à jour ; la vérification signale des boîtes périmées', () => {
    const solid = withSolidBodies({ routes: [low] });
    expect(solid.routes![0]!.bodies).toEqual([{ position: [0, 0.06, -1], size: [3.12, 0.12, 0.12] }]);
    // Already up to date: the same room.
    expect(withSolidBodies(solid)).toBe(solid);
    // No longer solid: the boxes go.
    const plain = withSolidBodies({ routes: [{ ...solid.routes![0]!, solid: false }] });
    expect(plain.routes![0]!.bodies).toBeUndefined();
    // Moved by hand in the JSON: an error until the Studio recomputes them.
    const moved = { routes: [{ ...solid.routes![0]!, points: [[-1.5, 0.06, -1.5, 3], [1.5, 0.06, -1.5, 3]] }] };
    expect(staleBodies(moved as unknown as Room)).toEqual(['barriere']);
    expect(levelIssues(roomWith(moved.routes)).filter(issue => issue.text.includes('boîtes de collision'))).toEqual([expect.objectContaining({ severity: 'error' })]);
    expect(levelIssues(roomWith(solid.routes!)).filter(issue => issue.text.includes('boîtes de collision'))).toEqual([]);
    expect(routeIssues(solid.routes)).toEqual([]);
  });

  it('la salle du jeu lit les boîtes sans le schéma des tracés, 64 au plus', () => {
    const solid = withSolidBodies({ routes: [low] });
    expect(routeBodies(roomWith(solid.routes!))).toEqual([expect.objectContaining({ id: 'barriere', position: [0, 0.06, -1], size: [3.12, 0.12, 0.12], solid: true })]);
    const many = Array.from({ length: 65 }, () => ({ position: [0, 0.06, -1], size: [0.1, 0.1, 0.1] }));
    const shell = createClosedRoom('solide', 'Tuyau solide', { width: 4, depth: 4, height: 2.4 });
    expect(roomSchema.safeParse({ ...shell, routes: [{ ...low, bodies: many }] }).success).toBe(false);
  });

  it('le robot bute sur un tuyau solide et traverse le même tuyau en décor', () => {
    const solid = withSolidBodies({ routes: [low] }).routes!;
    const blocked = driveNorth(roomWith(solid));
    const through = driveNorth(roomWith([{ ...low, solid: undefined }]));
    expect(blocked).toBeGreaterThan(-1 + 0.06);
    expect(through).toBeLessThan(-1.2);
  });

  it('un tuyau solide sur le passage n’est plus signalé comme décor qui barre le passage', () => {
    // A floor of the plan (structure), as the check reads it.
    const floor = [{ id: 'sol', label: 'sol', position: [0, -0.05, 0], size: [6, 0.1, 6], solid: true, structure: 'floor' }] as unknown as Room['entities'];
    expect(tubesInTheWay({ entities: floor, routes: [{ ...low, solid: undefined }] })).toHaveLength(1);
    expect(tubesInTheWay({ entities: floor, routes: withSolidBodies({ routes: [low] }).routes })).toEqual([]);
  });
});
