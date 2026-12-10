import { expect, test } from 'vitest';
import { createClosedRoom } from '../src/content/room-builder';
import { replay } from '../src/runtime/replay';
import { World } from '../src/runtime/world';
import { LAMP_POWERS, ROBOT_LAMP, robotLampEmitter } from '../src/runtime/lighting';

const shell = createClosedRoom('body', 'Corps', { width: 4, depth: 4, height: 2.4 });
/** Wall across the room with a 0.32 m high opening: too low for R-01 with its head at rest. */
const lowPassage = {
  ...shell,
  spawn: [0, 0, 1.2] as [number, number, number],
  entities: [...shell.entities,
    { id: 'wall-left', label: 'Mur', position: [-1.2, 1.2, 0], size: [1.6, 2.4, 0.15], color: '#536a76', solid: true },
    { id: 'wall-right', label: 'Mur', position: [1.2, 1.2, 0], size: [1.6, 2.4, 0.15], color: '#536a76', solid: true },
    { id: 'lintel', label: 'Linteau', position: [0, 1.36, 0], size: [0.8, 2.08, 0.15], color: '#536a76', solid: true },
  ],
};

const forward = (ticks: number) => Array.from({ length: ticks }, (_, tick) => ({ tick, drive: [1, 0] as const }));
const lower = (count: number) => Array.from({ length: count }, (_, tick) => ({ tick, actions: [{ type: 'head', direction: -1 } as const] }));

test('le robot passe sous un linteau bas seulement tête baissée', () => {
  const blocked = replay(lowPassage, forward(60), 60);
  expect(blocked.player[2]).toBeGreaterThan(0.2);
  const crouched = replay(lowPassage, [...lower(5), ...forward(70).map(entry => ({ ...entry, tick: entry.tick + 5 }))], 75);
  expect(crouched.body.head).toBeCloseTo(-0.1, 6);
  expect(crouched.player[2]).toBeLessThan(-0.3);
});

test('la tête ne remonte pas sous un obstacle', () => {
  const world = new World(lowPassage);
  for (let i = 0; i < 5; i++) world.apply({ type: 'head', direction: -1 });
  world.player.splice(0, 3, 0, 0, 0);
  expect(world.canSpawn([0, 0, 0])).toBe(true);
  for (let i = 0; i < 10; i++) world.apply({ type: 'head', direction: 1 });
  // Robot top = 0.38 + head: it stops when it reaches the 0.32 m lintel.
  expect(world.body.head).toBeCloseTo(-0.06, 6);
  expect(world.apply({ type: 'head', direction: 1 })).toBe(false);
  world.player.splice(0, 3, 0, 0, 1);
  expect(world.apply({ type: 'head', direction: 1 })).toBe(true);
});

test('la batterie se vide en roulant et avec la lampe, puis bloque déplacements et actions', () => {
  const room = { ...shell, spawn: [0, 0, 1.5] as [number, number, number], battery: { capacity: 3, perMetre: 1, lampPerSecond: 1, perAction: 0.5 } };
  const world = new World(room);
  expect(world.body.level).toBe(1);
  expect(world.apply({ type: 'lamp' })).toBe(true);
  for (let i = 0; i < 30; i++) world.drive(0, 0, 1 / 30);
  expect(world.body.charge).toBeCloseTo(2, 5);
  for (let i = 0; i < 200 && !world.body.empty; i++) world.drive(i % 60 < 30 ? 1 : -1, 0, 1 / 30);
  expect(world.body.empty).toBe(true);
  expect(world.body.lamp).toBe(false);
  const where = [...world.player];
  for (let i = 0; i < 30; i++) world.drive(1, 0, 1 / 30);
  expect(world.player).toEqual(where);
  expect(world.apply({ type: 'lamp' })).toBe(false);
  const snapshot = world.snapshot();
  expect(snapshot.body).toEqual({ head: 0, lamp: false, charge: 0, aim: [0, 0, 0] });
  expect(World.restore(room, snapshot)?.body.empty).toBe(true);
  expect(World.restore(room, { ...snapshot, body: { head: 0, lamp: false, charge: null } })).toBeUndefined();
  expect(new World(shell).body.charge).toBeNull();
});

test('la démo Bureaux, sur batterie limitée, se vide à errer et arrête le robot', async () => {
  const { bureauxRoom } = await import('./fixtures/scenes/demos/bureaux');
  const wander = new World(bureauxRoom());
  let ticks = 0;
  for (; ticks < 30 * 600 && !wander.body.empty; ticks++) wander.drive(1, ticks % 120 < 60 ? 1 : -1, 1 / 30);
  expect(wander.body.empty).toBe(true);
  const stopped = [...wander.player];
  for (let i = 0; i < 30; i++) wander.drive(1, 0, 1 / 30);
  expect(wander.player).toEqual(stopped);
});

test('la jauge se redessine quand la lampe vide la batterie à l’arrêt', () => {
  const world = new World({ ...shell, spawn: [0, 0, 1.5], battery: { capacity: 10, lampPerSecond: 1 } });
  world.apply({ type: 'lamp' });
  const revision = world.revision;
  for (let i = 0; i < 10; i++) world.drive(0, 0, 1 / 30);
  expect(world.revision).toBeGreaterThan(revision);
});

test('puissance de la lampe (GR-10) : la forte vide la batterie plus vite, la faible moins, l’état se sauvegarde', () => {
  const drain = (power?: 0 | 1 | 2) => {
    const world = new World({ ...shell, spawn: [0, 0, 1.5], battery: { capacity: 100, lampPerSecond: 1 } });
    if (power !== undefined) expect(world.apply({ type: 'lamp-power', power })).toBe(true);
    world.apply({ type: 'lamp' });
    for (let i = 0; i < 30; i++) world.drive(0, 0, 1 / 30);
    return { spent: 100 - world.body.charge!, world };
  };
  const normal = drain().spent;
  expect(normal).toBeCloseTo(1, 1);
  expect(drain(0).spent).toBeCloseTo(normal * LAMP_POWERS[0].use, 3);
  const strong = drain(2);
  expect(strong.spent).toBeCloseTo(normal * LAMP_POWERS[2].use, 3);
  // Changing the power costs no action; it is part of the saved state.
  const snapshot = strong.world.snapshot();
  expect(snapshot.body.lampPower).toBe(2);
  const again = World.restore({ ...shell, spawn: [0, 0, 1.5], battery: { capacity: 100, lampPerSecond: 1 } }, JSON.parse(JSON.stringify(snapshot)))!;
  expect(again.body.lampPower).toBe(2);
  expect(again.apply({ type: 'lamp-power', power: 3 as 0 })).toBe(false);
});

test('puissance de la lampe (GR-10) : la portée suit la puissance', () => {
  const at = (power: 0 | 1 | 2) => robotLampEmitter([0, 0, 0], 0, 0, [0, 0, 0], 0, power).range;
  expect([at(0), at(1), at(2)]).toEqual(LAMP_POWERS.map(item => item.range));
  expect(at(0)).toBeLessThan(at(1));
  expect(at(2)).toBeGreaterThan(at(1));
  expect(at(1)).toBe(ROBOT_LAMP.range);
});
