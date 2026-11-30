import { expect, test } from 'vitest';
import { demoRoom } from '../src/content/demo-room';
import { robotDimensions } from '../src/runtime/robot';
import { World } from '../src/runtime/world';

function at(world: World, x: number, z: number, heading: number) {
  world.player.splice(0, 3, x, 0, z);
  world.heading = heading;
  world.drive(0, 0, 1 / 30);
}

function forward(world: World, seconds: number) {
  for (let t = 0; t < seconds; t += 1 / 30) world.drive(1, 0, 1 / 30);
  for (let t = 0; t < 0.5; t += 1 / 30) world.drive(0, 0, 1 / 30);
}

test('la salle de démo est à l’échelle humaine et le robot y est petit', () => {
  const room = demoRoom();
  const ceiling = room.entities.find(entity => entity.id === 'ceiling')!;
  expect(ceiling.position[1] - ceiling.size[1] / 2).toBeCloseTo(2.5, 6);
  const door = room.entities.find(entity => entity.id === 'door')!;
  expect(door.size[1]).toBeGreaterThan(5 * robotDimensions.height);
});

test('la démo se résout en conduisant : sous la table, socle, planche, interrupteur, réduit', () => {
  const world = new World(demoRoom());
  // From the floor the human-height switch is out of reach.
  at(world, 0.6, -1.0, 0);
  expect(world.nearestInteractable()?.id).not.toBe('wall-switch');
  // Under the work table: drive in from the north side, then pick the module up.
  at(world, -1.4, -0.4, Math.PI);
  forward(world, 0.5);
  expect(world.player[2]).toBeGreaterThan(0.1);
  expect(world.nearestInteractable()?.id).toBe('module');
  expect(world.apply({ type: 'interact', entity: 'module' })).toBe(true);
  // Into the socket by the door.
  at(world, -0.6, -1.75, 0);
  expect(world.nearestInteractable()?.id).toBe('socket');
  expect(world.apply({ type: 'interact', entity: 'socket' })).toBe(true);
  expect(world.active('socket')).toBe(true);
  expect(world.active('power')).toBe(false);
  // Up the plank onto the desk, then the switch is within reach.
  at(world, 1.2, 1.3, 0);
  forward(world, 4);
  expect(world.player[1]).toBeCloseTo(0.75, 2);
  expect(world.nearestInteractable()?.id).toBe('wall-switch');
  expect(world.apply({ type: 'interact', entity: 'wall-switch' })).toBe(true);
  expect(world.active('power')).toBe(true);
  // Through the human doorway into the alcove.
  at(world, -1.6, -1.8, 0);
  forward(world, 1.6);
  expect(world.player[2]).toBeLessThan(-2.9);
  expect(world.active('alcove-plate')).toBe(true);
});

test('porte fermée, le robot reste dans le bureau', () => {
  const world = new World(demoRoom());
  at(world, -1.6, -1.8, 0);
  forward(world, 1.6);
  expect(world.player[2]).toBeGreaterThan(-2.45);
});

test('le décor de la démo ne chevauche aucun solide', async () => {
  const { overlapping } = await import('../src/runtime/placement');
  const room = demoRoom();
  const clashes = room.entities.flatMap(entity => {
    const other = overlapping(room, entity);
    return other ? [`${entity.id} × ${other.id}`] : [];
  });
  expect(clashes).toEqual([]);
});
