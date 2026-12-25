import { expect, it } from 'vitest';
import { createClosedRoom } from '../src/content/room-builder';
import { insertPrefab } from '../src/content/prefabs';
import { World } from '../src/runtime/world';
import { act, use } from './hands-kit';

const empty = () => createClosedRoom('studio-room', 'Atelier', { width: 4, depth: 4, height: 2.4 });

it('développe une porte et sa console imbriquée sans croiser les instances', () => {
  const room = insertPrefab(insertPrefab(empty(), 'gate', [0.5, 0, -0.45]), 'gate', [-1, 0, -1]);
  const world = new World(room);
  expect(use(world, 'gate-1-console-switch')).toBe(true);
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
  expect(act(world, { type: 'interact', entity: 'key-lock-1-key' })).toBe(true);
  world.player.splice(0, 3, 0.65, 0, -0.2);
  expect(act(world, { type: 'interact', entity: 'key-lock-1-lock' })).toBe(true);
  expect(world.active('key-lock-1-lock')).toBe(true);
});

it('coffre à code : le code se lit sous la lampe, le clavier ouvre la trappe et libère la clé', async () => {
  const { createClosedRoom } = await import('../src/content/room-builder');
  const { World } = await import('../src/runtime/world');
  const shell = createClosedRoom('s', 'Coffre', { width: 5, depth: 5, height: 2.5 });
  const room = insertPrefab({ ...shell, spawn: [0, 0, 1.6] }, 'code-safe', [0, 0, 0]);
  const world = new World(room);
  // The key is behind the closed hatch: out of reach.
  world.player.splice(0, 3, 0, 0, 0.75);
  world.heading = 0;
  expect(act(world, { type: 'interact', entity: 'code-safe-1-key' })).toBe(false);
  // The code on the floor is a clue revealed by the robot lamp.
  const code = room.entities.find(entity => entity.id === 'code-safe-1-code')!;
  world.step(0, 0, 1 / 30);
  expect(world.visible(code)).toBe(false);
  // The lamp beam meets the floor about 65 cm ahead of R-01: step back to read it.
  world.player.splice(0, 3, 0, 0, 1.3);
  world.body.lamp = true;
  world.step(0, 0, 1 / 30);
  expect(world.visible(code)).toBe(true);
  // A wrong code is refused, the right one opens the hatch.
  world.player.splice(0, 3, 0.31, 0, 0.55);
  expect(world.submitAnswer('code-safe-1-keypad', '0000')).toBe('incorrect');
  expect(world.submitAnswer('code-safe-1-keypad', ' 1984 ')).toBe('accepted');
  for (let i = 0; i < 90; i++) world.step(0, 0, 1 / 30);
  expect(world.active('code-safe-1-door')).toBe(true);
  world.player.splice(0, 3, 0, 0, 0.6);
  expect(act(world, { type: 'interact', entity: 'code-safe-1-key' })).toBe(true);
  expect(world.carriedItem).toBe('code-safe-1-key');
});
