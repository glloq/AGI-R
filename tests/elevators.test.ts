import { expect, test } from 'vitest';
import { elevatorRoom } from './fixtures/scenes/elevator-lab';
import { World } from '../src/runtime/world';

const tick = (world: World, ticks: number, throttle = 0) => {
  for (let i = 0; i < ticks; i++) world.drive(throttle, 0, 1 / 30);
};
const liftTop = (world: World, id: string) => {
  const lift = world.room.entities.find(entity => entity.id === id)!;
  return world.position(lift)[1] + lift.size[1] / 2;
};

test('l’ascenseur cyclique attend, monte, attend puis redescend', () => {
  const world = new World(elevatorRoom());
  expect(liftTop(world, 'lift-cycle')).toBeCloseTo(0.06, 6);
  tick(world, 30);
  expect(liftTop(world, 'lift-cycle')).toBeCloseTo(0.06, 6);
  tick(world, 30 + 70);
  expect(liftTop(world, 'lift-cycle')).toBeCloseTo(0.9, 6);
  expect(world.active('lift-cycle')).toBe(true);
  expect(world.active('cycle-lamp')).toBe(true);
  tick(world, 60 + 70);
  expect(liftTop(world, 'lift-cycle')).toBeCloseTo(0.06, 6);
});

test('l’ascenseur à bouton monte le robot jusqu’à la mezzanine et redescend après le délai', () => {
  const world = new World(elevatorRoom());
  world.player.splice(0, 3, -1.8, 0, 0.55);
  expect(world.apply({ type: 'interact', entity: 'call-button' })).toBe(true);
  world.player.splice(0, 3, -1.8, 0.06, -1.1);
  tick(world, 90);
  expect(liftTop(world, 'lift-call')).toBeCloseTo(0.9, 6);
  expect(world.player[1]).toBeCloseTo(0.9, 6);
  // Drive off onto the mezzanine.
  world.heading = 0;
  tick(world, 30, 1);
  expect(world.player[2]).toBeLessThan(-1.55);
  expect(world.player[1]).toBeCloseTo(0.9, 6);
  tick(world, 200);
  expect(liftTop(world, 'lift-call')).toBeCloseTo(0.06, 6);
  expect(world.player[1]).toBeCloseTo(0.9, 6);
});

test('l’ascenseur automatique monte sous le robot et ne redescend pas sur lui', () => {
  const world = new World(elevatorRoom());
  world.player.splice(0, 3, 1.8, 0.06, -1.1);
  tick(world, 90);
  expect(world.player[1]).toBeCloseTo(0.9, 6);
  // The robot goes under the raised platform before it comes back down: the lift stops above it.
  const under = new World(elevatorRoom());
  under.player.splice(0, 3, 1.8, 0.06, -1.1);
  tick(under, 90);
  under.player.splice(0, 3, 1.8, 0, -1.1);
  tick(under, 200);
  expect(liftTop(under, 'lift-auto') - 0.06).toBeGreaterThanOrEqual(under.body.height - 1e-6);
  const snapshot = under.snapshot();
  expect(World.restore(elevatorRoom(), JSON.parse(JSON.stringify(snapshot)))?.snapshot()).toEqual(snapshot);
});

test('un ascenseur s’arrête contre un solide sur sa trajectoire', () => {
  const room = elevatorRoom();
  // A crate hanging across the cycle lift shaft, its underside at 0.4 m.
  const crate = { id: 'crate', label: 'Caisse', position: [0, 0.5, -1.1], size: [0.4, 0.2, 0.4], color: '#a0703c', solid: true };
  const world = new World({ ...room, entities: [...room.entities, crate] });
  for (let i = 0; i < 200; i++) world.drive(0, 0, 1 / 30);
  expect(liftTop(world, 'lift-cycle')).toBeLessThanOrEqual(0.4 + 1e-6);
  expect(liftTop(world, 'lift-cycle')).toBeGreaterThan(0.35);
  expect(world.active('lift-cycle')).toBe(false);
});

test('T9 : « riding » vaut 1 tant que l’ascenseur monte le robot immobile, 0 à l’arrêt, -1 s’il redescend avec lui (lecture seule)', () => {
  const world = new World(elevatorRoom());
  world.player.splice(0, 3, 1.8, 0.06, -1.1);
  const seen: number[] = [];
  for (let i = 0; i < 90; i++) { world.drive(0, 0, 1 / 30); seen.push(world.riding); }
  expect(seen).toContain(1);
  expect(seen).not.toContain(-1);
  expect(world.player[1]).toBeCloseTo(0.9, 6);
  expect(world.riding).toBe(0);
  // The cyclic lift brings a rider down again.
  const cycle = new World(elevatorRoom());
  const pad = cycle.room.entities.find(entity => entity.id === 'lift-cycle')!;
  const [x, , z] = cycle.position(pad);
  cycle.player.splice(0, 3, x, 0.06, z);
  const ways = new Set<number>();
  for (let i = 0; i < 300; i++) { cycle.drive(0, 0, 1 / 30); ways.add(cycle.riding); }
  expect([...ways].sort()).toEqual([-1, 0, 1]);
  // Driving on flat ground is never a ride.
  const flat = new World(elevatorRoom());
  flat.player.splice(0, 3, 0, 0, 0);
  for (let i = 0; i < 30; i++) { flat.drive(1, 0, 1 / 30); expect(flat.riding).toBe(0); }
});
