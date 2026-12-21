import { describe, expect, it } from 'vitest';
import { ROBOTS } from '../src/content/maps/complexe/parties/99-robots-mobiles';
import { World } from '../src/runtime/world';
import { at, direct, settle } from './complexe-kit';

// Complexe, lot ROBOTS-1 (greg 2026-12-21): the four mobile robots travel in the hall.
describe('Complexe, robots mobiles (ROBOTS-1)', () => {
  const place = (world: World, id: string) => world.position(world.room.entities.find(entity => entity.id === id)!);

  it('aspirateur, quadrupède et drone vont au bout de leur trajet sans rien heurter et reviennent', () => {
    const world = new World(direct());
    const far = { [ROBOTS.vacuum]: [4.15, 3.2], [ROBOTS.quadruped]: [5.2, 3.9], [ROBOTS.drone]: [6, 4.6] } as Record<string, [number, number]>;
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
    at(world, 2.5, 6.35);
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
});
