import { expect, it } from 'vitest';
import { createClosedRoom } from '../src/content/room-builder';
import { World } from '../src/runtime/world';

const dt = 1 / 30;
const room = () => new World(createClosedRoom('drive-test', 'Pilotage', { width: 4, depth: 4, height: 2.4 }));

it('pivote progressivement sur place puis freine la rotation au relâchement', () => {
  const world = room();
  world.drive(0, 1, dt);
  expect(world.heading).toBeCloseTo(-0.00667, 4);
  expect(world.player).toEqual([0, 0, 0]);
  for (let tick = 0; tick < 15; tick++) world.drive(0, 1, dt);
  const heading = world.heading;
  for (let tick = 0; tick < 15; tick++) world.drive(0, 0, dt);
  expect(world.heading).toBeLessThan(heading);
  expect(world.heading - heading).toBeGreaterThan(-0.2);
  const stopped = world.heading;
  world.drive(0, 0, dt);
  expect(world.heading).toBeCloseTo(stopped);
});

it('avance puis recule dans son axe sans demi-tour et respecte un mur', () => {
  const world = room();
  world.heading = -Math.PI / 2;
  for (let tick = 0; tick < 120; tick++) world.drive(1, 0, dt);
  expect(world.player[0]).toBeGreaterThan(1.6);
  expect(world.player[0]).toBeLessThanOrEqual(1.8);
  const atWall = world.player[0];
  for (let tick = 0; tick < 30; tick++) world.drive(-1, 0, dt);
  expect(world.player[0]).toBeLessThan(atWall - 0.25);
  expect(world.player[2]).toBeCloseTo(0);
  expect(world.heading).toBeCloseTo(-Math.PI / 2);
});

it('braque dans le même sens en avançant et en reculant', () => {
  const forward = room();
  const backward = room();
  for (let tick = 0; tick < 12; tick++) {
    forward.drive(1, 1, dt);
    backward.drive(-1, 1, dt);
    expect(forward.heading).toBeCloseTo(backward.heading);
  }
  expect(forward.player[0]).toBeGreaterThan(0);
  expect(forward.player[2]).toBeLessThan(0);
  expect(backward.player[0]).toBeLessThan(0);
  expect(backward.player[2]).toBeGreaterThan(0);
});

it('lit les commandes par position physique pour AZERTY, QWERTY et les claviers non latins', async () => {
  const { controlKey } = await import('../src/apps/controls');
  expect(controlKey({ code: 'KeyW', key: 'z' })).toBe('z');
  expect(controlKey({ code: 'KeyW', key: 'w' })).toBe('z');
  expect(controlKey({ code: 'KeyA', key: 'a' })).toBe('q');
  expect(controlKey({ code: 'KeyQ', key: 'a' })).toBe('a');
  expect(controlKey({ code: 'KeyQ', key: 'q' })).toBe('a');
  expect(controlKey({ code: 'KeyW', key: 'ц' })).toBe('z');
  // HJ-3: the digits above the driving keys choose the mode, read as digits on AZERTY too (no Maj).
  expect(controlKey({ code: 'Digit1', key: '&' })).toBe('1');
  expect(controlKey({ code: 'Digit3', key: '"' })).toBe('3');
  expect(controlKey({ code: 'KeyE', key: 'E' })).toBe('e');
  expect(controlKey({ code: 'ArrowUp', key: 'ArrowUp' })).toBe('arrowup');
});

it('ne signale aucun changement quand le robot est immobile', () => {
  const world = new World(createClosedRoom('idle', 'Repos', { width: 4, depth: 4, height: 2.4 }));
  world.drive(0, 1, 1 / 30);
  for (let i = 0; i < 60; i++) world.drive(0, 0, 1 / 30);
  const revision = world.revision;
  for (let i = 0; i < 60; i++) world.drive(0, 0, 1 / 30);
  expect(world.revision).toBe(revision);
  world.drive(1, 0, 1 / 30);
  expect(world.revision).toBeGreaterThan(revision);
});

it('compte un choc quand le robot lancé bute contre un mur, un seul tant qu’il pousse (T6, docs/36 § 6.3)', () => {
  const world = room();
  world.heading = -Math.PI / 2;
  let ticks = 0;
  while (world.bumps === 0 && ticks < 200) { world.drive(1, 0, dt); ticks++; }
  expect(world.bumps).toBe(1);
  expect(world.bumpedBackward).toBe(false);
  for (let tick = 0; tick < 60; tick++) world.drive(1, 0, dt);
  expect(world.bumps).toBe(1);
  // Slowly up to the wall again: under half speed, no shock.
  for (let tick = 0; tick < 30; tick++) world.drive(-1, 0, dt);
  for (let tick = 0; tick < 60; tick++) world.drive(0, 0, dt);
  for (let tick = 0; tick < 400; tick++) world.drive(0.3, 0, dt);
  expect(world.bumps).toBe(1);
  // Backing off then driving in at full speed: a second shock.
  for (let tick = 0; tick < 30; tick++) world.drive(-1, 0, dt);
  for (let tick = 0; tick < 30; tick++) world.drive(0, 0, dt);
  for (let tick = 0; tick < 120; tick++) world.drive(1, 0, dt);
  expect(world.bumps).toBe(2);
  // Reversing into the opposite wall: a rear shock.
  for (let tick = 0; tick < 200; tick++) world.drive(-1, 0, dt);
  expect(world.bumps).toBe(3);
  expect(world.bumpedBackward).toBe(true);
});

it('un mur heurté en biais fait un choc, puis plus aucun en le longeant (un axe avance encore ; greg, 2026-12-17)', () => {
  const world = room();
  world.heading = -Math.PI / 2 + 0.4;
  for (let tick = 0; tick < 150; tick++) world.drive(1, 0, dt);
  expect(world.player[0]).toBeGreaterThan(1.6);
  expect(world.bumps).toBe(1);
});
