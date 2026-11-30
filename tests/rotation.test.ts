import { expect, test } from 'vitest';
import { Box3, Vector3 } from 'three';
import { kitAssetIds, kitAssets } from '../src/content/asset-kit';
import { createClosedRoom } from '../src/content/room-builder';
import { localSize, rotateEntity } from '../src/content/room-edit';
import type { Entity } from '../src/content/room';
import { KitLibrary } from '../src/rendering/kit/scene';
import { World } from '../src/runtime/world';

const wall: Entity = { id: 'bench', label: 'Établi', position: [1, 0.45, 0], size: [1.2, 0.9, 0.4], color: '#8a6440', solid: true, model: 'workbench' };

test('quatre quarts de tour rendent l’entité d’origine', () => {
  let entity = wall;
  for (let i = 0; i < 4; i++) entity = rotateEntity(entity, 1);
  expect(entity).toEqual(wall);
  expect(rotateEntity(wall, -1)).toEqual(rotateEntity(wall, 3));
  const turned = rotateEntity(wall, 1);
  expect(turned.size).toEqual([0.4, 0.9, 1.2]);
  expect(turned.yaw).toBe(1);
  expect(localSize(turned)).toEqual(wall.size);
});

test('les directions stockées en espace monde tournent avec l’entité', () => {
  const door = rotateEntity({ ...wall, mechanism: { type: 'door', travel: [0.5, 1, 0] } }, 1);
  expect(door.mechanism).toEqual({ type: 'door', travel: [0, 1, -0.5] });
  const ramp = rotateEntity({ ...wall, solid: false, model: undefined, shape: 'ramp', slope: '+x' }, 1);
  expect(ramp.slope).toBe('-z');
  const mirror = rotateEntity({ ...wall, mechanism: { type: 'mirror', axis: 'x' } }, 1);
  expect(mirror.mechanism).toEqual({ type: 'mirror', axis: 'z' });
  const projector = rotateEntity({ ...wall, mechanism: { type: 'projector', radians: 0, range: 3, controlled: false } }, 1);
  expect(projector.mechanism?.type === 'projector' && projector.mechanism.radians).toBeCloseTo(-Math.PI / 2, 9);
  const painted = rotateEntity({ ...wall, surface: { material: 'concrete', faces: { east: { material: 'tiles' } } } }, 1);
  expect(painted.surface?.faces).toEqual({ north: { material: 'tiles' } });
});

test('la collision reste exacte après rotation', () => {
  const shell = createClosedRoom('turn', 'Rotation', { width: 4, depth: 4, height: 2.4 });
  const bar = { ...wall, position: [0, 0.45, 0] as [number, number, number], size: [2, 0.9, 0.2] as [number, number, number] };
  const before = new World({ ...shell, spawn: [0, 0, 1.5], entities: [...shell.entities, bar] });
  expect(before.canSpawn([0.8, 0, 0])).toBe(false);
  expect(before.canSpawn([0, 0, 0.4])).toBe(true);
  const after = new World({ ...shell, spawn: [0, 0, 1.5], entities: [...shell.entities, rotateEntity(bar, 1)] });
  expect(after.canSpawn([0.8, 0, 0])).toBe(true);
  expect(after.canSpawn([0, 0, 0.8])).toBe(false);
});

test('chaque visuel tourné reste dans sa boîte de collision', () => {
  const kit = new KitLibrary();
  for (const asset of kitAssetIds) {
    const info = kitAssets[asset];
    const base: Entity = { id: 'probe', label: 'Sonde', position: [0, 0, 0], size: [...info.size], color: '#7d8f99', solid: false, model: asset };
    for (const quarters of [1, 2, 3]) {
      const entity = rotateEntity(base, quarters);
      const { object } = kit.instantiate(entity);
      object.updateMatrixWorld(true);
      const size = new Box3().setFromObject(object).getSize(new Vector3());
      expect(size.x, `${asset} ${quarters}`).toBeLessThanOrEqual(entity.size[0] + 1e-6);
      expect(size.z, `${asset} ${quarters}`).toBeLessThanOrEqual(entity.size[2] + 1e-6);
    }
  }
  kit.dispose();
});
