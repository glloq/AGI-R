import { expect, test } from 'vitest';
import fixture from './e2e/fixtures/salles/capsule.json';
import { buildKitAsset } from '../src/rendering/kit/build';
import { loadKitAssets } from '../src/rendering/kit/decor-lots';
import { CAPSULE_BATTERY, withCapsuleBattery, capsuleBodies, capsuleDock, capsuleExitHeading, capsuleFromWorld, capsulePose, capsuleRecharges, capsuleToWorld, capsuleTransfer, insideCapsule, onCapsuleContacts } from '../src/content/capsule';
import { roomSchema } from '../src/content/room-migrations';

/** The capsule's test room (tests/e2e/fixtures/salles/capsule.json), a fresh copy each time. */
const capsuleLabRoom = () => roomSchema.parse(structuredClone(fixture));
import { World } from '../src/runtime/world';
import { objectTriggers, triggerChoice, triggerText } from '../src/content/reaction-words';

const tick = (world: World, ticks: number, throttle = 0, steering = 0) => {
  for (let i = 0; i < ticks; i++) world.drive(throttle, steering, 1 / 30);
};
const entity = (id: string) => capsuleLabRoom().entities.find(item => item.id === id)!;

test('repère de la capsule : aller-retour monde ↔ modèle, quart de tour, cap de sortie', () => {
  for (const id of ['capsule-depart', 'capsule-station']) {
    const capsule = entity(id);
    const point = [0.3, 0.2, -0.4];
    const back = capsuleFromWorld(capsule, capsuleToWorld(capsule, point));
    back.forEach((value, axis) => expect(value).toBeCloseTo(point[axis]!, 9));
  }
  // The station turned a quarter: its exit (+Z of the model) points towards +X.
  const station = entity('capsule-station');
  const exit = capsuleToWorld(station, [0, 0, 1]);
  expect(exit[0]).toBeGreaterThan(station.position[0]);
  expect(exit[2]).toBeCloseTo(station.position[2], 9);
  // Heading −π/2 drives towards +X (the world's convention: 0 towards −Z, `atan2(−x, −z)`).
  expect(capsuleExitHeading(station)).toBeCloseTo(-Math.PI / 2, 9);
  expect(capsuleExitHeading(entity('capsule-depart'))).toBeCloseTo(Math.PI, 9);
});

test('poses : façade seule ou ouverture totale, comme la maquette V4', () => {
  expect(capsulePose('facade', 1)).toEqual({ lift: 0, angle: 0, flap: 100 });
  const full = capsulePose('full', 1);
  expect(full.lift).toBeCloseTo(0.48, 9);
  expect(full.angle).toBeCloseTo(68, 9);
  expect(full.flap).toBeCloseTo(55, 9);
  expect(capsulePose('full', 0)).toEqual({ lift: 0, angle: 0, flap: 0 });
});

test('corps de collision : parois, plancher, rampe, façade et capot ouvrants', () => {
  const start = capsuleBodies(entity('capsule-depart'));
  expect(start).toHaveLength(7);
  expect(start.every(body => body.id === 'capsule-depart')).toBe(true);
  expect(start.filter(body => body.mechanism?.type === 'door')).toHaveLength(2);
  expect(start.filter(body => body.shape === 'ramp')).toHaveLength(1);
  // Facade only: the lid stays a fixed body.
  expect(capsuleBodies(entity('capsule-station')).filter(body => body.mechanism?.type === 'door')).toHaveLength(1);
});

test('transfert d’énergie : jamais plus que ce qui manque ni que la réserve, plein en 8 s', () => {
  expect(capsuleTransfer(30, 0, 1000, 8, 1)).toBeCloseTo(30 / 8, 9);
  expect(capsuleTransfer(30, 29, 1000, 8, 1)).toBeCloseTo(1, 9);
  expect(capsuleTransfer(30, 0, 2, 8, 1)).toBeCloseTo(2, 9);
  expect(capsuleTransfer(30, 0, 0, 8, 1)).toBe(0);
  expect(capsuleRecharges(100000, 30)).toBe(3333);
});

test('un niveau sans capsule garde son départ', () => {
  const room = capsuleLabRoom();
  const plain = roomSchema.parse({ ...room, entities: room.entities.filter(item => item.mechanism?.type !== 'capsule') });
  const world = new World(plain);
  expect(world.player).toEqual(plain.spawn);
  expect(world.capsules.starting).toBeUndefined();
});

test('R-01 démarre dans sa capsule fermée, l’avance l’ouvre, puis il sort', () => {
  const world = new World(capsuleLabRoom());
  const capsule = entity('capsule-depart');
  const dock = capsuleDock(capsule);
  world.player.forEach((value, axis) => expect(value).toBeCloseTo(dock[axis]!, 9));
  expect(world.heading).toBeCloseTo(Math.PI, 9);
  expect(world.capsules.starting).toBe('closed');
  expect(world.active('capsule-depart')).toBe(false);
  expect(world.active('capsule-station')).toBe(true);
  const charge = world.body.charge;
  // Waiting costs nothing, and the lamp is refused until R-01 has the controls.
  tick(world, 60);
  expect(world.apply({ type: 'lamp' })).toBe(false);
  expect(world.body.charge).toBe(charge);
  // Driving opens it; the robot does not go through the closed facade while it opens.
  tick(world, 10, 1);
  expect(world.capsules.starting).toBe('opening');
  world.player.forEach((value, axis) => expect(value).toBeCloseTo(dock[axis]!, 9));
  tick(world, 60);
  expect(world.capsules.starting).toBeUndefined();
  expect(world.active('capsule-depart')).toBe(true);
  // Out down the ramp, onto the floor of the hangar.
  tick(world, 45, 1);
  expect(insideCapsule(capsule, world.player)).toBe(false);
  expect(world.player[1]).toBeCloseTo(0, 6);
  expect(world.player[2]).toBeGreaterThan(capsule.position[2] + capsule.size[2] / 2);
});

test('le clic ouvre aussi la capsule, une seule fois', () => {
  const world = new World(capsuleLabRoom());
  expect(world.apply({ type: 'capsule-start' })).toBe(true);
  expect(world.apply({ type: 'capsule-start' })).toBe(false);
  tick(world, 60);
  expect(world.capsules.starting).toBeUndefined();
});

test('recharge sur les contacts, à l’arrêt, prise sur la réserve ; interrompue en roulant', () => {
  const world = new World(capsuleLabRoom());
  world.apply({ type: 'capsule-start' });
  tick(world, 60);
  const capsule = entity('capsule-depart');
  world.body.charge = 6;
  expect(onCapsuleContacts(capsule, world.player)).toBe(true);
  tick(world, 30);
  expect(world.charging).toBe('capsule-depart');
  expect(world.body.charge!).toBeCloseTo(6 + 30 / 8, 6);
  expect(world.capsules.state('capsule-depart')!.reserve).toBeCloseTo(120 - 30 / 8, 6);
  tick(world, 30 * 8);
  expect(world.body.charge).toBeCloseTo(30, 6);
  expect(world.capsules.state('capsule-depart')!.reserve).toBeCloseTo(96, 6);
  expect(world.charging).toBeUndefined();
  // Energy is conserved: what R-01 holds plus the reserve never grows.
  world.body.charge = 0.5 + 0;
  const before = world.body.charge + world.capsules.state('capsule-depart')!.reserve;
  tick(world, 20, 1);
  expect(world.charging).toBeUndefined();
  expect(world.body.charge! + world.capsules.state('capsule-depart')!.reserve).toBeLessThanOrEqual(before + 1e-9);
});

test('Automatiser entend la capsule : « commence à recharger R-01 » puis « batterie pleine » (réponse 344)', () => {
  const room = capsuleLabRoom();
  const counter = (id: string) => ({ id, label: id, kind: 'counter' as const, max: 99 });
  const parsed = roomSchema.parse({
    ...room,
    memories: [counter('debut'), counter('plein')],
    reactions: [
      { id: 'debut', label: 'Recharge', when: [{ on: 'capsule', entity: 'capsule-depart', event: 'charging' }], do: [{ do: 'add-memory', memory: 'debut', value: 1 }] },
      { id: 'plein', label: 'Pleine', when: [{ on: 'capsule', entity: 'capsule-depart', event: 'charged' }], do: [{ do: 'add-memory', memory: 'plein', value: 1 }] },
    ],
  });
  const world = new World(parsed);
  world.apply({ type: 'capsule-start' });
  tick(world, 60);
  world.body.charge = 28;
  tick(world, 10);
  expect(world.charging).toBe('capsule-depart');
  expect([world.signalValue('debut'), world.signalValue('plein')]).toEqual([1, 0]);
  tick(world, 30 * 2);
  expect(world.body.charge).toBeCloseTo(30, 6);
  expect([world.signalValue('debut'), world.signalValue('plein')]).toEqual([1, 1]);
  // Full: no more event while it stays docked.
  tick(world, 30);
  expect([world.signalValue('debut'), world.signalValue('plein')]).toEqual([1, 1]);
  // A new stay after a drop starts again.
  world.body.charge = 29;
  tick(world, 30 * 2);
  expect([world.signalValue('debut'), world.signalValue('plein')]).toEqual([2, 2]);
});

test('Automatiser propose et lit les deux déclencheurs de la capsule', () => {
  const room = capsuleLabRoom();
  const capsule = room.entities.find(item => item.id === 'capsule-depart')!;
  const choices = objectTriggers(capsule).filter(choice => choice.value.startsWith('capsule-'));
  expect(choices.map(choice => choice.label)).toEqual(['commence à recharger R-01', 'a rechargé R-01 (batterie pleine)']);
  const trigger = choices[1]!.make();
  expect(trigger).toEqual({ on: 'capsule', entity: 'capsule-depart', event: 'charged' });
  expect(triggerChoice(trigger)).toBe('capsule-charged');
  expect(triggerText(room, trigger)).toMatch(/a rechargé R-01 \(batterie pleine\)$/);
});

test('un déclencheur de capsule qui nomme autre chose qu’une capsule est refusé', () => {
  const room = capsuleLabRoom();
  const other = room.entities.find(item => item.mechanism && item.mechanism.type !== 'capsule');
  const id = other?.id ?? 'absent';
  expect(() => roomSchema.parse({ ...room, reactions: [{ id: 'x', label: 'X', when: [{ on: 'capsule', entity: id, event: 'charging' }], do: [{ do: 'wait', seconds: 1 }] }] })).toThrow(/capsule absente/);
});

test('une réserve vide ne recharge plus, et l’instantané garde la réserve et la phase', () => {
  const room = capsuleLabRoom();
  const start = room.entities.find(item => item.id === 'capsule-depart')!;
  if (start.mechanism?.type === 'capsule') start.mechanism.reserve = 10;
  const world = new World(roomSchema.parse(room));
  world.apply({ type: 'capsule-start' });
  tick(world, 60);
  world.body.charge = 0.001 + 5;
  tick(world, 30 * 5);
  expect(world.capsules.state('capsule-depart')!.reserve).toBeCloseTo(0, 9);
  expect(world.body.charge).toBeCloseTo(15.001, 6);
  const snapshot = JSON.parse(JSON.stringify(world.snapshot()));
  expect(snapshot.capsules['capsule-depart'].phase).toBe('open');
  const restored = World.restore(roomSchema.parse(room), snapshot)!;
  expect(restored.capsules.state('capsule-depart')!.reserve).toBeCloseTo(0, 9);
  expect(restored.capsules.starting).toBeUndefined();
  expect(World.restore(roomSchema.parse(room), { ...snapshot, capsules: { 'capsule-depart': { phase: 'open', progress: 0.5, reserve: 0 }, 'capsule-station': snapshot.capsules['capsule-station'] } })).toBeUndefined();
});

test('une seule capsule de départ par niveau', () => {
  const room = capsuleLabRoom();
  const station = room.entities.find(item => item.id === 'capsule-station')!;
  if (station.mechanism?.type === 'capsule') station.mechanism.start = true;
  expect(roomSchema.safeParse(room).success).toBe(false);
});

test('un mode trop haut pour la capsule cède la place, puis revient une fois dehors', () => {
  const room = capsuleLabRoom();
  const world = new World(roomSchema.parse({ ...room, settings: { ...room.settings, robotModes: { allowed: ['compact', 'tall', 'humanoid'], start: 'humanoid' } } }));
  expect(world.body.mode).toBe('tall');
  world.apply({ type: 'capsule-start' });
  tick(world, 60);
  tick(world, 60, 1);
  expect(world.body.mode).toBe('humanoid');
});

test('une première capsule posée donne une batterie à R-01, une seule fois', () => {
  const room = capsuleLabRoom();
  const plain = { ...room, battery: undefined, entities: room.entities.filter(item => item.mechanism?.type !== 'capsule') };
  const placed = withCapsuleBattery(plain, { ...plain, entities: room.entities });
  expect(placed.battery).toEqual(CAPSULE_BATTERY);
  // The author then removes the battery: a later edit keeps it off.
  const off = { ...placed, battery: undefined };
  expect(withCapsuleBattery(off, { ...off }).battery).toBeUndefined();
  // A battery already set stays as it is.
  expect(withCapsuleBattery(plain, room).battery).toEqual(room.battery);
});

test('caisse de capsule en décor : 30 triangles, comme la variante de la maquette V4', async () => {
  await loadKitAssets(['capsule-crate']);
  const crate = buildKitAsset('capsule-crate', { size: [0.855, 0.675, 0.9], color: '#d8d2bf' });
  expect(crate.body.triangles + crate.light.triangles).toBe(30);
});

/** The test room with its start capsule opening only at the front (ADR 0150). */
const facadeStart = (robotModes?: { allowed: ('compact' | 'tall' | 'humanoid')[]; start: 'compact' | 'tall' | 'humanoid' }) => {
  const room = capsuleLabRoom();
  const start = room.entities.find(item => item.id === 'capsule-depart')!;
  if (start.mechanism?.type === 'capsule') start.mechanism.opening = 'facade';
  return roomSchema.parse(robotModes ? { ...room, settings: { ...room.settings, robotModes } } : room);
};

test('capsule ouverte en façade : R-01 en sort tête repliée (compact), en vue robot, puis se redresse', () => {
  const world = new World(facadeStart({ allowed: ['compact', 'tall'], start: 'tall' }));
  expect(world.body.mode).toBe('compact');
  expect(world.body.aim).toEqual([0, -0.524, 0]);
  expect(world.capsuleView).toBe(true);
  world.apply({ type: 'capsule-start' });
  tick(world, 60);
  tick(world, 75, 1);
  expect(insideCapsule(entity('capsule-depart'), world.player, 0.25)).toBe(false);
  expect(world.capsuleView).toBe(false);
  expect(world.body.mode).toBe('tall');
  // The full capsule keeps the outside shot: no robot view held there.
  expect(new World(capsuleLabRoom()).capsuleView).toBe(false);
});

test('capsule ouverte en façade sans réglage des modes : le compact existe partout (réponse 343), R-01 sort replié', () => {
  const world = new World(facadeStart());
  expect(world.body.mode).toBe('compact');
  expect(world.capsuleView).toBe(true);
});

test('capsule ouverte en façade, « Se relever à la sortie » décoché : R-01 reste replié, vu par ses yeux (CX-2, réponse 500)', () => {
  const room = facadeStart({ allowed: ['compact', 'tall'], start: 'tall' });
  const start = room.entities.find(item => item.id === 'capsule-depart')!;
  if (start.mechanism?.type === 'capsule') start.mechanism.standUp = false;
  const world = new World(roomSchema.parse(room));
  world.apply({ type: 'capsule-start' });
  tick(world, 60);
  tick(world, 75, 1);
  expect(insideCapsule(entity('capsule-depart'), world.player, 0.25)).toBe(false);
  expect(world.body.mode).toBe('compact');
});

test('capsule ouverte en façade, tank déplié interdit : R-01 reste replié (CX-2, réponse 500)', () => {
  const world = new World(facadeStart({ allowed: ['compact'], start: 'compact' }));
  world.apply({ type: 'capsule-start' });
  tick(world, 60);
  tick(world, 75, 1);
  expect(insideCapsule(entity('capsule-depart'), world.player, 0.25)).toBe(false);
  expect(world.body.mode).toBe('compact');
});
