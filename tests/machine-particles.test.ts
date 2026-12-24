import { describe, expect, it } from 'vitest';
import { Matrix4, Object3D } from 'three';
import { kitAssets } from '../src/content/kit-catalog';
import { FIXED_PARTICLES, keptParticles, MACHINE_PARTICLES, type Particles } from '../src/content/machine-particles';
import { usineRoom } from '../src/content/maps/usine';
import { roomSchema } from '../src/content/room-migrations';
import { models as first } from '../src/rendering/kit/assets-decor-37';
import { models as second } from '../src/rendering/kit/assets-decor-39';
import { HIDDEN, REST, rigOf, type Model } from '../src/rendering/kit/machine-rig';

const models: Record<string, Model> = { ...first, ...second };
const names = Object.keys(MACHINE_PARTICLES);
const rig = (name: string, particles?: Particles) => rigOf(models[name]!)({ size: models[name]!.size, color: '#888888', home: 0, takesOff: false, particles });
const triangles = (name: string, particles?: Particles) => rig(name, particles).geometry.getAttribute('position').count / 3;

describe('what flies out of a machine (USINE-3)', () => {
  it('is named for each machine that has some, and for no other', () => {
    expect(Object.keys(models).filter(name => models[name]!.loose).sort()).toEqual([...names].sort());
  });

  it.each(names)('%s: the parts named are those that are hidden at rest and seen at work', name => {
    const model = models[name]!, count = model.build('#888888').length, seen = new Set<number>();
    const frames = Array.from({ length: count }, () => new Matrix4());
    const size = (k: number) => Math.cbrt(Math.abs(frames[k]!.determinant()));
    model.pose(REST, frames);
    expect(frames.flatMap((_, k) => (size(k) < 2 * HIDDEN ? [k] : []))).toEqual(model.loose);
    for (let step = 0; step < 200; step++) {
      model.pose({ ...REST, run: step * 0.05, share: step / 200, going: 1 }, frames);
      for (const k of model.loose!) if (size(k) > 0.1) seen.add(k);
    }
    expect([...seen].sort((a, b) => a - b)).toEqual(model.loose);
  });

  it.each(names)('%s: taken off, nothing of them is left; fewer cost less, and as modelled is what it was', name => {
    const whole = triangles(name), none = triangles(name, { amount: 0 }), half = triangles(name, { amount: 0.5 });
    expect(none).toBeLessThan(half);
    expect(half).toBeLessThan(whole);
    expect(triangles(name, {})).toBe(whole);
    if (!FIXED_PARTICLES.has(name)) expect(triangles(name, { amount: 2 }) - whole).toBe(whole - none);
  });

  it('draws them at their size, those added too, and the machine as it was', () => {
    const none = triangles('cube-press', { amount: 0 });
    /** How wide each particle is drawn, in the middle of the work: they come last in the mesh. */
    const widths = (particles?: Particles) => {
      const press = rig('cube-press', particles), object = new Object3D();
      for (let k = 0; k < 40; k++) press.update(object, k * 0.05, { on: true, share: 0.7 });
      const at = press.geometry.getAttribute('position'), each = (triangles('cube-press') - none) * 3 / 4;
      return Array.from({ length: (at.count - none * 3) / each }, (_, n) => {
        const xs = Array.from({ length: each }, (_unused, k) => at.getX(none * 3 + n * each + k));
        return Math.max(...xs) - Math.min(...xs);
      });
    };
    const plain = widths(), large = widths({ size: 2 }), many = widths({ size: 0.5, amount: 2 });
    expect([plain.length, large.length, many.length]).toEqual([4, 4, 8]);
    plain.forEach((width, k) => { expect(large[k]).toBeCloseTo(2 * width, 4); expect(many[k]).toBeCloseTo(width / 2, 4); });
    for (const width of many) expect(width).toBeGreaterThan(0.01);
  });

  it('spreads what is kept, and never keeps none unless asked', () => {
    expect([keptParticles(4, 0.5), keptParticles(4, 1), keptParticles(2, 0.25), keptParticles(4, 0)]).toEqual([[1, 3], [0, 1, 2, 3], [0], []]);
  });

  it('is kept by the level, within its limits', () => {
    const room = usineRoom(), press = room.entities.find(entity => entity.model === 'cube-press')!;
    const given = (particles: object) => roomSchema.safeParse({ ...room, entities: room.entities.map(entity => (entity === press ? { ...entity, mechanism: { ...entity.mechanism, particles } } : entity)) });
    expect(given({ size: 0.5, amount: 0 }).success).toBe(true);
    expect(given({ size: 5 }).success).toBe(false);
    for (const name of names) expect(kitAssets).toHaveProperty(name);
  });
});
