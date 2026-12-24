import { describe, expect, it } from 'vitest';
import { UP } from '../src/content/maps/complexe/commun';
import { STAIRS_FOOT } from '../src/content/maps/complexe/parties/99-escalier-humain';
import { World } from '../src/runtime/world';
import { at, direct, settle } from './complexe-kit';

// Complexe, lot RIG-18 (greg 2026-12-24): three human steps on ZIA's storey, walked up in humanoid.
describe('Complexe, marches humaines (RIG-18)', () => {
  const start = (mode: 'tall' | 'humanoid') => {
    const world = new World(direct());
    at(world, STAIRS_FOOT.x + 0.6, STAIRS_FOOT.z, Math.PI / 2);
    world.player[1] = UP;
    world.apply({ type: 'mode', mode });
    settle(world);
    return world;
  };

  it('joué : l’humanoïde monte jusqu’au palier en marchant, puis redescend à reculons', () => {
    const world = start('humanoid');
    expect(world.body.mode).toBe('humanoid');
    let walked = 0;
    for (let i = 0; i < 300 && world.player[0] > STAIRS_FOOT.landing; i++) { world.drive(1, 0, 1 / 30, false); if (world.stairsUnder()) walked++; }
    expect(world.player[1]).toBeCloseTo(UP + STAIRS_FOOT.top, 2);
    expect(walked).toBeGreaterThan(10);
    for (let i = 0; i < 300 && world.player[0] < STAIRS_FOOT.x + 0.5; i++) world.drive(-1, 0, 1 / 30, false);
    settle(world);
    expect(world.player[1]).toBeCloseTo(UP, 2);
  });

  it('joué : le tank debout reste au pied', () => {
    const world = start('tall');
    for (let i = 0; i < 90; i++) world.drive(1, 0, 1 / 30, false);
    expect(world.player[1]).toBeCloseTo(UP, 2);
  });
});
