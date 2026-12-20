// Lot CONDUITS-7b (docs/117, greg 2026-12-20 « succession de plans pas trop brute pour joueur/caméra ») :
// un pli entre deux pentes adouci en deux plis moitié moins marqués.
import { describe, expect, it } from 'vitest';
import { checkFloorPlan, floorPlanRoom, singleRoomPlan } from '../src/content/floor-plan';
import { insertDuctPoint, removeDuctPoint, softenDuctPoint } from '../src/content/floor-plan-ops';
import { floorPlanSchema } from '../src/content/room';
import { roomSchema } from '../src/content/room-migrations';

const chain = (extra: Record<string, unknown> = {}) => floorPlanSchema.parse({
  ...singleRoomPlan(12, 8),
  ducts: [{ id: 'conduit-1', points: [[-4, 0], [0, 0], [4, 0]], levels: [0, 0.3, 1.5], incline: true, capped: [false, true], ...extra }],
});

describe('pli de pente adouci (CONDUITS-7b)', () => {
  it('remplace le point par deux points à 80 cm, reliés par la pente moyenne', () => {
    const made = softenDuctPoint(chain(), 'conduit-1', 1);
    if ('reason' in made) throw new Error(made.reason);
    const duct = made.plan.ducts[0]!;
    expect(duct.points).toEqual([[-4, 0], [-0.8, 0], [0.8, 0], [4, 0]]);
    expect(duct.levels).toEqual([0, 0.24, 0.54, 1.5]);
    // Pentes : 7,5 %, puis la moyenne 18,75 %, puis 30 %.
    expect((duct.levels![2]! - duct.levels![1]!) / 1.6).toBeCloseTo((0.075 + 0.3) / 2);
    expect(checkFloorPlan(made.plan)).toEqual([]);
  });

  it('refuse un coin, deux pentes égales ou des côtés trop courts', () => {
    expect(softenDuctPoint(chain(), 'conduit-1', 0)).toHaveProperty('reason');
    const even = floorPlanSchema.parse({ ...singleRoomPlan(12, 8), ducts: [{ id: 'c', points: [[-4, 0], [0, 0], [4, 0]], levels: [0, 0.4, 0.8], incline: true }] });
    expect(softenDuctPoint(even, 'c', 1)).toHaveProperty('reason');
    const corner = floorPlanSchema.parse({ ...singleRoomPlan(12, 8), ducts: [{ id: 'c', points: [[-4, 0], [0, 0], [0, 3]], levels: [0, 0.4, 0.4], incline: true }] });
    expect(softenDuctPoint(corner, 'c', 1)).toHaveProperty('reason');
  });

  it('garde pente glissante et vitesse de tapis sur les bons côtés', () => {
    const made = softenDuctPoint(chain({ slick: [1], belt: 0.5, beltSides: [0.5, 1.4] }), 'conduit-1', 1);
    if ('reason' in made) throw new Error(made.reason);
    expect(made.plan.ducts[0]).toMatchObject({ slick: [2], beltSides: [0.5, 0.5, 1.4] });
    const inserted = insertDuctPoint(chain({ slick: [1], belt: 0.5, beltSides: [0.5, 1.4] }), 'conduit-1', 0, [-2, 0]);
    if ('reason' in inserted) throw new Error(inserted.reason);
    expect(inserted.plan.ducts[0]).toMatchObject({ slick: [2], beltSides: [0.5, 0.5, 1.4] });
    const removed = removeDuctPoint(inserted.plan, 'conduit-1', 1);
    if ('reason' in removed) throw new Error(removed.reason);
    expect(removed.plan.ducts[0]).toMatchObject({ slick: [1], beltSides: [0.5, 1.4] });
  });

  it('R-01 monte tout le conduit adouci', async () => {
    const made = softenDuctPoint(chain(), 'conduit-1', 1);
    if ('reason' in made) throw new Error(made.reason);
    const { World } = await import('../src/runtime/world');
    const base = floorPlanRoom(made.plan, 'pli', 'Pli');
    const world = new World(roomSchema.parse({ ...base, settings: { ...base.settings, robotModes: { allowed: ['compact', 'tall'], start: 'compact' } } }));
    world.player[0] = -4.6;
    world.player[2] = 0;
    let highest = 0;
    for (let i = 0; i < 900 && world.player[0] < 3.5; i++) {
      world.step(1, 0, 1 / 30);
      highest = Math.max(highest, world.player[1]);
    }
    expect(highest).toBeGreaterThan(1.3);
  });
});
