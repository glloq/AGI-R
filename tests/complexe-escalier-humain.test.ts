import { describe, expect, it } from 'vitest';
import humanStairs, { STAIRS_FOOT } from './fixtures/maps/complexe-valides/99-escalier-humain';
import { withoutClerk } from './fixtures/maps/complexe-valides';
import { World } from '../src/runtime/world';
import { complexeOf } from '../src/content/maps/complexe';
import { complexePlan } from '../src/content/maps/complexe/commun';
import { withRobotStart } from '../src/apps/robot-settings';
import { roomSchema } from '../src/content/room-migrations';
import { at, settle } from './complexe-kit';

// Complexe, lot RIG-18 (greg 2026-12-24): three human steps, walked up in humanoid. Validated (docs/178): put back
// alone on the current map, for the unboxing station stood where R-01 runs up; CLERK's counter (CLERK-1) stands there now, and steps aside too.
describe('Complexe, marches humaines (RIG-18)', () => {
  const start = (mode: 'tall' | 'humanoid') => {
    const world = new World(roomSchema.parse(withRobotStart(withoutClerk(complexeOf(complexePlan(), 'complexe-marches', [humanStairs])), 'direct')));
    at(world, STAIRS_FOOT.x - 0.5, STAIRS_FOOT.z, -Math.PI / 2);
    world.apply({ type: 'mode', mode });
    settle(world);
    return world;
  };

  it('joué : l’humanoïde monte jusqu’au palier en marchant, puis redescend à reculons', () => {
    const world = start('humanoid');
    expect(world.body.mode).toBe('humanoid');
    let walked = 0;
    for (let i = 0; i < 300 && world.player[0] < STAIRS_FOOT.landing; i++) { world.drive(1, 0, 1 / 30, false); if (world.stairsUnder()) walked++; }
    expect(world.player[1]).toBeCloseTo(STAIRS_FOOT.top, 2);
    expect(walked).toBeGreaterThan(10);
    for (let i = 0; i < 300 && world.player[0] > STAIRS_FOOT.x - 0.4; i++) world.drive(-1, 0, 1 / 30, false);
    settle(world);
    expect(world.player[1]).toBeCloseTo(0, 2);
  });

  it('joué : le tank debout reste au pied', () => {
    const world = start('tall');
    for (let i = 0; i < 90; i++) world.drive(1, 0, 1 / 30, false);
    expect(world.player[1]).toBeCloseTo(0, 2);
  });
});
