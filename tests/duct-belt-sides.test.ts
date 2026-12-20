// Lot CONDUITS-9 (docs/117, greg 2026-12-20 « tapis roulant et succession d'accélérations ») : la
// vitesse du tapis côté par côté, ou aucun tapis sur un côté.
import { describe, expect, it } from 'vitest';
import { checkFloorPlan, floorPlanEntities, floorPlanRoom, singleRoomPlan } from '../src/content/floor-plan';
import { sideBelt } from '../src/content/duct-belt';
import { floorPlanSchema } from '../src/content/room';
import { roomSchema } from '../src/content/room-migrations';

/** Trois côtés droits : plat, montée de 50 cm, plat. */
const duct = (belt: number, beltSides?: number[]) => floorPlanSchema.parse({
  ...singleRoomPlan(14, 8),
  ducts: [{ id: 'tapis', points: [[-6, 0], [-2, 0], [2, 0], [6, 0]], levels: [0, 0, 0.5, 0.5], incline: true, capped: [false, true], belt, ...(beltSides ? { beltSides } : {}) }],
});
const speeds = (plan: ReturnType<typeof duct>) => floorPlanEntities(plan)
  .filter(item => item.mechanism?.type === 'conveyor')
  .map(item => [item.position[0], (item.mechanism as { speed: number }).speed] as const)
  .sort((a, b) => a[0] - b[0]);

describe('tapis côté par côté (CONDUITS-9)', () => {
  it('la vitesse d’un côté vient de sa liste, sinon de celle du conduit, avec le sens du conduit', () => {
    expect(sideBelt({ belt: -0.8, beltSides: [1.4] }, 0)).toBe(-1.4);
    expect(sideBelt({ belt: -0.8, beltSides: [1.4] }, 2)).toBe(-0.8);
    expect(sideBelt({ belt: 0.8, beltSides: [0] }, 0)).toBe(0);
  });

  it('accélère de côté en côté, la montée comprise, et un côté peut rester sans tapis', () => {
    const plan = duct(0.5, [0.5, 1.4, 2.2]);
    expect(checkFloorPlan(plan)).toEqual([]);
    const all = speeds(plan);
    expect(all.filter(([x]) => x < -2.5).every(([, speed]) => speed === 0.5)).toBe(true);
    expect(all.find(([x]) => Math.abs(x) < 0.1)![1]).toBe(1.4);
    expect(all.filter(([x]) => x > 2.5).every(([, speed]) => speed === 2.2)).toBe(true);
    const none = speeds(duct(0.8, [0]));
    expect(none.every(([x]) => x > -2.4)).toBe(true);
    expect(() => roomSchema.parse(floorPlanRoom(plan, 'tapis', 'Tapis'))).not.toThrow();
  });

  it('R-01 va plus vite sur le côté rapide', async () => {
    const { World } = await import('../src/runtime/world');
    const run = async (beltSides?: number[]) => {
      const base = floorPlanRoom(duct(0.5, beltSides), 'tapis', 'Tapis');
      const world = new World(roomSchema.parse({ ...base, settings: { ...base.settings, robotModes: { allowed: ['compact', 'tall'], start: 'compact' } } }));
      world.player[0] = -5.5;
      world.player[2] = 0;
      for (let i = 0; i < 60; i++) world.drive(0, 0, 1 / 30);
      return world.player[0];
    };
    expect(await run([2.2])).toBeGreaterThan(await run() + 0.8);
  });
});
