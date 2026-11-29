import { expect, it } from 'vitest';
import { cipherShare, CIPHER_WIDTH } from '../src/runtime/visual-cipher';
import { insertPrefab } from '../src/content/prefabs';
import { createClosedRoom } from '../src/content/room-builder';
import { World } from '../src/runtime/world';

it('révèle le chiffre par superposition de deux trames de densité égale', () => {
  const source = cipherShare('masked-digit');
  const complement = cipherShare('masked-digit', '4');
  const bits = (value: number) => value.toString(2).replaceAll('0', '').length;
  expect(source.every(value => bits(value) === 2)).toBe(true);
  expect(complement.every(value => bits(value) === 2)).toBe(true);
  const bitmap = Array.from({ length: 7 }, (_, y) => Array.from({ length: 5 }, (_, x) => {
    const index = y * 4 * CIPHER_WIDTH + x * 4;
    return Number((source[index]! | complement[index]!) === 15);
  }).join(''));
  expect(bitmap).toEqual(['10010', '10010', '10010', '11111', '00010', '00010', '00010']);
  expect(cipherShare('autre-photo')).not.toEqual(source);
});

it('ouvre la porte après validation de la projection et saisie du chiffre', () => {
  const room = createClosedRoom('cipher-test', 'Test', { width: 4, depth: 4, height: 2.4 });
  const world = new World(insertPrefab({ ...room, spawn: [0, 0, 0.8] }, 'cipher', [0, 0, 0]));
  const target = world.room.entities.find(entity => entity.id === 'cipher-1-reader')!;
  expect(world.readPhoto(target, 'masked-digit')).toBe(false);
  expect(world.interact('cipher-1-crank')).toBe(true);
  expect(world.readPhoto(target, 'masked-digit')).toBe(true);
  expect(world.active('cipher-1-door')).toBe(false);
  world.player.splice(0, 3, -0.45, 0, 0.2);
  expect(world.submitAnswer('cipher-1-terminal', '7')).toBe('incorrect');
  expect(world.submitAnswer('cipher-1-terminal', '4')).toBe('accepted');
  expect(world.active('cipher-1-door')).toBe(true);
});
