import { expect, test } from 'vitest';
import { Box3, Vector3 } from 'three';
import { kitAssetIds } from '../src/content/asset-kit';
import { kitAssets } from '../src/content/kit-catalog';
import { createClosedRoom } from '../src/content/room-builder';
import { copyEntities, localSize, rotateEntity } from '../src/content/room-edit';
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

test('coller : nouveaux identifiants, décalage, liens internes suivis, socle et structure écartés', () => {
  const table = { id: 'table', label: 'Table', position: [1, 0.4, 1], size: [1, 0.8, 0.6], solid: true } as const;
  const paper = { id: 'paper', label: 'Papier', position: [1, 0.81, 1], size: [0.2, 0.01, 0.3], solid: false, parent: 'table' } as const;
  const lamp = { id: 'lamp', label: 'Lampe', position: [0, 1, 0], size: [0.1, 0.1, 0.1], solid: false, parent: 'gone' } as const;
  const wall = { id: 'north', label: 'Mur', position: [0, 1.2, -3], size: [6, 2.4, 0.1], solid: true, structure: { kind: 'wall' } } as never;
  const socket = { id: 'socket', label: 'Socle', position: [2, 0.2, 2], size: [0.3, 0.3, 0.3], solid: true, mechanism: { type: 'socket' } } as never;
  const { copies, ids } = copyEntities([table, paper, lamp, wall, socket] as never, new Set(['table', 'paper', 'lamp', 'north', 'socket', 'table-copy-1']), 0.25);
  expect(copies.map(copy => copy.id)).toEqual(['table-copy-2', 'paper-copy-1', 'lamp-copy-1', 'north-copy-1']);
  expect(ids.get('table')).toBe('table-copy-2');
  expect(copies[0]!.position).toEqual([1.25, 0.4, 1.25]);
  // The paper rides the copied table; a parent that no longer exists is dropped.
  expect(copies[1]!.parent).toBe('table-copy-2');
  expect(copies[2]!.parent).toBeUndefined();
  expect(copies[3]!.structure).toBeUndefined();
});
