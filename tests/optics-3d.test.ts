import { expect, it } from 'vitest';
import room from './fixtures/scenes/vertical-light-lab.json';
import { World } from '../src/runtime/world';
import { use } from './hands-kit';

it('réfléchit un rayon horizontal vers un détecteur en hauteur', () => {
  const world = new World(room);
  expect(world.active('receiver')).toBe(false);
  expect(use(world, 'crank')).toBe(true);
  expect(world.beams[1]?.[1][1]).toBeCloseTo(1.67);
  expect(world.beams[1]?.[1][2]).toBeCloseTo(-0.75);
  expect(world.active('lamp')).toBe(true);
  expect(use(world, 'crank')).toBe(true);
  expect(world.active('lamp')).toBe(false);
});

it('incline le faisceau au départ et vérifie les limites réelles du miroir', () => {
  const source = room.entities.find(entity => entity.id === 'source')!;
  const receiver = room.entities.find(entity => entity.id === 'receiver')!;
  const mirror = room.entities.find(entity => entity.id === 'mirror')!;
  const direct = new World({ ...room, entities: [
    { ...source, mechanism: { ...source.mechanism, elevation: Math.PI / 4 } },
    { ...receiver, position: [0, 1.47, -0.8] },
  ], links: [] });
  expect(direct.active('receiver')).toBe(true);
  const miss = new World({
    ...room, entities: room.entities.map(entity => entity === mirror ? { ...mirror, position: [0.3, 0.47, -0.75] } : entity),
  });
  expect(use(miss, 'crank')).toBe(true);
  expect(miss.active('receiver')).toBe(false);
});
