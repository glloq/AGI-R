// Lot MAINS-7 : vannes à plusieurs tours (E maintenu, T l'autre sens), commandes à deux mains, mains prises.
import { expect, test } from 'vitest';
import { manyTurns } from '../src/content/hand-traits';
import { createPiece } from '../src/content/pieces';
import type { Room } from '../src/content/room';
import { createClosedRoom } from '../src/content/room-builder';
import { roomSchema } from '../src/content/room-migrations';
import { actionSpots } from '../src/runtime/action-spots';
import { World } from '../src/runtime/world';

const box = { id: 'boite', label: 'Boîte', color: '#cc9933', solid: false, grippable: true, position: [0, 0.05, 0.8], size: [0.08, 0.08, 0.08] };
const heavy = { ...box, size: [0.2, 0.2, 0.2], position: [0, 0.1, 0.75], hold: { how: 'both' } };
function room(things: readonly object[], hands?: { busy: true }): Room {
  const shell = createClosedRoom('mains-7', 'Mains', { width: 5, depth: 5, height: 2.6 });
  return roomSchema.parse({ ...shell, spawn: [0, 0, 1], spawnHeading: 0, settings: { robotModes: { allowed: ['compact', 'tall', 'humanoid'] }, ...(hands ? { hands } : {}) }, entities: [...shell.entities, ...things] });
}
const control = (choice: string, extra: object = {}) => ({ ...createPiece({ entities: [] }, choice, 0, 0), id: 'cmd', ...extra });
const at = (choice: string, things: readonly object[] = [], busy = false, extra: object = {}) => {
  const world = new World(room([control(choice, extra), ...things], busy ? { busy: true } : undefined));
  world.body.mode = 'tall';
  world.player[2] = 0.35;
  return world;
};
const step = (world: World) => world.snapshot().outputs.cmd;
const ticks = (world: World, count: number) => { for (let i = 0; i < count; i++) world.drive(0, 0, 1 / 30); };

test('E maintenu tourne six crans par seconde, lâcher arrête', () => {
  const world = at('valve-turns');
  expect(world.apply({ type: 'operate', entity: 'cmd', on: true })).toBe(true);
  expect(step(world)).toBe(2);
  ticks(world, 30);
  expect(step(world)).toBe(8);
  expect(world.wound).toBe('cmd');
  expect(world.apply({ type: 'operate', entity: 'cmd', on: false })).toBe(true);
  ticks(world, 30);
  expect(step(world)).toBe(8);
});

test('la vanne s’arrête à ses deux bouts et repart dans l’autre sens', () => {
  const world = at('valve-turns');
  expect(world.apply({ type: 'operate', entity: 'cmd', on: true, back: true })).toBe(false);
  world.apply({ type: 'operate', entity: 'cmd', on: true });
  ticks(world, 200);
  expect(step(world)).toBe(24);
  expect(world.wound).toBeUndefined();
  expect(world.interact('cmd')).toBe(false);
  expect(world.apply({ type: 'operate', entity: 'cmd', on: true, back: true })).toBe(true);
  expect(step(world)).toBe(23);
});

test('la manivelle d’avant n’a pas changé : un cran par appui, sans bout', () => {
  const world = at('crank');
  for (let i = 0; i < 8; i++) expect(world.interact('cmd')).toBe(true);
  expect(step(world)).toBe(1);
  expect(manyTurns(world.room.entities.at(-1)!)).toBe(false);
});

test('R-01 qui s’éloigne lâche la vanne', () => {
  const world = at('valve-turns');
  world.apply({ type: 'operate', entity: 'cmd', on: true });
  world.player[2] = 1.6;
  ticks(world, 6);
  expect(world.wound).toBeUndefined();
  expect(step(world)).toBe(2);
});

test('une sauvegarde au milieu du geste reprend au même cran', () => {
  const world = at('valve-turns');
  world.apply({ type: 'operate', entity: 'cmd', on: true });
  ticks(world, 7);
  const copy = World.restore(world.room, JSON.parse(JSON.stringify(world.snapshot())))!;
  ticks(world, 13);
  ticks(copy, 13);
  expect(copy.snapshot()).toEqual(world.snapshot());
  expect(step(copy)).toBe(step(world));
});

test('la bulle propose les deux sens', () => {
  const world = at('valve-turns');
  const target = world.room.entities.at(-1)!;
  const { buttons } = actionSpots(world, { targets: [target], target, firstPerson: false });
  expect(buttons.map(button => button.act)).toContain('back');
});

const holding = (thing: object, choice: string, busy: boolean, extra: object = {}) => {
  const world = at(choice, [thing], busy, extra);
  world.player[2] = 1.2;
  world.apply({ type: 'arms' });
  expect(world.apply({ type: 'grip' })).toBeTruthy();
  expect(world.heldObjects.length).toBe(1);
  world.player[2] = 0.35;
  return world;
};

test('mains prises : une main suffit à une vanne, pas à une commande à deux mains', () => {
  expect(holding(box, 'valve-turns', true).interact('cmd')).toBe(true);
  const both = holding(box, 'two-hands', true);
  expect(both.interact('cmd')).toBe(false);
  expect(both.handRefusal()).toMatchObject({ busy: true });
});

test('un objet à deux mains occupe tout, la tête appuie encore sur un bouton', () => {
  expect(holding(heavy, 'lever', true).interact('cmd')).toBe(false);
  expect(holding(heavy, 'switch', true).interact('cmd')).toBe(true);
});

test('sans le réglage, R-01 chargé actionne tout comme avant', () => {
  expect(holding(heavy, 'two-hands', false).interact('cmd')).toBe(true);
});

test('le schéma refuse des bornes hors limites et des mains sur un décor', () => {
  expect(() => room([control('valve-turns', { mechanism: { type: 'crank', axis: 'z', stops: 24, perTurn: 2 } })])).toThrow();
  expect(() => room([control('block', { hold: { hands: 2 } })])).toThrow();
});
