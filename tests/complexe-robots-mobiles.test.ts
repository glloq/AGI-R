import { describe, expect, it } from 'vitest';
import { ROBOTS } from './fixtures/maps/complexe-valides/99-robots-mobiles';
import { VALIDATED_ROBOTS } from './fixtures/maps/complexe-valides/99-chien-drone';
import { AGV } from './fixtures/maps/complexe-valides/41-plateformes-etage';
import { DETOUR_TEST } from './fixtures/maps/complexe-valides-accueil/99-robot-detour';
import { UP } from '../src/content/maps/complexe/commun';
import { World } from '../src/runtime/world';
import { at, directAccueil, directValides, drive, settle } from './complexe-kit';

// Complexe, lot ROBOTS-1 (greg 2026-12-21): the four mobile robots travel (the AGV on ZIA's storey, docs/178).
describe('Complexe, robots mobiles (ROBOTS-1)', () => {
  const place = (world: World, id: string) => world.position(world.room.entities.find(entity => entity.id === id)!);

  it('aspirateur, quadrupède et drone vont au bout de leur trajet sans rien heurter et reviennent', () => {
    const world = new World(directValides());
    const far = { [ROBOTS.vacuum]: [4.15, 3.05], [VALIDATED_ROBOTS.quadruped]: [5.95, 4.5], [VALIDATED_ROBOTS.drone]: [6, 4.6] } as Record<string, [number, number]>;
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
      top = Math.max(top, place(world, VALIDATED_ROBOTS.drone)[1]);
    }
    expect([...back].sort()).toEqual(Object.keys(far).sort());
    expect(top).toBeGreaterThan(1.5);
  });

  it('l’aspirateur du hall contourne R-01 arrêté sur son tour, et fait un tour entier (ROBOTS-2)', () => {
    const world = new World(directAccueil());
    at(world, 3, 1.85);
    let off = 0;
    const corners = new Set<string>();
    for (let i = 0; i < 45 * 30; i++) {
      world.step(0, 0, 1 / 30);
      const [x, , z] = place(world, DETOUR_TEST.vacuum);
      if (x > 2 && x < 4) off = Math.max(off, Math.min(Math.abs(z - 1.85), Math.abs(z - 3.05)));
      for (const [cx, cz] of [DETOUR_TEST.from, [4.15, 1.85], DETOUR_TEST.to, [1.6, 3.05]] as const) if (Math.hypot(x - cx, z - cz) < 0.05) corners.add(`${cx} ${cz}`);
    }
    expect(off).toBeGreaterThan(0.3);
    // The cones beside R-01 are in the way too: it takes its round again after the first corner, where it does not wait.
    expect(corners).toEqual(new Set(['1.6 1.85', '4.15 3.05', '1.6 3.05']));
  });

  it('l’AGV attend R-01, l’emmène devant le conduit de l’étage, revient quand il est descendu', () => {
    const world = new World(directValides());
    settle(world, 3);
    expect(place(world, AGV)[0]).toBeCloseTo(2.9, 2);
    at(world, 2.9, 6.5);
    world.player[1] = UP + 0.2;
    settle(world, 8);
    expect(place(world, AGV)[0]).toBeCloseTo(4.5, 1);
    expect(world.player[0]).toBeCloseTo(4.5, 1);
    expect(world.player[1]).toBeCloseTo(UP + 0.2, 2);
    at(world, 1.7, 4);
    world.player[1] = 0;
    settle(world, 9);
    expect(place(world, AGV)[0]).toBeCloseTo(2.9, 1);
  });

  it.each([0, 5, 10, 15, 20])('après %i s, aucun robot ne barre le chemin des portes ni du conduit, le long des marches', wait => {
    const world = new World(directAccueil());
    settle(world, wait);
    for (const route of [[[2.2, 4], [4.8, 3.55], [6.2, 3.6], [8.3, 2.65]], [[2.2, 4], [5.2, 3.85], [8.3, 3.85], [8.3, 2.65]], [[2.2, 4], [5.2, 3.85], [8.3, 3.85], [8.4, 5.25]], [[2.2, 4], [2.9, 5.83], [5.8, 5.83], [6.5, 6.3]]] as const) {
      at(world, 1.7, 4);
      drive(world, route);
      const [x, z] = route.at(-1)!;
      expect(Math.hypot(world.player[0] - x, world.player[2] - z)).toBeLessThan(0.3);
    }
  });
});
