// Complexe, la barrière de la plateforme à l'étage de ZIA (greg, 2027-01-01, point 23) : une vraie barrière.
import { describe, expect, it } from 'vitest';
import { World } from '../src/runtime/world';
import { CARRIER_TEST } from '../src/content/maps/complexe/parties/99-robot-porteur';
import { UP } from '../src/content/maps/complexe/commun';
import { at, direct, settle } from './complexe-kit';

const south = (world: World, seconds: number, z = 1) => { for (let i = 0; i < seconds * 30; i++) world.step(0, z, 1 / 30); };
const upstairs = (mode: 'compact' | 'tall' | 'humanoid', x: number) => {
  const world = new World(direct());
  world.apply({ type: 'mode', mode });
  settle(world, 3);
  at(world, x, 5.9, Math.PI);
  world.player[1] = UP;
  return world;
};

describe('Complexe, la barrière de la plateforme', () => {
  it.each(['compact', 'tall', 'humanoid'] as const)('joué : baissée, elle arrête R-01 (%s)', mode => {
    for (const x of [2, 2.4, 2.72]) {
      const world = upstairs(mode, x);
      south(world, 3);
      expect(world.player[1]).toBeCloseTo(UP, 1);
      expect(world.player[2]).toBeLessThan(6.9);
    }
  });

  it.each(['compact', 'tall', 'humanoid'] as const)('joué : R-01 (%s) monte par la plateforme, la barrière se lève, puis se rabaisse derrière lui', mode => {
    const world = upstairs(mode, 2.37);
    at(world, 2.37, 7.64, 0);
    world.player[1] = 0.06;
    settle(world, 0.3);
    expect(world.active(CARRIER_TEST.gate)).toBe(false);
    expect(world.apply({ type: 'call-lift', entity: CARRIER_TEST.lift, stop: 1 })).toBe(true);
    for (let i = 0; i < 300 && !world.active(CARRIER_TEST.gate); i++) world.step(0, 0, 1 / 30);
    south(world, 2, -1);
    expect(world.player[2]).toBeLessThan(6.6);
    expect(world.player[1]).toBeCloseTo(UP, 1);
    settle(world, 8);
    expect(world.active(CARRIER_TEST.gate)).toBe(false);
    south(world, 3);
    expect(world.player[2]).toBeLessThan(6.9);
    expect(world.player[1]).toBeCloseTo(UP, 1);
  });
});
