import { expect, it } from 'vitest';
import type { Entity } from '../src/content/room';
import { PushBlocks } from '../src/runtime/push-blocks';

const block = (id: string, position: Entity['position'], weight: number): Entity => ({
  id, label: id, position, size: [0.24, 0.28, 0.24], color: '#e1a555', solid: true, mechanism: { type: 'push-block', weight },
} as Entity);
const plate = (threshold: number): Entity => ({
  id: 'plate', label: 'Plaque', position: [0, 0.015, 1], size: [0.4, 0.03, 0.4], color: '#75d9af', solid: false,
  mechanism: { type: 'weight-plate', threshold },
} as Entity);
const ledge: Entity = { id: 'ledge', label: 'Rebord', position: [0, 0.5, 0.5], size: [1, 1, 0.5], color: '#888888', solid: true } as Entity;

function setup(threshold: number) {
  // A heavy block already on the plate; a light block on the ledge, behind it.
  const entities = [ledge, plate(threshold), block('low', [0, 0.17, 1], 2), block('high', [0, 1.14, 0.62], 1)];
  const blocks = new PushBlocks(entities);
  const locate = (entity: Entity) => blocks.position(entity) ?? entity.position;
  const push = (id: string, player: Entity['position']) => blocks.push(entities.find(entity => entity.id === id)!, player, locate, () => true);
  const active = () => Object.fromEntries(blocks.signals()).plate;
  return { blocks, push, active, locate, entities };
}

it('un bloc poussé du rebord sur un bloc posé sur la plaque s’empile et ajoute son poids', () => {
  const { push, active, locate, entities } = setup(3);
  expect(active()).toBe(false);
  // Ten presses of E (5 cm each, ADR 0086) north: off the ledge onto the lower block.
  for (let i = 0; i < 10; i++) {
    const [, , z] = locate(entities[3]!);
    expect(push('high', [0, 1, z - 0.4]), `poussée ${i + 1}`).toBe(true);
  }
  const [, y, z] = locate(entities[3]!);
  expect(z).toBeCloseTo(1.12, 6);
  // Rests on the lower block: its top is 0.03 + 0.28.
  expect(y).toBeCloseTo(0.03 + 0.28 + 0.14, 6);
  expect(active()).toBe(true);
});

it('un bloc empilé hors de la plaque ne compte pas, et un seul bloc ne suffit pas', () => {
  const { blocks, active } = setup(3);
  expect(active()).toBe(false);
  // The upper block placed beside the stack, at floor level away from the plate.
  expect(blocks.restore({ low: [0, 0.17, 1], high: [1, 0.14, 1] })).toBe(true);
  expect(active()).toBe(false);
  expect(blocks.restore({ low: [0, 0.17, 1], high: [0, 0.45, 1] })).toBe(true);
  expect(active()).toBe(true);
});

it('un bloc poussé sur un ascenseur au ras du sol monte avec lui, puis se pousse sur le palier', async () => {
  const { World } = await import('../src/runtime/world');
  const { createClosedRoom } = await import('../src/content/room-builder');
  const { roomSchema } = await import('../src/content/room-migrations');
  const shell = createClosedRoom('lift-cargo', 'Ascenseur et bloc', { width: 6, depth: 6, height: 3 });
  const room = roomSchema.parse({
    ...shell, spawn: [0, 0, 2],
    entities: [
      ...shell.entities,
      { id: 'lift', label: 'Ascenseur', position: [0, 0.03, 0], size: [1, 0.06, 1], color: '#6fb4d8', solid: true,
        mechanism: { type: 'elevator', mode: 'signal', travel: 0.94, speed: 0.5, dwell: 1 } },
      { id: 'call', label: 'Appel', position: [2, 0.05, 2], size: [0.2, 0.1, 0.2], color: '#ffd166', solid: false, mechanism: { type: 'switch', initial: false } },
      { id: 'landing', label: 'Palier', position: [0, 0.5, -1.25], size: [2, 1, 1.5], color: '#888888', solid: true },
      { id: 'crate', label: 'Bloc', position: [0, 0.14, 0.75], size: [0.24, 0.28, 0.24], color: '#e1a555', solid: true, mechanism: { type: 'push-block', weight: 1 } },
    ],
    links: [{ from: 'call', to: 'lift', input: 'in' }],
  });
  const world = new World(room);
  const crate = world.room.entities.find(entity => entity.id === 'crate')!;
  // Ten presses of E (5 cm each) north: over the 6 cm lip onto the platform.
  for (let i = 0; i < 10; i++) {
    world.player.splice(0, 3, 0, 0, world.position(crate)[2] + 0.45);
    expect(world.interact('crate'), `poussée ${i + 1}`).toBe(true);
  }
  expect(world.position(crate)[1]).toBeCloseTo(0.06 + 0.14, 6);
  world.player.splice(0, 3, 2, 0, 2.3);
  expect(world.interact('call')).toBe(true);
  for (let tick = 0; tick < 30 * 3; tick++) world.step(0, 0, 1 / 30);
  // Carried to the landing level (platform top 1.0).
  expect(world.position(crate)[1]).toBeCloseTo(1 + 0.14, 6);
  // From the platform, pushed north onto the landing (fifteen steps of 5 cm).
  for (let i = 0; i < 15; i++) {
    world.player.splice(0, 3, 0, 1, world.position(crate)[2] + 0.45);
    expect(world.interact('crate'), `poussée au palier ${i + 1}`).toBe(true);
  }
  expect(world.position(crate)[2]).toBeLessThan(-0.4);
  expect(world.position(crate)[1]).toBeCloseTo(1 + 0.14, 6);
  // Its snapshot restores the carried height.
  const again = World.restore(room, JSON.parse(JSON.stringify(world.snapshot())))!;
  expect(again).toBeDefined();
  expect(again.position(again.room.entities.find(entity => entity.id === 'crate')!)[1]).toBeCloseTo(1.14, 6);
});
