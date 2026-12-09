import { expect, it } from 'vitest';
import { heightsRoom, LEVELS } from './fixtures/scenes/heights-room';
import { World } from '../src/runtime/world';

const at = (world: World, x: number, y: number, z: number) => {
  world.player.splice(0, 3, x, y, z);
  expect(world.canSpawn([x, y, z]), `(${x}, ${y}, ${z})`).toBe(true);
};
/** Drives along a world direction for `seconds` (30 ticks per second). */
const go = (world: World, x: number, z: number, seconds: number) => {
  for (let tick = 0; tick < seconds * 30; tick++) world.step(x, z, 1 / 30);
};

it('monte l’escalier jusqu’à la mezzanine, puis le second escalier et la passerelle jusqu’au sommet', () => {
  const world = new World(heightsRoom());
  at(world, -4.1, 0, 3.4);
  go(world, 0, -1, 3);
  expect(world.player[1]).toBeCloseTo(LEVELS.mezzanine, 6);
  expect(world.player[2]).toBeLessThan(1);
  // On the mezzanine, west of the second flight: east up the stairs, across the gangway.
  at(world, -5, LEVELS.mezzanine, -4.2);
  go(world, 1, 0, 2.5);
  expect(world.player[1]).toBeCloseTo(LEVELS.summit, 6);
  go(world, 1, 0, 5);
  expect(world.player[0]).toBeGreaterThan(2.6);
  expect(world.player[1]).toBeCloseTo(LEVELS.summit, 6);
});

it('passe sous la mezzanine, et tombe du coin sans garde-corps', () => {
  const world = new World(heightsRoom());
  at(world, -1.5, 0, -3);
  go(world, -1, 0, 2.5);
  expect(world.player[0]).toBeLessThan(-3.5);
  expect(world.player[1]).toBe(0);
  // Rails hold the robot on the deck (beside the stairs opening)…
  at(world, -3, LEVELS.mezzanine, 0.3);
  go(world, 0, 1, 2);
  expect(world.player[1]).toBeCloseTo(LEVELS.mezzanine, 6);
  // …but not at the unguarded corner.
  at(world, -5.42, LEVELS.mezzanine, 0.5);
  go(world, 0, 1, 3);
  expect(world.player[2]).toBeGreaterThan(1.2);
  expect(world.player[1]).toBe(0);
});

it('l’ascenseur cyclique porte le robot au sommet', () => {
  const world = new World(heightsRoom());
  at(world, 4.2, 0.06, -0.95);
  let highest = 0;
  for (let tick = 0; tick < 30 * 12; tick++) {
    world.step(0, 0, 1 / 30);
    highest = Math.max(highest, world.player[1]);
  }
  expect(highest).toBeCloseTo(LEVELS.summit, 2);
});

it('l’interrupteur éclaire le dessous, le module monté au sommet allume son projecteur', () => {
  const world = new World(heightsRoom());
  expect(world.active('under-light')).toBe(false);
  at(world, -5.4, LEVELS.mezzanine, -1.1);
  expect(world.interact('mezzanine-switch')).toBe(true);
  expect(world.active('under-light')).toBe(true);
  at(world, -5.2, 0, -3.8);
  expect(world.interact('summit-module')).toBe(true);
  expect(world.carriedItem).toBe('summit-module');
  at(world, 5.2, LEVELS.summit, -2.8);
  expect(world.interact('summit-socket')).toBe(true);
  expect(world.active('summit-light')).toBe(true);
  expect(world.active('summit-lamp')).toBe(true);
});

it('un bloc poussé par le coin sans garde-corps tombe sur la plaque de réception', () => {
  const world = new World(heightsRoom());
  expect(world.active('drop-lamp')).toBe(false);
  at(world, -5.75, LEVELS.mezzanine, -0.2);
  for (let push = 0; push < 30 && world.position(world.room.entities.find(entity => entity.id === 'drop-block')!)[1] > 1; push++) {
    const block = world.room.entities.find(entity => entity.id === 'drop-block')!;
    const [, , z] = world.position(block);
    world.player.splice(0, 3, -5.75, LEVELS.mezzanine, z - 0.45);
    expect(world.interact('drop-block'), `poussée ${push + 1}`).toBe(true);
  }
  const block = world.room.entities.find(entity => entity.id === 'drop-block')!;
  const [, y, z] = world.position(block);
  expect(y).toBeCloseTo(0.14, 6);
  expect(z).toBeGreaterThan(1.1);
  expect(world.active('drop-lamp')).toBe(true);
});

it('la caisse poussée sur l’ascenseur cyclique monte au sommet et se pousse sur la plaque', () => {
  const world = new World(heightsRoom());
  const crate = world.room.entities.find(entity => entity.id === 'cargo-block')!;
  const push = (y: number, label: string) => {
    const [x, , z] = world.position(crate);
    world.player.splice(0, 3, x, y, z + 0.45);
    expect(world.interact('cargo-block'), label).toBe(true);
  };
  // While the lift waits at the bottom: fifteen presses of E (5 cm each) north onto the platform centre.
  for (let i = 0; i < 15; i++) push(0, `au sol ${i + 1}`);
  expect(world.position(crate)[2]).toBeCloseTo(-0.65, 6);
  expect(world.position(crate)[1]).toBeCloseTo(0.06 + 0.14, 6);
  // Ride alone to the top (dwell 3 s, then 2.34 m at 0.5 m/s), the robot far away.
  world.player.splice(0, 3, 0, 0, 3.4);
  for (let tick = 0; tick < 30 * 8 && world.position(crate)[1] < LEVELS.summit + 0.14 - 1e-6; tick++) world.step(0, 0, 1 / 30);
  expect(world.position(crate)[1]).toBeCloseTo(LEVELS.summit + 0.14, 6);
  // From the platform, pushed north across the deck onto the plate.
  for (let i = 0; i < 35 && !world.active('cargo-lamp'); i++) push(LEVELS.summit, `au sommet ${i + 1}`);
  expect(world.position(crate)[1]).toBeCloseTo(LEVELS.summit + 0.14, 6);
  expect(world.active('cargo-lamp')).toBe(true);
});
