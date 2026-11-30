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

it('la clé ouvre la porte à serrure, et le prefab garde ses références internes', async () => {
  const { createClosedRoom } = await import('../src/content/room-builder');
  const { World } = await import('../src/runtime/world');
  const shell = createClosedRoom('k', 'Clé', { width: 5, depth: 5, height: 2.5 });
  const room = insertPrefab({ ...shell, spawn: [0, 0, 1.6] }, 'key-lock', [0, 0, 0]);
  expect(room.entities.find(entity => entity.id === 'key-lock-1-lock')?.mechanism).toMatchObject({ type: 'socket', item: 'key-lock-1-key' });
  const world = new World(room);
  world.player.splice(0, 3, 0, 0, 1.1);
  world.heading = 0;
  expect(world.apply({ type: 'interact', entity: 'key-lock-1-key' })).toBe(true);
  world.player.splice(0, 3, 0.65, 0, -0.2);
  expect(world.apply({ type: 'interact', entity: 'key-lock-1-lock' })).toBe(true);
  expect(world.active('key-lock-1-lock')).toBe(true);
});
