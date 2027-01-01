// Lot CONDUITS-31 (docs/117 § 32, greg 2027-01-01 « j'ai la place pour passer dessous mais la collision m'en
// empêche, pareil au-dessus ») : la collision d'un conduit en pente suit sa gaine.
import { describe, expect, it } from 'vitest';
import { floorPlanRoom, singleRoomPlan } from '../src/content/floor-plan';
import { floorPlanSchema } from '../src/content/room';
import { roomSchema } from '../src/content/room-migrations';
import { World } from '../src/runtime/world';

/** Un conduit selon x : à plat à 1,5 m, puis une descente jusqu'au sol de x = -1 à x = 3. */
const room = (axis: 'x' | 'z' = 'x', levels = [1.5, 1.5, 0, 0], belt?: number) => {
  const base = floorPlanRoom(floorPlanSchema.parse({
    ...singleRoomPlan(14, 14, 5), ducts: [{ id: 'c', points: [-5, -1, 3, 5].map(at => (axis === 'x' ? [at, 0] : [0, at])), levels, incline: true, rampless: [true, true], look: 'galva', ...(belt ? { belt } : {}) }],
  }), 'c31', 'C31');
  return roomSchema.parse({ ...base, settings: { ...base.settings, robotModes: { allowed: ['compact', 'tall'], start: 'compact' } } });
};
const at = (axis: 'x' | 'z', along: number, across: number) => (axis === 'x' ? [along, across] : [across, along]) as [number, number];

/** R-01 au volant d'un point à l'autre : où il finit, et le plus haut où il est monté. */
function drive(world: World, [tx, tz]: readonly [number, number], seconds = 12) {
  let high = world.player[1], arrived = false;
  for (let i = 0; i < seconds * 30 && !arrived; i++) {
    const off = Math.atan2(world.player[0] - tx, world.player[2] - tz) - world.heading;
    const error = Math.atan2(Math.sin(off), Math.cos(off));
    world.drive(Math.abs(error) > 0.2 ? 0 : 1, Math.max(-1, Math.min(1, -4 * error)), 1 / 30);
    high = Math.max(high, world.player[1]);
    arrived = Math.hypot(world.player[0] - tx, world.player[2] - tz) < 0.2;
  }
  return { arrived, high, x: world.player[0], y: world.player[1], z: world.player[2] };
}
const placed = (spot: readonly [number, number], y = 0, axis: 'x' | 'z' = 'x', levels?: number[], belt?: number) => {
  const world = new World(room(axis, levels, belt));
  [world.player[0], world.player[1], world.player[2]] = [spot[0], y, spot[1]];
  return world;
};

describe.each(['x', 'z'] as const)('CONDUITS-31 : un conduit en pente selon %s', axis => {
  it('R-01 passe dessous là où sa gaine laisse la place, et y est arrêté où elle ne la laisse plus', () => {
    // Dessous, à 0 : 1,09 m sous la gaine ; à 2,6 : 15 cm.
    expect(drive(placed(at(axis, 0, -2), 0, axis), at(axis, 0, 2))).toMatchObject({ arrived: true, high: 0 });
    expect(drive(placed(at(axis, 2.6, -2), 0, axis), at(axis, 2.6, 2), 6).arrived).toBe(false);
  });

  it('R-01 roule dessus, du plat à la pente et au plat, et remonte, sans tomber dedans', () => {
    const top = 1.5 + 0.39;
    const world = placed(at(axis, -4, 0), top, axis);
    const down = drive(world, at(axis, 4.4, 0));
    expect(down.arrived).toBe(true);
    expect(down.y).toBeCloseTo(0.39, 2);
    expect(world.inDuct).toBe(false);
    const up = drive(world, at(axis, -4, 0));
    expect(up.arrived).toBe(true);
    expect(up.y).toBeCloseTo(top, 2);
  });

  it('dedans, rien ne change : il monte, il descend, et un saut dans la pente ne le sort pas par le toit', () => {
    const world = placed(at(axis, 5.8, 0), 0, axis);
    expect(drive(world, at(axis, 1, 0)).arrived).toBe(true);
    expect(world.inDuct).toBe(true);
    const before = world.player[1];
    expect(world.apply({ type: 'jump' })).toBe(true);
    for (let i = 0; i < 60; i++) world.drive(0, 0, 1 / 30);
    expect(Math.abs(world.player[1] - before)).toBeLessThan(0.1);
  });

  it('de travers sur la gaine, au bord de ses parois, il avance aussi', () => {
    const world = placed(at(axis, -4, 0.25), 1.89, axis);
    expect(drive(world, at(axis, 4.4, 0.25)).arrived).toBe(true);
    expect(drive(world, at(axis, -4, 0.25)).arrived).toBe(true);
  });

  it('un saut dessous se cogne à la gaine, sans entrer dedans', () => {
    // À 1,6 : 47 cm sous la gaine.
    const world = placed(at(axis, 1.6, 0), 0, axis);
    for (let i = 0; i < 5; i++) world.drive(0, 0, 1 / 30);
    world.apply({ type: 'jump', power: 1 });
    let high = 0;
    for (let i = 0; i < 60; i++) {
      world.drive(0, 0, 1 / 30);
      high = Math.max(high, world.player[1]);
    }
    expect(high).toBeLessThan(0.3);
    expect(world.player[1]).toBe(0);
  });

  it('sur une descente trop raide pour être montée, il glisse dessus sans passer au travers', () => {
    const steep = [3, 3, 0, 0];
    const world = placed(at(axis, -3, 0), 3.39, axis, steep);
    for (let i = 0; i < 240; i++) {
      world.drive(1, Math.max(-1, Math.min(1, -4 * Math.sin((axis === 'x' ? -Math.PI / 2 : Math.PI) - world.heading))), 1 / 30);
      expect(world.inDuct).toBe(false);
    }
    expect(world.player[1]).toBeLessThan(0.45);
  });

  it('un tapis dans la pente porte ce qui est posé dessus, pas R-01 arrêté sur le toit', () => {
    const carried = (from: number, y: number, to: number) => {
      const world = placed(at(axis, from, 0), y, axis, undefined, 1.2);
      expect(drive(world, at(axis, to, 0)).arrived).toBe(true);
      for (let i = 0; i < 15; i++) world.drive(0, 0, 1 / 30);
      const [x, , z] = world.player;
      for (let i = 0; i < 30; i++) world.drive(0, 0, 1 / 30);
      return Math.hypot(world.player[0] - x, world.player[2] - z);
    };
    expect(carried(-4, 1.89, 1)).toBeCloseTo(0, 2);
    expect(carried(-4, 1.5, 0)).toBeGreaterThan(0.5);
  });
});
