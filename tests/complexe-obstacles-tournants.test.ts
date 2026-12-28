// Complexe, la barrière et la pale du local perché (docs/224) : leurs obstacles tournent avec elles.
import { describe, expect, it } from 'vitest';
import { World } from '../src/runtime/world';
import { TURNING } from '../src/content/maps/complexe/parties/99-obstacles-tournants';
import { at, direct } from './complexe-kit';

const inRoom = (x: number, z: number) => {
  const world = new World(direct());
  at(world, x, z, -Math.PI / 2);
  world.player[1] = 1.5;
  return world;
};
const east = (world: World, seconds: number, x = 1) => { for (let i = 0; i < seconds * 30; i++) world.step(x, 0, 1 / 30); };

describe('Complexe, les obstacles qui tournent', () => {
  it('joué : la barrière baissée arrête R-01, levée elle le laisse entrer', () => {
    const world = inRoom(7.2, 9.5);
    east(world, 2.5);
    expect(world.player[0]).toBeLessThan(7.66);
    expect(world.player[1]).toBeCloseTo(1.5, 2);
    east(world, 1.7);
    expect(world.player[0]).toBeGreaterThan(7.8);
  });

  it('joué : la pale s’arrête devant R-01, et repart quand il s’en va', () => {
    const world = inRoom(9.5, 9.5);
    east(world, 8, 0);
    const angle = () => world.animation!.turns.get(TURNING.blade)!.angles[1];
    const stopped = angle();
    east(world, 1, 0);
    expect(angle()).toBe(stopped);
    at(world, 9.7, 8.3);
    east(world, 1, 0);
    expect(angle()).not.toBe(stopped);
  });
});
