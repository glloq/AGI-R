// Lot CONDUITS-10 (docs/117, greg 2026-12-20 « cul de sac monté trop abrupte qui fait glisser le
// robot ») : une pente glissante dans un conduit, rampe lisse même raide, où R-01 glisse en arrière.
import { describe, expect, it } from 'vitest';
import { checkFloorPlan, floorPlanEntities, floorPlanRoom, singleRoomPlan } from '../src/content/floor-plan';
import { sideClimb } from '../src/content/floor-plan-ducts';
import { floorPlanSchema } from '../src/content/room';
import { roomSchema } from '../src/content/room-migrations';

const plan = (slick: boolean, rise = 0.9) => floorPlanSchema.parse({
  ...singleRoomPlan(12, 8),
  ducts: [{ id: 'conduit-1', points: [[-3, 0], [0, 0], [2, 0]], levels: [0, rise, rise], incline: true, capped: [false, true], ...(slick ? { slick: [0] } : {}) }],
});

async function climb(slick: boolean, rise = 0.9) {
  const { World } = await import('../src/runtime/world');
  const base = floorPlanRoom(plan(slick, rise), 'pente', 'Pente');
  const world = new World(roomSchema.parse({ ...base, settings: { ...base.settings, robotModes: { allowed: ['compact', 'tall'], start: 'compact' } } }));
  world.player[0] = -3.6;
  world.player[2] = 0;
  world.heading = -Math.PI / 2;
  let highest = 0;
  for (let i = 0; i < 300; i++) {
    world.drive(1, 0, 1 / 30);
    highest = Math.max(highest, world.player[1]);
  }
  // Let go: on a slippery slope it slides back down.
  for (let i = 0; i < 150; i++) world.drive(0, 0, 1 / 30);
  return { highest, end: world.player[1] };
}

describe('pente glissante (CONDUITS-10)', () => {
  it('reste une rampe lisse, huilée, au-delà de 30 cm par mètre, et la salle reste valide', () => {
    const slick = plan(true);
    expect(sideClimb(slick.ducts[0]!, 0)!.stairs).toBe(false);
    expect(sideClimb(plan(false).ducts[0]!, 0)!.stairs).toBe(true);
    expect(checkFloorPlan(slick)).toEqual([]);
    const ramp = floorPlanEntities(slick).find(item => item.id === 'plan-duct-conduit-1-climb-1')!;
    expect(ramp).toMatchObject({ shape: 'ramp', physics: { material: 'oily' } });
    expect(ramp.label).toContain('Pente glissante');
    expect(() => roomSchema.parse(floorPlanRoom(slick, 'pente', 'Pente'))).not.toThrow();
  });

  it('R-01 monte les marches, mais glisse en arrière sur la pente glissante', async () => {
    const steps = await climb(false);
    expect(steps.highest).toBeGreaterThan(0.85);
    const slick = await climb(true);
    expect(slick.highest).toBeLessThan(0.6);
    expect(slick.end).toBeLessThan(0.1);
  });
});
