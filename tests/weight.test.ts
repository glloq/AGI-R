import { expect, it } from 'vitest';
import room from '../src/content/weight-lab.json';
import { World } from '../src/runtime/world';

it('pousse par pas, détecte la masse sur la plaque et libère la porte', () => {
  const world = new World(room);
  const cargo = world.room.entities.find(entity => entity.id === 'cargo')!;
  expect(world.active('gate')).toBe(false);
  expect(world.interact('cargo')).toBe(true);
  expect(world.position(cargo)[2]).toBeCloseTo(0.75);
  expect(world.active('gate')).toBe(false);
  world.player[2] = 1.2;
  expect(world.interact('cargo')).toBe(true);
  expect(world.active('gate')).toBe(true);
  expect(world.interact('cargo')).toBe(true);
  expect(world.active('gate')).toBe(false);
});

it('vérifie le trajet de poussée et garde le bloc en place devant un obstacle', () => {
  const world = new World({ ...room, entities: [...room.entities, {
    id: 'barrier', label: 'Butée', position: [0, 0.15, 0.82], size: [0.4, 0.3, 0.02],
    solid: true, color: '#000000',
  }] });
  const cargo = world.room.entities.find(entity => entity.id === 'cargo')!;
  expect(world.interact('cargo')).toBe(false);
  expect(world.position(cargo)[2]).toBe(1);
  expect(world.active('gate')).toBe(false);
});
