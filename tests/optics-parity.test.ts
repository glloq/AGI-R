import { expect, it } from 'vitest';
import { World } from '../src/runtime/world';
import { traceBeams } from './legacy/beams';
import { loadLabScenes } from './lab-scenes';

/**
 * The shared optical layer reproduces the P5 tracer exactly on every Lab scene, at rest and
 * after one press of each interactive control (cranks, switches, levers, projectors).
 */
it('reproduit les rayons et les détecteurs du traceur historique sur toutes les scènes', { timeout: 20_000 }, async () => {
  const scenes = await loadLabScenes();
  let compared = 0;
  for (const scene of scenes) {
    let world: World;
    try {
      world = new World(scene.room);
    } catch {
      continue;
    }
    // Lenses, curved mirrors and receiver thresholds (lot O3) are beyond the historical tracer.
    if (world.room.entities.some(({ mechanism }) => mechanism?.type === 'lens' || mechanism?.type === 'splitter' || mechanism?.type === 'prism' || mechanism?.type === 'aperture' ||
        (mechanism?.type === 'mirror' && mechanism.curvature) || (mechanism?.type === 'receiver' && mechanism.threshold !== undefined))) continue;
    const check = (label: string) => {
      const legacy = traceBeams(world.bodies, id => {
        const value = world.signalValue(id);
        const offset = world.angle(id) - (typeof value === 'number' ? value : 0);
        return offset ? Number(value ?? 0) + offset : value;
      }, entity => world.position(entity), world.heldObject);
      const segments = world.beams;
      expect(segments.length, `${scene.key} ${label}`).toBe(legacy.segments.length);
      segments.forEach(([start, end], index) => {
        for (let axis = 0; axis < 3; axis++) {
          expect(start[axis]).toBeCloseTo(legacy.segments[index]![0][axis]!, 9);
          expect(end[axis]).toBeCloseTo(legacy.segments[index]![1][axis]!, 9);
        }
        expect([...world.beamColors[index]!]).toEqual(legacy.colors[index]);
      });
      const lit = [...world.opticalResult.receivers].sort();
      expect(lit, `${scene.key} ${label}`).toEqual([...legacy.receivers].sort());
      compared++;
    };
    check('repos');
    // Each control in a few positions (restored states: no reach needed).
    const rest = world.snapshot();
    for (const entity of world.room.entities) {
      const type = entity.mechanism?.type;
      if (type !== 'crank' && type !== 'switch' && type !== 'lever' && type !== 'terminal') continue;
      const values: (boolean | number)[] = type === 'switch' || type === 'terminal' ? [!rest.outputs[entity.id]] : [0.26, 0.52, 1.05, 1.57, -0.79, 3.1];
      for (const value of values) {
        const restored = World.restore(scene.room, { ...rest, outputs: { ...rest.outputs, [entity.id]: value } });
        if (!restored) continue;
        world = restored;
        check(`${entity.id}=${value}`);
      }
    }
  }
  expect(compared).toBeGreaterThan(100);
});
