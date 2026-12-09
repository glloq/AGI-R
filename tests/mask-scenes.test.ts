import { expect, it } from 'vitest';
import { photoFilterRoom, photoMaskRoom, photoMatrixRoom } from './fixtures/scenes/mask-scenes';
import { World } from '../src/runtime/world';
import { contentLuminance } from '../src/runtime/optics/photo-content';

const project = (world: World, throwRatio = 1.5, images: { image: string; entity: string; rect: [number, number, number, number] }[] = []) => {
  world.apply({ type: 'photo', content: { images, throwRatio, aspect: 4 / 3 } });
  world.apply({ type: 'projector', on: true });
  world.heading = 0;
  world.step(0, 0, 1 / 30);
};
const lever = (world: World, index: number) => {
  world.player.splice(0, 3, 0.6, 0, 1.0);
  expect(world.apply({ type: 'set-step', entity: 'lever', index })).toBe(true);
  world.player.splice(0, 3, 0, 0, 1.0);
  world.step(0, 0, 1 / 30);
};

it.each([1.5, 0.96])('filtre partiel : rouge à gauche, blanc à droite (rapport %s)', throwRatio => {
  const world = new World(photoFilterRoom());
  project(world, throwRatio);
  expect(world.projections.map(item => item.via.join('>'))).toEqual(['', 'filter']);
  expect(world.projections[1]!.tint).toEqual([1, 0, 0]);
  expect(world.active('red')).toBe(true);
  expect(world.active('white')).toBe(true);
  expect(world.active('door')).toBe(true);
});

it.each([1.5, 0.96])('diaphragme : refermé, seul le capteur central reste éclairé (rapport %s)', throwRatio => {
  const world = new World(photoMaskRoom());
  project(world, throwRatio);
  expect(world.active('centre')).toBe(true);
  expect(world.active('outer')).toBe(true);
  expect(world.active('door')).toBe(false);
  lever(world, 1);
  expect(world.active('centre')).toBe(true);
  expect(world.active('outer')).toBe(false);
  expect(world.active('door')).toBe(true);
});

it.each([0, 0.025, -0.025])('matrice : seule la cellule centrale éclairée ouvre la porte (cap %s)', heading => {
  const world = new World(photoMatrixRoom());
  project(world, 0.96);
  expect(world.active('matrix')).toBe(false);
  lever(world, 1);
  world.heading = heading;
  world.step(0, 0, 1 / 30);
  expect(world.active('matrix')).toBe(true);
  expect(world.active('door')).toBe(true);
  // Projector off: every cell dark, the centre misses.
  world.apply({ type: 'projector', on: false });
  world.step(0, 0, 1 / 30);
  expect(world.active('matrix')).toBe(false);
});

it('la logique lit le contenu d’auteur de la photo, jamais ses pixels capturés', () => {
  const content = { images: [{ image: 'img-share-4-a', entity: 'a', rect: [0.25, 0.25, 0.75, 0.75] as [number, number, number, number] }], throwRatio: 1.5, aspect: 4 / 3 };
  // Outside the picture of A: unknown (light without known pattern).
  expect(contentLuminance(content, [0.45, 0.45])).toBeUndefined();
  // Inside: the regenerated share pixel, black or white.
  const value = contentLuminance(content, [0, 0]);
  expect([0, 1]).toContain(value);
  // The player's mirror flips where the logic reads.
  const left = contentLuminance(content, [-0.2, 0.1]);
  expect(contentLuminance(content, [0.2, 0.1], [true, false])).toBe(left);
});
