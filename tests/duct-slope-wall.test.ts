// Une pente raide de conduit qui traversait un mur coinçait R-01 replié : déjà à la hauteur de son
// bout le plus haut, il touchait le dessus du trou pendant que l'autre bout était encore dessous.
import { describe, expect, it } from 'vitest';
import { checkFloorPlan, floorPlanRoom, singleRoomPlan } from '../src/content/floor-plan';
import { wallHoles } from '../src/content/floor-plan-ducts';
import { floorPlanSchema } from '../src/content/room';
import { roomSchema } from '../src/content/room-migrations';
import { World } from '../src/runtime/world';

type P = [number, number];
/** Deux pièces séparées par un mur en x = 0, un conduit en pente de `from` à `to` au travers. */
function plan(from: number, to: number, high: number, back = false) {
  const base = singleRoomPlan(16, 16);
  const room = base.rooms[0]!;
  const points: P[] = [[from - 1.5, 0], [from, 0], [to, 0], [to + 1.5, 0]];
  const levels = [0, 0, high, high];
  if (back) {
    points.reverse();
    levels.reverse();
  }
  return floorPlanSchema.parse({
    ...base,
    rooms: [{ ...room, id: 'gauche', x: -8, z: -8, width: 8, depth: 16 }, { ...room, id: 'droite', x: 0, z: -8, width: 8, depth: 16 }],
    ducts: [{ id: 'c', points, levels, incline: true, rampless: [true, true] }],
  });
}

function drive(from: number, to: number, high: number, back: boolean) {
  const layout = plan(from, to, high, back);
  expect(checkFloorPlan(layout)).toEqual([]);
  const base = floorPlanRoom(layout, 'conduit', 'Conduit');
  const world = new World(roomSchema.parse({ ...base, settings: { ...base.settings, robotModes: { allowed: ['compact', 'tall'], start: 'compact' } } }));
  const { points, levels } = layout.ducts[0]!;
  const way = back ? -1 : 1;
  world.player[0] = points[0]![0] + way * 0.25;
  world.player[1] = levels![0]!;
  world.player[2] = 0;
  world.heading = Math.atan2(-way, 0);
  for (let tick = 0; tick < 1500; tick++) {
    if (Math.abs(points[3]![0] - world.player[0]) < 0.6) return true;
    world.drive(1, 0, 1 / 30);
  }
  return false;
}

describe('conduit en pente à travers un mur : R-01 passe', () => {
  for (const [name, from, to, high] of [
    ['pente douce', -3, 3, 0.6], ['pente raide', -3, 3, 2], ['pente la plus raide', -1.5, 1.5, 1.2],
    ['mur près du bas', -0.5, 5, 2], ['mur près du haut', -5, 0.9, 2],
  ] as const) {
    it(`${name}, en montant et en descendant`, () => {
      expect(drive(from, to, high, false)).toBe(true);
      expect(drive(from, to, high, true)).toBe(true);
    });
  }

  it('sur une pente douce, le trou du mur suit la coque, dalle comprise', () => {
    const { ducts, wall } = plan(-3, 3, 0.6);
    const [hole] = wallHoles(ducts, 'z', 0, -8, 8, wall);
    expect(hole!.top - hole!.bottom).toBeCloseTo(0.05 + 0.34 + 0.05 + wall * 0.6 / 5.3, 2);
  });
});
