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
  // The tall tank starts one notch up (greg, 2026-12-15): six notches down to the lowest.
  const crouched = replay(lowPassage, [...lower(6), ...forward(70).map(entry => ({ ...entry, tick: entry.tick + 6 }))], 76);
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
  // Folded into the compact tank on the way down (5 %, greg 2026-12-11).
  expect(snapshot.body).toEqual({ head: -0.1, lamp: false, charge: 0, aim: [0, 0, 0], mode: 'compact' });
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

const lampRoom = () => ({ ...shell, spawn: [0, 0, 1.5] as [number, number, number], battery: { capacity: 1000, lampPerSecond: 1 } });
const run = (world: World, seconds: number) => { for (let i = 0; i < Math.round(seconds * 30); i++) world.drive(0, 0, 1 / 30); };

test('lampe (HJ-1) : 4 m par défaut, le boost porte à 8 m et 10 s de boost coûtent 1 min de lampe normale', () => {
  const normal = new World(lampRoom());
  normal.apply({ type: 'lamp' });
  run(normal, 1);
  expect(1000 - normal.body.charge!).toBeCloseTo(1, 1);
  const boost = new World(lampRoom());
  // The boost lights the lamp by itself.
  expect(boost.apply({ type: 'lamp-power', power: 1 })).toBe(true);
  expect(boost.body.lamp).toBe(true);
  run(boost, 9.9);
  const sixty = new World(lampRoom());
  sixty.apply({ type: 'lamp' });
  run(sixty, 59.4);
  expect(1000 - boost.body.charge!).toBeCloseTo(1000 - sixty.body.charge!, 1);
  const at = (power: 0 | 1) => robotLampEmitter([0, 0, 0], 0, 0, [0, 0, 0], 0, power).range;
  expect([at(0), at(1)]).toEqual([4, 8]);
  expect(at(1)).toBe(ROBOT_LAMP.range);
  expect(LAMP_POWERS[1].use / LAMP_POWERS[0].use).toBe(6);
});

test('lampe (HJ-1) : au bout de 10 s de boost elle surchauffe, s’éteint et ne se rallume qu’une fois refroidie', () => {
  const world = new World(lampRoom());
  world.apply({ type: 'lamp-power', power: 1 });
  run(world, 9.5);
  expect(world.body.lamp).toBe(true);
  run(world, 0.6);
  expect(world.body.lamp).toBe(false);
  expect(world.body.overheated).toBe(true);
  expect(world.body.lampPower).toBe(0);
  expect(world.apply({ type: 'lamp' })).toBe(false);
  expect(world.apply({ type: 'lamp-power', power: 1 })).toBe(false);
  // Saved and restored while cooling: still overheated.
  const again = World.restore(lampRoom(), JSON.parse(JSON.stringify(world.snapshot())))!;
  expect(again.body.overheated).toBe(true);
  run(world, 14.5);
  expect(world.apply({ type: 'lamp' })).toBe(false);
  run(world, 0.6);
  expect(world.body.overheated).toBe(false);
  expect(world.apply({ type: 'lamp' })).toBe(true);
  expect(world.body.lamp).toBe(true);
});

test('lampe (HJ-1) : après un boost, elle refroidit 2,5 fois plus lentement allumée à 4 m qu’éteinte ; le boost suivant dure moins', () => {
  const world = new World(lampRoom());
  world.apply({ type: 'lamp-power', power: 1 });
  run(world, 6);
  expect(world.apply({ type: 'lamp-power', power: 0 })).toBe(true);
  expect(world.body.lamp).toBe(true);
  run(world, 5);
  expect(world.body.lampHeat).toBeCloseTo(4, 1);
  const off = new World(lampRoom());
  off.apply({ type: 'lamp-power', power: 1 });
  run(off, 6);
  off.apply({ type: 'lamp' });
  expect(off.body.lamp).toBe(false);
  run(off, 2);
  expect(off.body.lampHeat).toBeCloseTo(4, 1);
  world.apply({ type: 'lamp-power', power: 1 });
  run(world, 5.5);
  expect(world.body.lamp).toBe(true);
  run(world, 0.7);
  expect(world.body.overheated).toBe(true);
  // F switches it off and ends the boost; an old save in « forte » (2) restores as normal.
  const old = World.restore(lampRoom(), { ...JSON.parse(JSON.stringify(new World(lampRoom()).snapshot())), body: { head: 0, lamp: true, charge: 1000, lampPower: 2 } })!;
  expect(old.body.lampPower).toBe(0);
  expect(old.apply({ type: 'lamp-power', power: 3 as 0 })).toBe(false);
});

test('batterie à 5 % (greg, 2026-12-11) : R-01 se replie en tank compact et ne peut plus se redresser avant de recharger', () => {
  const world = new World({ ...shell, spawn: [0, 0, 1.5], battery: { capacity: 100, perMetre: 0, perRadian: 0, lampPerSecond: 1, perAction: 0, idlePerSecond: 0 },
    settings: { robotModes: { allowed: ['tall', 'humanoid'], start: 'tall' } } });
  world.apply({ type: 'lamp' });
  run(world, 90);
  expect(world.body.mode).toBe('tall');
  run(world, 6);
  expect(world.body.level).toBeLessThanOrEqual(0.05);
  expect(world.body.mode).toBe('compact');
  expect(world.modeRefusal('tall')).toBe('battery');
  expect(world.apply({ type: 'mode', mode: 'tall' })).toBe(false);
});

test('batterie (greg, 2026-12-12) : replié en tank compact, R-01 paie la moitié par défaut, ou la part réglée', () => {
  const battery = { capacity: 100, perMetre: 0, perRadian: 0, lampPerSecond: 0, perAction: 0, idlePerSecond: 6 };
  const spent = (extra: Record<string, number>, mode: 'compact' | 'tall') => {
    const world = new World({ ...shell, spawn: [0, 0, 1.5], battery: { ...battery, ...extra }, settings: { robotModes: { allowed: ['compact', 'tall'], start: mode } } });
    run(world, 1);
    return 100 - world.body.charge!;
  };
  expect(spent({}, 'tall')).toBeCloseTo(6, 3);
  expect(spent({}, 'compact')).toBeCloseTo(3, 3);
  expect(spent({ compactFactor: 0.25 }, 'compact')).toBeCloseTo(1.5, 3);
  expect(spent({ compactFactor: 0.25 }, 'tall')).toBeCloseTo(6, 3);
});

test('batterie (greg, 2026-12-12) : charge au départ en pourcentage, pleine sans réglage', () => {
  const at = (startPercent?: number) => new World({ ...shell, spawn: [0, 0, 1.5], battery: { capacity: 90, ...(startPercent ? { startPercent } : {}) } }).body;
  expect(at().charge).toBe(90);
  expect(at(10).charge).toBeCloseTo(9, 9);
  expect(at(10).level).toBeCloseTo(0.1, 9);
});
