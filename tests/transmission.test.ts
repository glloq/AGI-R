import { expect, it } from 'vitest';
import { insertPrefab } from '../src/content/prefabs';
import { createClosedRoom } from '../src/content/room-builder';
import { World } from '../src/runtime/world';
import { use } from './hands-kit';

it('parcourt les crans dans les deux sens et traduit leur angle en ouverture', () => {
  const room = createClosedRoom('test-room', 'Atelier', { width: 4, depth: 4, height: 2.4 });
  const world = new World(insertPrefab({ ...room, spawn: [0, 0, 0.75] }, 'transmission', [0, 0, 0]));
  const valve = 'transmission-1-lever';
  for (const [input, output, open] of [[-0.5, 1.2, false], [0, 0.2, true], [0.5, -0.8, false], [0, 0.2, true], [-0.5, 1.2, false]] as const) {
    expect(world.angle(valve)).toBeCloseTo(input);
    expect(world.angle('transmission-1-gear')).toBeCloseTo(output);
    expect(world.active('transmission-1-door')).toBe(open);
    expect(use(world, valve)).toBe(true);
  }
});
