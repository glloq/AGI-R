import { expect, test } from 'vitest';
import { kitAssetIds, kitFinish } from '../src/content/asset-kit';
import type { Entity } from '../src/content/room';
import { FINISHES, KitLibrary } from '../src/rendering/kit/scene';

const prop = (id: string, model: Entity['model'], x: number): Entity =>
  ({ id, label: id, position: [x, 0.5, 0], size: [0.6, 1, 0.6], color: '#888888', solid: true, model }) as Entity;

test('chaque asset du kit a un fini, et les lots statiques sont regroupés par fini', () => {
  for (const asset of kitAssetIds) expect(['paint', 'metal', 'gloss', 'matte']).toContain(kitFinish(asset));
  expect(kitFinish('locker')).toBe('metal');
  expect(kitFinish('sofa')).toBe('matte');
  expect(kitFinish('monitor')).toBe('gloss');
  expect(kitFinish('block')).toBe('paint');
  const kit = new KitLibrary();
  const meshes = kit.buildStatic([prop('a', 'locker', 0), prop('b', 'tank', 1), prop('c', 'sofa', 2), prop('d', 'block', 3)]);
  const materials = new Set(meshes.map(mesh => (mesh.material as { name: string }).name || 'paint'));
  // Locker and tank share one metal batch: three batches for three finishes.
  expect(meshes).toHaveLength(3);
  expect(materials).toEqual(new Set(['kit:metal', 'kit:matte', 'paint']));
  const metal = meshes.find(mesh => (mesh.material as { name: string }).name === 'kit:metal')!.material as unknown as { roughness: number; metalness: number };
  expect(metal.roughness).toBe(FINISHES.metal.roughness);
  expect(metal.metalness).toBe(FINISHES.metal.metalness);
  // Without reflections (economy profile) metal stays readable: lower metalness, in place.
  kit.setReflective(false);
  expect(metal.metalness).toBeCloseTo(FINISHES.metal.metalness * 0.4, 6);
  kit.dispose();
});
