import { expect, it } from 'vitest';
import { SLIME } from './fixtures/maps/complexe-valides/99-slime';
import { LASER_TARGET } from './fixtures/maps/complexe-valides/99-tir-laser';
import { LASER } from '../src/runtime/laser';
import { World } from '../src/runtime/world';
import { at, directValides, settle } from './complexe-kit';

// Complexe, laser of R-01 (docs/165).
it('Complexe : la cible du hall s’allume, visée depuis la sortie de la capsule', () => {
  const world = new World(directValides());
  settle(world, 1);
  at(world, 1.7, 4, -Math.PI / 2);
  const target = world.room.entities.find(entity => entity.id === LASER_TARGET)!;
  expect(world.capabilities.hudState('laser')).toBe('available');
  expect(world.apply({ type: 'laser', at: target.position })).toBe(true);
  expect(world.active(LASER_TARGET)).toBe(true);
  world.step(0, 0, 1 / 30);
  world.step(0, 0, 1 / 30);
  expect(world.announcements().map(item => item.message)).toContain('Cible touchée.');
  settle(world, LASER.lit / 30);
  expect(world.active(LASER_TARGET)).toBe(false);
});

it('Complexe : le slime touché s’endort, puis se réveille', () => {
  const world = new World(directValides());
  world.slimes!.order(SLIME, 'wake');
  at(world, 10, 5.6, -Math.PI / 2);
  settle(world, 0.2);
  const body = world.room.entities.find(entity => entity.id === SLIME)!;
  const asleep = () => world.snapshot().slimes!.actors[SLIME]!.order === 'asleep';
  expect(asleep()).toBe(false);
  expect(world.apply({ type: 'laser', at: world.position(body) })).toBe(true);
  settle(world, 0.2);
  expect(asleep()).toBe(true);
  settle(world, 5.5);
  expect(asleep()).toBe(false);
});
