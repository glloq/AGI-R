import { expect, it } from 'vitest';
import { gripRoom } from './fixtures/scenes/lab-prefab-scenes';
import { World } from '../src/runtime/world';

it('réoriente et pose un miroir pour activer un détecteur', () => {
  const world = new World(gripRoom);
  expect(world.active('grip-receiver')).toBe(false);
  expect(world.toggleGrip()).toBe('picked');
  const mirror = world.heldObject!;
  expect(mirror.id).toBe('mobile-mirror');
  for (let i = 0; i < 3; i++) expect(world.rotateGrip(1)).toBe(true);
  expect(world.active('grip-receiver')).toBe(false);
  expect(world.toggleGrip()).toBe('placed');
  expect(world.heldObject).toBeUndefined();
  expect(world.position(mirror)[2]).toBeCloseTo(0.1);
  expect(world.angle(mirror.id)).toBeCloseTo(Math.PI / 4);
  expect(world.active('grip-receiver')).toBe(true);
  expect(world.toggleGrip()).toBe('picked');
  expect(world.active('grip-receiver')).toBe(false);
});

it('transporte un objet et refuse de le poser dans un obstacle', () => {
  const world = new World({
    ...gripRoom,
    entities: [...gripRoom.entities, {
      id: 'obstacle', label: 'Obstacle', position: [0.4, 0.15, 0.5], size: [0.08, 0.3, 0.12],
      color: '#808080', solid: true,
    }],
  });
  expect(world.toggleGrip()).toBe('picked');
  const mirror = world.heldObject!;
  world.heading = -Math.PI / 2;
  expect(world.position(mirror)[0]).toBeCloseTo(0.4);
  expect(world.angle(mirror.id)).toBeCloseTo(-Math.PI / 2);
  expect(world.toggleGrip()).toBe('blocked');
  expect(world.heldObject).toBe(mirror);
  world.heading = Math.PI;
  expect(world.toggleGrip()).toBe('placed');
  expect(world.position(mirror)[2]).toBeCloseTo(0.9);
  expect(world.angle(mirror.id)).toBeCloseTo(Math.PI);
});

it('saisit et déplace un accessoire sans mécanisme', () => {
  const world = new World({ ...gripRoom, spawn: [-0.7, 0, 0.5] });
  expect(world.toggleGrip()).toBe('picked');
  const sample = world.heldObject!;
  expect(sample.id).toBe('sample');
  // MAINS-9: a plain thing turns too, by R-01 and by R and T.
  expect(world.rotateGrip(1)).toBe(true);
  expect(world.angle(sample.id)).toBeCloseTo(Math.PI / 12, 6);
  world.step(0, 1, 0.2, false);
  expect(world.toggleGrip()).toBe('placed');
  expect(world.position(sample)[2]).toBeGreaterThan(0.3);
});
