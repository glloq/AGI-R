import { expect, it } from 'vitest';
import { createClosedRoom } from '../src/content/room-builder';
import { World } from '../src/runtime/world';

it('génère une enveloppe fermée et un départ libre à échelle humaine', () => {
  const room = createClosedRoom('atelier', 'Atelier', { width: 4, depth: 5, height: 2.4 });
  const world = new World(room);
  expect(world.canSpawn(room.spawn)).toBe(true);
  expect(world.obstruction([0, 0.3, 0], [3, 0.3, 0])).toBeCloseTo(2 / 3);
  expect(world.obstruction([0, 0.3, 0], [-3, 0.3, 0])).toBeCloseTo(2 / 3);
  expect(world.obstruction([0, 0.3, 0], [0, 0.3, 4])).toBeCloseTo(2.5 / 4);
  expect(world.obstruction([0, 0.3, 0], [0, 0.3, -4])).toBeCloseTo(2.5 / 4);
  expect(world.obstruction([0, 0.3, 0], [0, 3.3, 0])).toBeCloseTo(2.1 / 3);
  expect(world.obstruction([0, 0.3, 0], [0, -0.3, 0])).toBeCloseTo(0.5);
  expect(createClosedRoom('hall', 'Hall', { width: 12, depth: 10, height: 4 }).entities).toHaveLength(6);
  expect(() => createClosedRoom('atelier', 'Atelier', { width: 13, depth: 5, height: 2.4 })).toThrow();
  expect(() => createClosedRoom('atelier', 'Atelier', { width: 6, depth: 5, height: 4.5 })).toThrow();
});
