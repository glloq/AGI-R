import { expect, it } from 'vitest';
import { createClosedRoom } from '../src/content/room-builder';
import { insertPrefab } from '../src/content/prefabs';
import { World } from '../src/runtime/world';

const empty = () => createClosedRoom('studio-room', 'Atelier', { width: 4, depth: 4, height: 2.4 });

it('développe une porte et sa console imbriquée sans croiser les instances', () => {
  const room = insertPrefab(insertPrefab(empty(), 'gate', [0.5, 0, -0.45]), 'gate', [-1, 0, -1]);
  const world = new World(room);
  expect(world.interact('gate-1-console-switch')).toBe(true);
  expect(world.active('gate-1-console-lamp')).toBe(true);
  expect(world.active('gate-1-door')).toBe(true);
  expect(world.active('gate-2-door')).toBe(false);
  expect(room.entities.find(entity => entity.id === 'gate-2-console-base')?.position).toEqual([-1.45, 0.11, -1]);
});

it('rejette un prefab inconnu ou hors limites sans modifier la salle', () => {
  const room = empty();
  expect(() => insertPrefab(room, 'toString', [0, 0, 0])).toThrow(/Prefab inconnu/);
  expect(() => insertPrefab(room, 'bench', [100, 0, 0])).toThrow();
  expect(room.entities).toHaveLength(6);
});
