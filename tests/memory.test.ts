import { expect, it } from 'vitest';
import room from './fixtures/scenes/memory-lab.json';
import { World } from '../src/runtime/world';

const tick = (world: World) => world.step(0, 0, 1 / 30);

it('conserve une impulsion dans la boucle, puis la réinitialise', () => {
  const world = new World(room);
  world.player[0] = -0.425;
  expect(world.interact('set')).toBe(true);
  expect(world.active('gate')).toBe(false);
  tick(world);
  expect(world.active('gate')).toBe(true);
  for (let i = 0; i < 20; i++) tick(world);
  expect(world.active('set')).toBe(false);
  expect(world.active('gate')).toBe(true);
  world.player[0] = 0.425;
  expect(world.interact('reset')).toBe(true);
  tick(world);
  expect(world.active('gate')).toBe(false);
});

it('échange les valeurs de deux mémoires au même tick sans dépendre de leur ordre', () => {
  const entity = (id: string, initial: boolean) => ({
    id, label: id, position: [0, 0, 0], size: [1, 1, 1], color: '#000000',
    solid: false, mechanism: { type: 'tick-delay', initial },
  });
  const world = new World({ ...room, entities: [entity('first', true), entity('second', false)], links: [
    { from: 'first', to: 'second' }, { from: 'second', to: 'first' },
  ] });
  expect([world.active('first'), world.active('second')]).toEqual([true, false]);
  tick(world);
  expect([world.active('first'), world.active('second')]).toEqual([false, true]);
  tick(world);
  expect([world.active('first'), world.active('second')]).toEqual([true, false]);
});

it('diffère toute la mise à jour si une mémoire ferme la porte sur le robot', () => {
  const gate = room.entities.find(entity => entity.id === 'gate')!;
  const memory = room.entities.find(entity => entity.id === 'memory')!;
  const first = { ...memory, id: 'first', mechanism: { type: 'tick-delay', initial: true } };
  const second = { ...memory, id: 'second' };
  const world = new World({ ...room, spawn: [0, 0, -0.9], entities: [first, second, gate], links: [
    { from: 'first', to: 'second' }, { from: 'second', to: 'first' }, { from: 'first', to: 'gate' },
  ] });
  tick(world);
  expect([world.active('first'), world.active('second'), world.active('gate')]).toEqual([true, false, true]);
  world.player[2] = -1.5;
  tick(world);
  expect([world.active('first'), world.active('second'), world.active('gate')]).toEqual([false, true, false]);
});
