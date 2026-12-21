import { collisionBodies } from '../src/content/collision-bodies';
// Ouvertures en haut et en bas des conduits (lot PL-21, réponses 190 à 192 de greg).
import { describe, expect, it } from 'vitest';
import { checkFloorPlan, floorPlanEntities, floorPlanRoom, singleRoomPlan } from '../src/content/floor-plan';
import { insertDuctPoint, setDuctOpenings } from '../src/content/floor-plan-ops';
import { floorPlanSchema, type FloorPlan } from '../src/content/room';
import { roomSchema } from '../src/content/room-migrations';
import { World } from '../src/runtime/world';

/** One room of 10 × 6 m (x −5..5, z −3..3), a duct along x at z = 1. */
const room = (duct: Partial<FloorPlan['ducts'][number]>, extra: FloorPlan['ducts'] = []) => floorPlanSchema.parse({ ...singleRoomPlan(10, 6), ducts: [{ id: 'c1', points: [[-4, 1], [4, 1]], ...duct }, ...extra] });
const world = (plan: FloorPlan) => {
  const base = floorPlanRoom(plan, 'conduit', 'Conduit');
  return new World(roomSchema.parse({ ...base, settings: { ...base.settings, robotModes: { allowed: ['compact', 'tall'], start: 'compact' } } }));
};

describe('ouvertures des conduits (PL-21)', () => {
  it('en haut : le toit est ouvert ; avec une grille, des barreaux à la place', () => {
    const open = room({ openings: [{ side: 0, at: 4, face: 'top' }] });
    expect(checkFloorPlan(open)).toEqual([]);
    const roofAt = (plan: FloorPlan, x: number) => collisionBodies(floorPlanEntities(plan)).some(item => item.id.startsWith('plan-duct-c1') && item.structure === 'wall' &&
      Math.abs(item.position[0] - x) < item.size[0] / 2 && item.position[1] + item.size[1] / 2 > 0.38 && item.position[1] - item.size[1] / 2 > 0.3 && Math.abs(item.position[2] - 1) < item.size[2] / 2);
    expect(roofAt(open, 0)).toBe(false);
    const grated = floorPlanEntities(room({ openings: [{ side: 0, at: 4, face: 'top', grate: true }] }));
    expect(grated.find(item => item.id === 'plan-duct-c1-opening-1')).toMatchObject({ label: expect.stringMatching(/Grille/), colliders: expect.any(Array) });
  });

  it('en bas d’un conduit posé à 50 cm : le socle est coupé, R-01 tombe dans la pièce', () => {
    const plan = floorPlanSchema.parse({ ...singleRoomPlan(10, 6), ducts: [{ id: 'c1', points: [[-3, 1], [3, 1]], elevation: 0.5, openings: [{ side: 0, at: 3, face: 'bottom' }] }] });
    expect(checkFloorPlan(plan)).toEqual([]);
    // The socle, one entity whose colliders are its pieces (PL-29): none under the hole at x = 0.
    const socle = collisionBodies(floorPlanEntities(plan).filter(item => item.label.startsWith('Socle')));
    expect(socle.length).toBeGreaterThan(1);
    expect(socle.some(item => Math.abs(item.position[0]) < item.size[0] / 2 - 0.01)).toBe(false);
    const robot = world(plan);
    robot.player[0] = -2;
    robot.player[1] = 0.5;
    robot.player[2] = 1;
    for (let i = 0; i < 300 && robot.player[0] < 0; i++) robot.step(1, 0, 1 / 30);
    for (let i = 0; i < 60; i++) robot.step(0, 0, 1 / 30);
    expect(robot.player[1]).toBeLessThan(0.1);
  });

  it('en bas d’un conduit au sol : un trou noir ; R-01 qui le traverse est déconnecté, ou va au conduit choisi', () => {
    const plan = room({ openings: [{ side: 0, at: 4, face: 'bottom' }] });
    expect(checkFloorPlan(plan)).toEqual([]);
    const entities = floorPlanEntities(plan);
    expect(entities.find(item => item.id === 'plan-duct-c1-opening-1-dark')).toBeDefined();
    expect(entities.find(item => item.id === 'plan-duct-c1-opening-1-gate')?.mechanism).toMatchObject({ type: 'teleport', lost: true });
    const robot = world(plan);
    robot.player[0] = -3;
    robot.player[2] = 1;
    const start = [...robot.room.spawn];
    for (let i = 0; i < 300 && robot.disconnections === 0; i++) robot.step(1, 0, 1 / 30);
    expect(robot.disconnections).toBe(1);
    // Back where the level began.
    expect(robot.player[0]).toBeCloseTo(start[0]!, 1);
    expect(robot.player[2]).toBeCloseTo(start[2]!, 1);
    // To another duct: R-01 comes out on it.
    const led = room({ openings: [{ side: 0, at: 4, face: 'bottom', to: 'c2', toAt: [0, -2] }] }, [{ id: 'c2', points: [[-4, -2], [4, -2]] }]);
    expect(checkFloorPlan(led)).toEqual([]);
    const other = world(led);
    other.player[0] = -3;
    other.player[2] = 1;
    for (let i = 0; i < 300 && other.player[2] > 0; i++) other.step(1, 0, 1 / 30);
    expect(other.player[2]).toBeCloseTo(-2, 1);
  });

  it('refuse une ouverture près d’un bout ou sur une pente, accepte une grille en bas (grille piège, CONDUITS-8) ; un point ajouté la garde', () => {
    expect(checkFloorPlan(room({ openings: [{ side: 0, at: 0.2, face: 'top' }] })).join(' ')).toMatch(/trop près/);
    expect(checkFloorPlan(room({ openings: [{ side: 0, at: 4, face: 'bottom', grate: true }] }))).toEqual([]);
    expect(setDuctOpenings(room({}), 'c1', [{ side: 3, at: 1, face: 'top' }])).toHaveProperty('reason');
    const added = insertDuctPoint(room({ openings: [{ side: 0, at: 6, face: 'top' }] }), 'c1', 0, [-2, 1]);
    if ('reason' in added) throw new Error(added.reason);
    expect(added.plan.ducts[0]!.openings).toEqual([{ side: 1, at: 4, face: 'top' }]);
  });
});
