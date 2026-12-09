import { expect, it } from 'vitest';
import room from './fixtures/scenes/weight-lab.json';
import { World } from '../src/runtime/world';

it('pousse par pas de 5 cm, détecte la masse sur la plaque et libère la porte', () => {
  const world = new World(room);
  const cargo = world.room.entities.find(entity => entity.id === 'cargo')!;
  expect(world.active('gate')).toBe(false);
  expect(world.interact('cargo')).toBe(true);
  expect(world.position(cargo)[2]).toBeCloseTo(0.95);
  // The robot follows the block, 45 cm behind it.
  const press = () => { world.player[2] = world.position(cargo)[2] + 0.45; expect(world.interact('cargo')).toBe(true); };
  for (let i = 0; i < 4; i++) press();
  expect(world.position(cargo)[2]).toBeCloseTo(0.75);
  expect(world.active('gate')).toBe(false);
  // Onto the plate (centre z 0.5, 34 cm wide): active while the block's centre is on it.
  let presses = 0;
  while (!world.active('gate') && presses < 10) { press(); presses++; }
  expect(world.active('gate')).toBe(true);
  expect(world.position(cargo)[2]).toBeCloseTo(0.65);
  while (world.active('gate') && presses < 30) { press(); presses++; }
  expect(world.active('gate')).toBe(false);
  expect(world.position(cargo)[2]).toBeCloseTo(0.3);
});

it('vérifie le trajet de poussée et garde le bloc en place devant un obstacle', () => {
  // The stop is 1 cm ahead of the block's face (z 0.88): one step of 5 cm would cross it.
  const world = new World({ ...room, entities: [...room.entities, {
    id: 'barrier', label: 'Butée', position: [0, 0.15, 0.86], size: [0.4, 0.3, 0.02],
    solid: true, color: '#000000',
  }] });
  const cargo = world.room.entities.find(entity => entity.id === 'cargo')!;
  expect(world.interact('cargo')).toBe(false);
  expect(world.position(cargo)[2]).toBe(1);
  expect(world.active('gate')).toBe(false);
});
