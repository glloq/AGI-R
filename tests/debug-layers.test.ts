import { expect, test } from 'vitest';
import { heightsRoom } from './fixtures/scenes/heights-room';
import { boxEdges, DebugOverlay, lightLines } from '../src/rendering/debug-layers';
import { World } from '../src/runtime/world';

test('les arêtes d’une boîte et les lignes d’une lumière', () => {
  expect(boxEdges([0, 0, 0], [2, 2, 2])).toHaveLength(12 * 2 * 3);
  const spot = { id: 's', label: 's', position: [0, 2, 0], size: [0.2, 0.2, 0.2], color: '#fff', solid: false,
    mechanism: { type: 'light', kind: 'spot', style: 'spot', intensity: 3, range: 4, angle: 0.5, yaw: 0, pitch: -Math.PI / 2, on: true, shadows: false } } as Parameters<typeof lightLines>[0];
  const lines = lightLines(spot);
  // Spot pointing down: the cone base circle lies 4 m below the light.
  expect(lines.length).toBe((24 * 2 + 8 * 2) * 3);
  expect(Math.min(...lines.filter((_, i) => i % 3 === 1))).toBeCloseTo(-2, 6);
});

test('le débogage montre les collisions (objets mobiles compris), les lumières et les zones', () => {
  const world = new World(heightsRoom());
  const overlay = new DebugOverlay();
  expect(overlay.update(world, { colliders: true, lights: true, zones: false })).toBe(true);
  expect(overlay.counts.colliders).toBe(world.bodies.filter(entity => entity.solid).length);
  expect(overlay.counts.lights).toBe(world.room.entities.filter(entity => entity.mechanism?.type === 'light').length);
  // Nothing moved: no new frame needed.
  expect(overlay.update(world, { colliders: true, lights: true, zones: false })).toBe(false);
  // A pushed block moves its box: the layer is rebuilt.
  world.player.splice(0, 3, -5.75, 1.2, -0.2);
  expect(world.interact('drop-block')).toBe(true);
  expect(overlay.update(world, { colliders: true, lights: true, zones: false })).toBe(true);
  overlay.dispose();
});
