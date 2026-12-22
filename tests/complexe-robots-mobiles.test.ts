import { describe, expect, it } from 'vitest';
import { ROBOTS } from '../src/content/maps/complexe/parties/99-robots-mobiles';
import { World } from '../src/runtime/world';
import { at, direct, drive, settle } from './complexe-kit';

// Complexe, lot ROBOTS-1 (greg 2026-12-21): the four mobile robots travel in the hall.
describe('Complexe, robots mobiles (ROBOTS-1)', () => {
  const place = (world: World, id: string) => world.position(world.room.entities.find(entity => entity.id === id)!);

  it('aspirateur, quadrupède et drone vont au bout de leur trajet sans rien heurter et reviennent', () => {
    const world = new World(direct());
    const far = { [ROBOTS.vacuum]: [4.15, 3.05], [ROBOTS.quadruped]: [5.95, 4.5], [ROBOTS.drone]: [6, 4.6] } as Record<string, [number, number]>;
    const start = Object.fromEntries(Object.keys(far).map(id => [id, [...place(world, id)]]));
    const reached = new Set<string>(), back = new Set<string>();
    let top = 0;
    for (let i = 0; i < 40 * 30; i++) {
      world.step(0, 0, 1 / 30);
      for (const [id, [x, z]] of Object.entries(far)) {
        const p = place(world, id);
        if (Math.hypot(p[0] - x, p[2] - z) < 0.05) reached.add(id);
        if (reached.has(id) && Math.hypot(...p.map((value, axis) => value - start[id]![axis]!)) < 0.05) back.add(id);
      }
      top = Math.max(top, place(world, ROBOTS.drone)[1]);
    }
    expect([...back].sort()).toEqual(Object.keys(far).sort());
    expect(top).toBeGreaterThan(1.5);
  });

  it('l’AGV attend R-01, l’emmène devant l’ascenseur, revient quand il est descendu', () => {
    const world = new World(direct());
    settle(world, 3);
    expect(place(world, ROBOTS.agv)[0]).toBeCloseTo(2.5, 2);
    at(world, 2.5, 6.4);
    world.player[1] = 0.2;
    settle(world, 8);
    expect(place(world, ROBOTS.agv)[0]).toBeCloseTo(5.7, 1);
    expect(world.player[0]).toBeCloseTo(5.7, 1);
    expect(world.player[1]).toBeCloseTo(0.2, 2);
    at(world, 1.7, 4);
    world.player[1] = 0;
    settle(world, 9);
    expect(place(world, ROBOTS.agv)[0]).toBeCloseTo(2.5, 1);
  });

  it.each([0, 5, 10, 15, 20])('après %i s, aucun robot ne barre le chemin des portes ni de l’ascenseur', wait => {
    const world = new World(direct());
    settle(world, wait);
    for (const route of [[[2.2, 4], [4.8, 3.55], [6.2, 3.6], [8.3, 2.65]], [[2.2, 4], [5.2, 3.85], [8.3, 3.85], [8.3, 2.65]], [[2.2, 4], [5.2, 3.85], [8.3, 3.85], [8.4, 5.25]], [[2.2, 4], [3.2, 6.3], [6.5, 6.3]]] as const) {
      at(world, 1.7, 4);
      drive(world, route);
      const [x, z] = route.at(-1)!;
      expect(Math.hypot(world.player[0] - x, world.player[2] - z)).toBeLessThan(0.3);
    }
  });
});
