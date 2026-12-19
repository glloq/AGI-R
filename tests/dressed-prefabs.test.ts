import { describe, expect, test } from 'vitest';
import { dressedEntities, dressedPrefabs, dressings } from '../src/content/dressed-prefabs';
import { prefabEntities } from '../src/content/assembly-motion';
import { insertPrefab } from '../src/content/prefabs';
import { createClosedRoom } from '../src/content/room-builder';
import { currentRoomSchema } from '../src/content/room';
import { loadKitAssets } from '../src/rendering/kit/decor-lots';
import { assemblyKitAssets, assetFromAssembly } from '../src/rendering/mesh-asset/assembly-source';
import { assetKind } from '../src/apps/mesh-editor/kind';
import { overlapping } from '../src/runtime/placement';

/** Mobilier garni (lot HABILLAGE-1): bare kit furniture, dressed by an assembly of other kit objects. */
const inside = (inner: { position: number[]; size: number[] }, outer: { position: number[]; size: number[] }, axis: number) =>
  inner.position[axis]! - inner.size[axis]! / 2 >= outer.position[axis]! - outer.size[axis]! / 2 - 0.02 &&
  inner.position[axis]! + inner.size[axis]! / 2 <= outer.position[axis]! + outer.size[axis]! / 2 + 0.02;

describe('mobilier garni', () => {
  test('chaque assemblage : un meuble nu solide, des objets du kit posés dessus (au-dessus ou dans sa boîte), valides', () => {
    for (const key of Object.keys(dressings)) {
      const room = insertPrefab(createClosedRoom('r', 'Salle', { width: 6, depth: 6, height: 3 }), key, [0, 0, 0]);
      const members = room.entities.filter(entity => entity.assembly === `${key}-1`);
      const [base, ...items] = members;
      expect(base!.model, key).toBe(dressings[key]!.base);
      expect(base!.solid).toBe(true);
      expect(items.length, key).toBeGreaterThan(1);
      for (const item of items) {
        expect(item.solid).toBe(false);
        expect(item.parent).toBe(base!.id);
        expect(item.model).not.toBe(base!.model);
        // Within the furniture's footprint, standing no lower than its feet.
        expect(inside(item, base!, 0) && inside(item, base!, 2), `${key} ${item.label}`).toBe(true);
        expect(item.position[1] - item.size[1] / 2).toBeGreaterThanOrEqual(-1e-6);
        expect(overlapping(room, item), `${key} ${item.label}`).toBeUndefined();
      }
      expect(currentRoomSchema.safeParse(room).success).toBe(true);
    }
  });

  test('tourné d’un quart de tour, l’assemblage suit le meuble (objets dans sa boîte)', () => {
    const [base, ...items] = dressedEntities('dressed-storage-rack', { prefix: 'r', position: [0, 1, 0], size: [0.6, 2, 1.8], yaw: 1 });
    expect(base!.yaw).toBe(1);
    for (const item of items) {
      expect(inside(item, base!, 0) && inside(item, base!, 2)).toBe(true);
      expect(item.yaw).toBe(1);
    }
  });

  test('ouvert dans Meshs, un mobilier garni devient un assemblage d’objets fixes', async () => {
    for (const key of Object.keys(dressedPrefabs)) {
      const entities = prefabEntities(key);
      await loadKitAssets(assemblyKitAssets(entities));
      const { asset, notes } = assetFromAssembly(entities, key, 'ast-0123456789abcdef', '2026-12-18T00:00:00.000Z', `prefab:${key}`);
      expect(assetKind(asset), key).toBe('assembly');
      expect(asset.config.parts).toHaveLength(0);
      expect(notes, key).toEqual([]);
    }
  });
});
