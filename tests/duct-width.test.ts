// Lot CONDUITS-11 (docs/117, greg 2026-12-20 « tous les types de conduites à plusieurs tailles ») :
// la largeur intérieure d'un conduit au choix, de 50 cm à 1,20 m.
import { describe, expect, it } from 'vitest';
import { checkFloorPlan, floorPlanEntities, floorPlanRoom, singleRoomPlan } from '../src/content/floor-plan';
import { ductFootprint } from '../src/content/floor-plan-ducts';
import { setDuctWidth } from '../src/content/floor-plan-ops';
import { floorPlanSchema } from '../src/content/room';
import { roomSchema } from '../src/content/room-migrations';

const wide = (width?: number) => floorPlanSchema.parse({
  ...singleRoomPlan(10, 8),
  ducts: [{ id: 'conduit-1', points: [[-3, 0], [3, 0]], levels: [0, 0.6], incline: true, capped: [false, true], ...(width ? { width } : {}) }],
});

describe('largeur des conduits (CONDUITS-11)', () => {
  it('élargit l’intérieur, la coque et la rampe', () => {
    expect(ductFootprint(wide().ducts[0]!)[0]!.depth).toBeCloseTo(0.7);
    const plan = wide(1);
    expect(ductFootprint(plan.ducts[0]!)[0]!.depth).toBeCloseTo(1.1);
    expect(checkFloorPlan(plan)).toEqual([]);
    const ramp = floorPlanEntities(plan).find(item => item.id === 'plan-duct-conduit-1-climb-1')!;
    expect(ramp.size[2]).toBeCloseTo(1);
    expect(() => roomSchema.parse(floorPlanRoom(plan, 'large', 'Large'))).not.toThrow();
  });

  it('change la largeur d’un conduit posé, et revient à 60 cm sans champ', () => {
    const made = setDuctWidth(wide(), 'conduit-1', 0.8);
    if ('reason' in made) throw new Error(made.reason);
    expect(made.plan.ducts[0]!.width).toBe(0.8);
    const back = setDuctWidth(made.plan, 'conduit-1', 0.6);
    if ('reason' in back) throw new Error(back.reason);
    expect(back.plan.ducts[0]).not.toHaveProperty('width');
  });

  it('refuse un embranchement de largeur différente', () => {
    const plan = floorPlanSchema.parse({
      ...singleRoomPlan(10, 8),
      ducts: [
        { id: 'a', points: [[-3, 0], [3, 0]], capped: [true, true] },
        { id: 'b', points: [[0, 3], [0, 0]], width: 1, capped: [true, false] },
      ],
    });
    expect(checkFloorPlan(plan).join(' ')).toContain('même largeur');
  });

  it('R-01 debout monte la pente d’un conduit d’un mètre de large et de haut', async () => {
    const { World } = await import('../src/runtime/world');
    const plan = floorPlanSchema.parse({ ...wide(1), ducts: wide(1).ducts.map(duct => ({ ...duct, height: 1 })) });
    expect(checkFloorPlan(plan)).toEqual([]);
    const base = floorPlanRoom(plan, 'large', 'Large');
    const world = new World(roomSchema.parse({ ...base, settings: { ...base.settings, robotModes: { allowed: ['tall', 'compact'], start: 'tall' } } }));
    world.player[0] = -3.6;
    world.player[2] = 0.25;
    let highest = 0;
    for (let i = 0; i < 600 && world.player[0] < 2.4; i++) {
      world.step(1, 0, 1 / 30);
      highest = Math.max(highest, world.player[1]);
    }
    expect(highest).toBeGreaterThan(0.5);
  });
});
