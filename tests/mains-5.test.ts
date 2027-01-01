// Lot MAINS-5 : traîner. Un bloc à pousser tenu par les mains avance, recule et tourne avec R-01.
import { expect, test } from 'vitest';
import { toPhysics } from '../src/content/mesh-config';
import type { Entity } from '../src/content/room';
import { createClosedRoom } from '../src/content/room-builder';
import { roomSchema } from '../src/content/room-migrations';
import type { RobotModeId } from '../src/content/robot-modes';
import { DRAGGED } from './fixtures/maps/complexe-valides-accueil/99-mains-trainer';
import { World } from '../src/runtime/world';
import type { WorldSnapshot } from '../src/runtime/world-snapshot';
import { actionSpots } from '../src/runtime/action-spots';
import { PUSH_SPEED } from '../src/runtime/push-limits';
import { at, directAccueil, settle } from './complexe-kit';

const box = (extra: object = {}, mass = 5) => ({
  id: 'bac', label: 'Bac', color: '#7788aa', solid: true, position: [0, 0.2, 2.4], size: [0.4, 0.4, 0.4],
  mechanism: { type: 'push-block', weight: 5 }, physics: { gravity: true, mass }, hold: { how: 'drag' }, ...extra,
});
function room(things: readonly object[]) {
  const shell = createClosedRoom('mains', 'Mains', { width: 5, depth: 9, height: 2.6 });
  return { ...shell, spawn: [0, 0, 3], spawnHeading: 0, settings: { capabilities: { camera: 'off', projector: 'off' } }, entities: [...shell.entities, ...things] };
}
const start = (mode: RobotModeId = 'tall', things: readonly object[] = [box()]) => {
  const world = new World(roomSchema.parse(room(things)));
  world.body.mode = mode;
  world.apply({ type: 'arms' });
  // Up to the block, without pushing it.
  world.player[2] = 2.4 + 0.2 + 0.36;
  return world;
};
const grip = (world: World) => world.apply({ type: 'grip' });
const block = (world: World, id = 'bac') => world.room.entities.find(entity => entity.id === id)!;
const where = (world: World, id = 'bac') => [...world.position(block(world, id))];
const drive = (world: World, throttle: number, steering: number, seconds: number, boost = false) => { for (let i = 0; i < seconds * 30; i++) world.drive(throttle, steering, 1 / 30, boost); };
/** The block's place in R-01's own frame. */
const seen = (world: World) => {
  const p = where(world), dx = p[0]! - world.player[0], dz = p[2]! - world.player[2], s = Math.sin(world.heading), c = Math.cos(world.heading);
  return [dx * c - dz * s, -dx * s - dz * c] as const;
};

test('G tient le bloc sans le lever ; R-01 le tire, le pousse, à la vitesse de poussée, ni saut ni boost', () => {
  const world = start();
  expect(grip(world)).toBe('picked');
  expect(world.dragged?.by).toBe('R');
  expect(world.heldObject).toBeUndefined();
  const before = where(world), gap = seen(world);
  drive(world, -1, 0, 1.5);
  const pulled = where(world);
  expect(pulled[2]! - before[2]!).toBeGreaterThan(0.3);
  expect(pulled[1]).toBeCloseTo(before[1]!, 6);
  expect(seen(world)[1]).toBeCloseTo(gap[1], 4);
  drive(world, 0, 0, 0.5);
  const from = world.player[2];
  drive(world, 1, 0, 1, true);
  expect(from - world.player[2]).toBeGreaterThan(0.2);
  expect(from - world.player[2]).toBeLessThanOrEqual(PUSH_SPEED + 1e-6);
  expect(world.driveBoost).toBe(false);
  expect(world.apply({ type: 'jump' })).toBe(false);
  expect(world.dragged).toBeDefined();
  expect(grip(world)).toBe('placed');
  expect(world.dragged).toBeUndefined();
});

test('le bloc tourne avec R-01, dans un sens puis dans l’autre ; un mur arrête le virage', () => {
  const world = start();
  grip(world);
  const gap = seen(world);
  drive(world, 0, 1, 2);
  expect(Math.abs(world.heading)).toBeGreaterThan(0.5);
  expect(world.dragged).toBeDefined();
  expect(seen(world)[0]).toBeCloseTo(gap[0], 2);
  expect(seen(world)[1]).toBeCloseTo(gap[1], 2);
  expect(Math.abs(Math.sin(world.blockAngle(block(world)) - world.heading))).toBeLessThan(0.05);
  const heading = world.heading;
  drive(world, 0, 0, 0.5);
  drive(world, 0, -1, 1);
  expect(Math.abs(world.heading)).toBeLessThan(Math.abs(heading));
  // A solid just beside the block: the turn stops there, and nothing goes through it.
  const mur = { id: 'mur', label: 'Mur', color: '#888888', solid: true, position: [0.36, 0.5, 2.4], size: [0.2, 1, 0.8] };
  for (const steering of [1, -1]) {
    const tight = start('tall', [box(), mur]);
    expect(grip(tight)).toBe('picked');
    drive(tight, 0, steering, 3);
    const right = where(tight)[0]! + 0.2;
    expect(tight.dragged).toBeDefined();
    if (Math.sin(tight.heading) < -0.001) expect(right).toBeLessThan(0.3);
  }
});

test('contre un mur, le bloc et R-01 s’arrêtent ensemble', () => {
  const world = start();
  grip(world);
  drive(world, 1, 0, 30);
  expect(where(world)[2]).toBeGreaterThan(-4.5 + 0.2 - 0.01);
  expect(world.dragged).toBeDefined();
  expect(world.player[2] - where(world)[2]!).toBeCloseTo(0.56, 3);
});

test('lâché en route, le bloc glisse sur son élan', () => {
  const world = start();
  grip(world);
  drive(world, 1, 0, 1.5);
  grip(world);
  const let_go = where(world);
  drive(world, 0, 0, 1);
  expect(let_go[2]! - where(world)[2]!).toBeGreaterThanOrEqual(0);
  const still = where(world);
  drive(world, 0, 0, 1);
  expect(where(world)[2]).toBeCloseTo(still[2]!, 4);
});

test('une main jusqu’à 10 kg, deux au-delà ; trop lourd, R-01 le dit ; le compact n’a pas de mains', () => {
  for (const [mass, by] of [[10, 'R'], [11, 'both'], [30, 'both']] as const) {
    const world = start('tall', [box({}, mass)]);
    expect(grip(world)).toBe('picked');
    expect(world.dragged?.by).toBe(by);
  }
  const heavy = start('tall', [box({}, 120)]);
  expect(grip(heavy)).toBe('heavy');
  expect(heavy.dragged).toBeUndefined();
  const world = start();
  grip(world);
  expect(world.apply({ type: 'mode', mode: 'compact' })).toBe(false);
  expect(world.apply({ type: 'arms' })).toBe(false);
});

test('une main traîne pendant que l’autre tient ; à deux mains, plus de place', () => {
  const tin = { id: 'boite', label: 'Boîte', color: '#d8a45f', solid: false, grippable: true, position: [0, 0.05, 3.5], size: [0.1, 0.1, 0.1] };
  for (const [mass, second] of [[5, 'picked'], [20, 'empty']] as const) {
    const world = start('tall', [box({}, mass), tin]);
    world.player[2] = 3.94;
    expect(world.apply({ type: 'grip', entity: 'boite' })).toBe('picked');
    world.player[2] = 2.96;
    expect(world.apply({ type: 'grip', entity: 'bac' })).toBe(second);
  }
});

test('le bloc qui tombe d’un rebord ou que R-01 quitte se lâche seul', () => {
  const world = start('tall', [box({ position: [0, 0.6, 2.4] }), { id: 'socle', label: 'Socle', color: '#666666', solid: true, position: [0, 0.2, 2.9], size: [2, 0.4, 1.4] }]);
  world.player[1] = 0.4;
  expect(grip(world)).toBe('picked');
  drive(world, 1, 0, 3);
  expect(where(world)[1]).toBeCloseTo(0.2, 2);
  expect(world.dragged).toBeUndefined();
  const away = start();
  grip(away);
  away.player[0] += 1.5;
  drive(away, 0, 0, 0.1);
  expect(away.dragged).toBeUndefined();
});

test('une sauvegarde garde le bloc tenu ; une fausse est refusée', () => {
  const world = start();
  grip(world);
  drive(world, -1, 0.5, 1);
  const saved: WorldSnapshot = JSON.parse(JSON.stringify(world.snapshot()));
  expect(saved.gripper.drag).toEqual({ held: 'bac', by: 'R' });
  const again = World.restore(world.room, saved)!;
  expect(JSON.parse(JSON.stringify(again.snapshot()))).toEqual(saved);
  for (const each of [world, again]) drive(each, 1, 0.3, 1);
  expect(where(again)).toEqual(where(world));
  expect(World.restore(world.room, { ...saved, gripper: { ...saved.gripper, drag: { held: 'rien', by: 'R' } } })).toBeUndefined();
});

test('sans la case, le bloc se pousse et ne se tient pas ; la case ne va qu’à un bloc poussé', () => {
  expect(grip(start('tall', [box({ hold: undefined })]))).toBe('empty');
  expect(roomSchema.safeParse(room([box({ mechanism: undefined, physics: undefined })])).success).toBe(false);
});

test('les boutons disent « Traîner », puis « Lâcher »', () => {
  const world = start();
  const verbs = () => actionSpots(world, { targets: [], firstPerson: false }).buttons.map(button => button.verb);
  expect(verbs()).toContain('Traîner');
  grip(world);
  expect(verbs()).toContain('Lâcher');
  expect(verbs()).not.toContain('Traîner');
});

test('Complexe : les valises du hall se tirent', () => {
  const { trainee: _trainee, ...settings } = directAccueil().settings ?? {};
  void _trainee;
  const world = new World(roomSchema.parse({ ...directAccueil(), settings }));
  world.apply({ type: 'arms' });
  const id = DRAGGED;
  const cone = world.position(block(world, id));
  at(world, cone[0], cone[2] + block(world, id).size[2] / 2 + 0.36, 0);
  settle(world, 0.2);
  const before = where(world, id);
  expect(world.apply({ type: 'grip', entity: id })).toBe('picked');
  drive(world, -1, 0, 1);
  expect(where(world, id)[2]! - before[2]!).toBeGreaterThan(0.2);
});

test('Lab : rendre poussable un accessoire maniable le fait porter, ou traîner s’il est trop grand ; revenu fixe, plus rien', () => {
  const prop = (model: string) => ({ id: 'a', label: 'A', color: '#888888', solid: true, model, position: [0, 0.4, 0], size: [0.4, 0.8, 0.4] }) as unknown as Entity;
  const cone = toPhysics(prop('traffic-cone'), 'dynamic');
  expect([cone.grippable, cone.hold]).toEqual([true, undefined]);
  expect(toPhysics(cone, 'static').grippable).toBeUndefined();
  const wide = toPhysics({ ...prop('suitcases'), size: [0.8, 0.6, 0.4] } as Entity, 'dynamic');
  expect([wide.grippable, wide.hold]).toEqual([undefined, { how: 'drag' }]);
  expect(toPhysics(wide, 'static').hold).toBeUndefined();
  expect(toPhysics(prop('office-safe'), 'dynamic').hold).toBeUndefined();
});
