// Lot MAINS-9 : l'objet tenu tourne avec R-01 et par R / T ; les objets s'empilent ; ce qui se pousse se porte aussi.
import { expect, test } from 'vitest';
import { complexeRoom } from '../src/content/maps/complexe';
import { CONES } from '../src/content/maps/complexe/parties/75-cones';
import { CARRIED_CHAIRS, CARTONS } from '../src/content/maps/complexe/parties/99-mains-porter';
import type { RobotModeId } from '../src/content/robot-modes';
import { createClosedRoom } from '../src/content/room-builder';
import { roomSchema } from '../src/content/room-migrations';
import { World } from '../src/runtime/world';
import type { WorldSnapshot } from '../src/runtime/world-snapshot';
import { at, direct, settle } from './complexe-kit';

const carton = (id: string, z: number, extra: object = {}) => ({
  id, label: id, color: '#aa8855', solid: true, grippable: true, position: [0, 0.15, z], size: [0.4, 0.3, 0.3],
  mechanism: { type: 'push-block', weight: 3 }, physics: { gravity: true, mass: 3 }, ...extra,
});
const small = (id: string, x: number, z: number, y = 0.03, extra: object = {}) => ({ id, label: id, color: '#cc6644', solid: false, grippable: true, position: [x, y, z], size: [0.08, 0.06, 0.06], ...extra });
function room(things: readonly object[]) {
  const shell = createClosedRoom('mains', 'Mains', { width: 6, depth: 9, height: 2.6 });
  return { ...shell, spawn: [0, 0, 3], spawnHeading: 0, settings: { capabilities: { camera: 'off', projector: 'off' } }, entities: [...shell.entities, ...things] };
}
const start = (things: readonly object[], mode: RobotModeId = 'tall') => {
  const world = new World(roomSchema.parse(room(things)));
  world.body.mode = mode;
  world.apply({ type: 'arms' });
  return world;
};
const thing = (world: World, id: string) => world.room.entities.find(entity => entity.id === id)!;
const where = (world: World, id: string) => [...world.position(thing(world, id))] as [number, number, number];
const grip = (world: World, entity?: string) => world.apply(entity ? { type: 'grip', entity } : { type: 'grip' });
const wait = (world: World, seconds: number) => { for (let i = 0; i < seconds * 30; i++) world.drive(0, 0, 1 / 30, false); };
/** In front of a thing 30 cm deep, facing −z. */
const before = (world: World, id: string) => { const p = where(world, id); world.player.splice(0, 3, p[0], 0, p[2] + 0.45); world.heading = 0; };
const again = (world: World) => World.restore(world.room, JSON.parse(JSON.stringify(world.snapshot())) as WorldSnapshot)!;

test('un petit objet tourne avec R-01, puis par R et T ; posé, il garde son angle, une sauvegarde aussi', () => {
  const world = start([small('cube', 0, 2.6)]);
  expect(grip(world)).toBe('picked');
  for (let i = 0; i < 20; i++) world.drive(0, 1, 1 / 30, false);
  expect(Math.abs(world.heading)).toBeGreaterThan(0.3);
  expect(world.angle('cube')).toBeCloseTo(world.heading, 6);
  expect(world.apply({ type: 'rotate-grip', direction: 1 })).toBe(true);
  const turned = world.angle('cube');
  expect(turned).toBeCloseTo(world.heading + Math.PI / 12, 6);
  expect(again(world).angle('cube')).toBeCloseTo(turned, 6);
  expect(grip(world)).toBe('placed');
  world.heading = 0;
  expect(world.angle('cube')).toBeCloseTo(turned, 6);
});

test('un carton tenu ne tourne pas dans un mur', () => {
  const world = start([carton('a', 2, { size: [0.6, 0.3, 0.2], physics: { gravity: true, mass: 3 } })]);
  world.player[2] = 2.42;
  expect(grip(world)).toBe('picked');
  world.player.splice(0, 3, 0, 0, -4.5 + 0.7);
  let turned = 0;
  for (let i = 0; i < 6; i++) if (world.apply({ type: 'rotate-grip', direction: 1 })) turned++;
  expect(turned).toBeGreaterThan(0);
  expect(turned).toBeLessThan(6);
});

test('ce qui se pousse se porte : en main il n’arrête plus rien et ne pèse plus sur une plaque ; posé, il est solide et tourné', () => {
  const plate = { id: 'plaque', label: 'Plaque', color: '#888888', solid: false, position: [0, 0.02, 2], size: [0.6, 0.04, 0.6], mechanism: { type: 'weight-plate', threshold: 2 } };
  const world = start([plate, carton('a', 2, { position: [0, 0.19, 2] })]);
  wait(world, 0.2);
  expect(world.active('plaque')).toBe(true);
  before(world, 'a');
  expect(world.gripTarget?.id).toBe('a');
  expect(grip(world)).toBe('picked');
  expect(world.active('plaque')).toBe(false);
  expect(world.heldBy).toBe('both');
  // Where it stood, R-01 goes through.
  const from = world.player[2];
  for (let i = 0; i < 40; i++) world.drive(1, 0, 1 / 30, false);
  expect(from - world.player[2]).toBeGreaterThan(0.7);
  const copy = again(world);
  expect(copy.heldObject?.id).toBe('a');
  expect(where(copy, 'a')).toEqual(where(world, 'a'));
  world.heading = Math.PI / 6;
  expect(world.blockAngle(thing(world, 'a'))).toBeCloseTo(Math.PI / 6, 6);
  expect(grip(world)).toBe('placed');
  wait(world, 0.3);
  expect(where(world, 'a')[1]).toBeCloseTo(0.15, 3);
  expect(world.blockAngle(thing(world, 'a'))).toBeCloseTo(Math.PI / 6, 6);
  // Solid again: R-01 stops against it, or pushes it.
  const place = where(world, 'a');
  for (let i = 0; i < 40; i++) world.drive(1, 0, 1 / 30, false);
  const [x, , z] = where(world, 'a');
  expect(Math.hypot(x - place[0], z - place[2])).toBeGreaterThan(0.1);
  expect(again(world).snapshot().blocks).toEqual(world.snapshot().blocks);
});

test('les cartons s’empilent ; G reprend celui du dessus ; sans celui du dessous, l’autre tombe', () => {
  const world = start([carton('a', 2), carton('b', 0)], 'humanoid');
  before(world, 'a');
  expect(grip(world)).toBe('picked');
  before(world, 'b');
  expect(grip(world)).toBe('placed');
  wait(world, 0.3);
  expect(where(world, 'a')[1]).toBeCloseTo(0.45, 3);
  expect(world.gripTarget?.id).toBe('a');
  // The one below, by its own button.
  expect(grip(world, 'b')).toBe('picked');
  wait(world, 1);
  expect(where(world, 'a')[1]).toBeCloseTo(0.15, 2);
});

test('une petite boîte s’empile, suit ce qui la porte et tombe avec lui ôté ; rien ne se pose sur un cône', () => {
  const world = start([carton('a', 2), small('un', 0.8, 2), small('deux', 1.2, 2)]);
  const take = (id: string) => { const p = where(world, id); world.player.splice(0, 3, p[0], 0, p[2] + 0.4); world.heading = 0; expect(grip(world, id)).toBe('picked'); };
  take('un');
  before(world, 'a');
  expect(grip(world)).toBe('placed');
  expect(where(world, 'un')[1]).toBeCloseTo(0.33, 3);
  take('deux');
  const pile = where(world, 'un');
  world.player.splice(0, 3, pile[0], 0, pile[2] + 0.4);
  expect(grip(world, 'deux')).toBe('placed');
  expect(where(world, 'deux')[1]).toBeCloseTo(0.39, 3);
  // Pushed, the carton takes both along; so does a saved game.
  const gap = where(world, 'un')[2] - where(world, 'a')[2];
  const copy = again(world);
  for (const played of [world, copy]) {
    for (let i = 0; i < 60; i++) played.drive(1, 0, 1 / 30, false);
    wait(played, 0.2);
    expect(where(played, 'a')[2]).toBeLessThan(1.8);
    expect(where(played, 'un')[2] - where(played, 'a')[2]).toBeCloseTo(gap, 2);
    expect(where(played, 'deux')[1]).toBeCloseTo(0.39, 2);
  }
  expect(grip(world, 'a')).toBe('picked');
  wait(world, 1.5);
  expect(where(world, 'un')[1]).toBeCloseTo(0.03, 2);
  expect(where(world, 'deux')[1]).toBeCloseTo(0.09, 2);

  const cone = start([small('un', 0, 2.6), carton('cone', 0, { model: 'traffic-cone', size: [0.3, 0.5, 0.3], position: [0, 0.25, 0] })], 'humanoid');
  expect(grip(cone, 'un')).toBe('picked');
  before(cone, 'cone');
  cone.player[2] = 0.4;
  expect(grip(cone, 'un')).toBe('blocked');
});

test('un carton lancé retombe solide, même sur un autre', () => {
  const world = start([carton('a', 2), carton('b', 0.6)], 'humanoid');
  before(world, 'a');
  expect(grip(world)).toBe('picked');
  expect(world.apply({ type: 'throw', entity: 'a', power: 0.5 })).toBe('thrown');
  wait(world, 4);
  expect(world.flights).toHaveLength(0);
  const [ax, ay, az] = where(world, 'a'), [bx, by, bz] = where(world, 'b');
  expect(ay).toBeGreaterThan(0.14);
  // One above the other, or side by side: never one in the other.
  expect(Math.abs(ay - by) > 0.29 || Math.abs(ax - bx) > 0.29 || Math.abs(az - bz) > 0.29).toBe(true);
});

test('le Lab refuse un bloc à porter trop grand, ou à la fois porté et traîné', () => {
  expect(roomSchema.safeParse(room([carton('a', 2)])).success).toBe(true);
  expect(roomSchema.safeParse(room([carton('a', 2, { size: [0.8, 0.3, 0.3] })])).success).toBe(false);
  expect(roomSchema.safeParse(room([carton('a', 2, { hold: { how: 'drag' } })])).success).toBe(false);
});

test('Complexe : cônes, chaises et cartons se prennent, se posent ; un carton sur l’autre', () => {
  const { trainee: _trainee, ...settings } = direct().settings ?? {};
  void _trainee;
  const world = new World(roomSchema.parse({ ...direct(), settings }));
  world.body.mode = 'humanoid';
  world.apply({ type: 'arms' });
  for (const id of [CONES[1], CARRIED_CHAIRS[1], CARTONS[0]]) {
    const item = thing(world, id), p = where(world, id);
    at(world, p[0], p[2] - item.size[2] / 2 - 0.26, Math.PI);
    settle(world, 0.1);
    expect(grip(world, id), id).toBe('picked');
    if (id !== CARTONS[0]) expect(grip(world, id), id).toBe('placed');
  }
  const other = where(world, CARTONS[1]);
  at(world, other[0], other[2] - 0.42, Math.PI);
  settle(world, 0.1);
  expect(grip(world)).toBe('placed');
  expect(where(world, CARTONS[0])[1]).toBeCloseTo(0.45, 2);
  expect(complexeRoom().entities.length).toBeLessThanOrEqual(170);
});
