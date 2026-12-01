import { expect, test } from 'vitest';
import { kitAssetIds, kitAssets } from '../src/content/asset-kit';
import { buildKitAsset } from '../src/rendering/kit/build';
import { Mesher, rgb } from '../src/rendering/kit/mesher';

test('contact interne éliminé, surface extérieure conservée', () => {
  const mesh = new Mesher();
  mesh.box([-0.5, 0, 0], [1, 1, 1], rgb('#ffffff'));
  mesh.box([0.5, 0, 0], [1, 1, 1], rgb('#ffffff'));
  expect(mesh.triangles).toBe(24);
  expect(mesh.removeHiddenFaces()).toBe(4);
  expect(mesh.triangles).toBe(20);
  expect(mesh.removeHiddenFaces()).toBe(0);
  expect(mesh.triangles).toBe(20);
});

test('faces coplanaires de même orientation et couleur distincte conservées', () => {
  const mesh = new Mesher();
  mesh.box([0, 0, 0], [1, 1, 1], rgb('#ffffff'));
  mesh.box([0, 0, 0], [1, 1, 1], rgb('#ff0000'));
  expect(mesh.removeHiddenFaces()).toBe(0);
});

test('indexation sans changement de triangles, normales ou couleurs', () => {
  const mesh = new Mesher();
  mesh.box([0, 0, 0], [1, 1, 1], rgb('#ffffff'));
  const original = mesh.geometry()!;
  const indexed = mesh.geometry(true, true)!;
  expect(indexed.index!.count).toBe(original.getAttribute('position').count);
  expect(indexed.getAttribute('position').count).toBe(24);
  for (const name of ['position', 'normal', 'color']) {
    const before = original.getAttribute(name);
    const after = indexed.getAttribute(name);
    for (let i = 0; i < indexed.index!.count; i++) {
      const j = indexed.index!.getX(i);
      expect([after.getX(j), after.getY(j), after.getZ(j)]).toEqual([before.getX(i), before.getY(i), before.getZ(i)]);
    }
  }
  original.dispose(); indexed.dispose();
});

test('chaque modèle garde son volume extérieur et ses parties lumineuses', () => {
  for (const id of kitAssetIds) {
    const size = [...kitAssets[id].size] as [number, number, number];
    const spec = { size, color: '#789abc' };
    const before = buildKitAsset(id, spec, false);
    const after = buildKitAsset(id, spec);
    expect(after.triangles).toBeLessThanOrEqual(before.triangles);
    expect(after.body.triangles).toBeGreaterThan(0);
    expect(Boolean(after.light.triangles)).toBe(Boolean(before.light.triangles));
    for (const part of ['body', 'light'] as const) {
      const a = before[part].geometry(), b = after[part].geometry();
      if (a && b) {
        for (const axis of ['x', 'y', 'z'] as const) {
          expect(b.boundingBox!.min[axis]).toBeCloseTo(a.boundingBox!.min[axis], 6);
          expect(b.boundingBox!.max[axis]).toBeCloseTo(a.boundingBox!.max[axis], 6);
        }
      }
      a?.dispose(); b?.dispose();
    }
  }
});
