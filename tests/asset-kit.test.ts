import { describe, expect, test } from 'vitest';
import { kitAssetFits, kitAssetFor, kitAssetIds, kitAssets } from '../src/content/asset-kit';
import { buildKitAsset, KIT_TRIANGLE_BUDGET } from '../src/rendering/kit/build';
import type { Mechanism } from '../src/content/room';
import { loadLabScenes } from './lab-scenes';
import { roomSchema } from '../src/content/room';

const labScenes = await loadLabScenes();

const sizes: [number, number, number][] = [[0.2, 0.15, 0.18], [1.4, 1, 0.15], [0.12, 2.4, 0.4], [0.65, 0.08, 0.1], [0.08, 0.3, 0.6]];

function sample(asset: (typeof kitAssetIds)[number]): Mechanism | undefined {
  const type = kitAssets[asset].mechanisms[0];
  if (type === 'crank') return { type, axis: 'z', stops: 4 };
  if (type === 'lever') return { type, axis: 'x', detents: [0, 1] };
  if (type === 'gear') return { type, axis: 'y', ratio: 2, offset: 0 };
  if (type === 'mirror') return { type, axis: 'y' };
  return undefined;
}

function bounds(positions: number[]) {
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < positions.length; i++) {
    min[i % 3] = Math.min(min[i % 3]!, positions[i]!);
    max[i % 3] = Math.max(max[i % 3]!, positions[i]!);
  }
  return { min, max };
}

describe('kit low poly', () => {
  for (const asset of kitAssetIds) {
    test(`${asset} reste dans la boîte de l’entité, sous budget et déterministe`, () => {
      for (const size of sizes) {
        const spec = { size, color: '#4aa3c7', mechanism: sample(asset) };
        const { body, light, triangles } = buildKitAsset(asset, spec);
        expect(body.triangles).toBeGreaterThan(0);
        expect(triangles).toBeLessThanOrEqual(KIT_TRIANGLE_BUDGET);
        const { min, max } = bounds([...body.positions, ...light.positions]);
        for (let axis = 0; axis < 3; axis++) {
          expect(min[axis]).toBeGreaterThanOrEqual(-size[axis]! / 2 - 1e-6);
          expect(max[axis]).toBeLessThanOrEqual(size[axis]! / 2 + 1e-6);
        }
        expect(body.positions.every(Number.isFinite)).toBe(true);
        expect(buildKitAsset(asset, spec).body.positions).toEqual(body.positions);
      }
    });
  }

  test('les normales plates pointent hors du volume pour une boîte', () => {
    const { body } = buildKitAsset('block', { size: [1, 2, 3], color: '#ffffff' });
    for (let i = 0; i < body.positions.length; i += 3) {
      const position = body.positions.slice(i, i + 3);
      const normal = body.normals.slice(i, i + 3);
      expect(position[0]! * normal[0]! + position[1]! * normal[1]! + position[2]! * normal[2]!).toBeGreaterThan(0);
    }
  });

  test('chaque mécanisme affichable a un visuel compatible et les indicateurs existent', () => {
    for (const { room } of labScenes) {
      for (const entity of roomSchema.parse(room).entities) {
        const asset = kitAssetFor(entity);
        if (entity.mechanism && asset !== 'block') expect(kitAssetFits(asset, entity.mechanism.type)).toBe(true);
      }
    }
    for (const asset of ['signal-lamp', 'switch-panel', 'push-button', 'logic-unit', 'receiver', 'socket', 'floor-plate', 'terminal', 'beacon'] as const) {
      expect(buildKitAsset(asset, { size: [0.2, 0.2, 0.2], color: '#ff8800' }).light.triangles).toBeGreaterThan(0);
    }
  });
});

test('un indice garde son voyant même si une entité non indicatrice identique est créée avant', async () => {
  const { KitLibrary } = await import('../src/rendering/kit/scene');
  const kit = new KitLibrary();
  const base = { label: 'Module', position: [0, 0.06, 0], size: [0.15, 0.125, 0.15], color: '#75a6bb', solid: false } as const;
  const gate = kit.instantiate({ ...base, id: 'gate', mechanism: { type: 'and' } } as never);
  const memory = kit.instantiate({ ...base, id: 'memory', mechanism: { type: 'tick-delay', initial: false } } as never);
  expect(gate.indicator).toBeUndefined();
  expect(memory.indicator).toBeDefined();
  kit.dispose();
});
