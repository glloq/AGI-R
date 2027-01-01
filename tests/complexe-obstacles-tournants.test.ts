// Complexe, la barrière et la pale du local perché (docs/224) : leurs obstacles tournent avec elles.
import { describe, expect, it } from 'vitest';
import { World } from '../src/runtime/world';
import { TURNING } from './fixtures/maps/complexe-valides-accueil/99-obstacles-tournants';
import { at, directAccueil } from './complexe-kit';

const inRoom = (x: number, z: number) => {
  const world = new World(directAccueil());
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

  it('joué : la pale pousse la caisse et continue de tourner', () => {
    const world = inRoom(7.2, 9.5);
    const crate = world.room.entities.find(entity => entity.id === TURNING.crate)!;
    const from = [...world.position(crate)];
    let still = 0, last = NaN;
    for (let i = 0; i < 900; i++) {
      world.step(0, 0, 1 / 30);
      const now = world.animation!.turns.get(TURNING.blade)!.angles[1];
      still = now === last ? still + 1 : 0;
      last = now;
    }
    expect(still).toBe(0);
    const [x, y, z] = world.position(crate);
    expect(Math.hypot(x - from[0]!, z - from[2]!)).toBeGreaterThan(0.1);
    expect(y).toBeCloseTo(from[1]!, 2);
  });

  it('joué : la dalle de l’étage de ZIA lève R-01 et le repose', () => {
    const world = new World(directAccueil());
    at(world, 7.7, 3.3, 0);
    world.player[1] = 3.03;
    let highest = 0;
    for (let i = 0; i < 270; i++) { world.step(0, 0, 1 / 30); highest = Math.max(highest, world.player[1]); }
    expect(highest).toBeGreaterThan(3.4);
    expect(world.player[1]).toBeLessThan(3.1);
    expect(world.player[2]).toBeCloseTo(3.3, 1);
  });
});
