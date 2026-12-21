import { describe, expect, test } from 'vitest';
import { DRESSING_ROOMS, dressedEntities, dressedPrefabs, dressings, garnishBase, garnishOf, regarnish } from '../src/content/dressed-prefabs';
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

/** Outil Déco › Garniture (greg 2026-12-21): one piece of furniture, several garnishes chosen in the inspector. */
describe('garnitures du mobilier (outil Déco › Garniture)', () => {
  const room = () => insertPrefab(createClosedRoom('r', 'Salle', { width: 8, depth: 8, height: 3 }), 'dressed-storage-rack', [0, 0, 0]);
  const baseOf = (level: ReturnType<typeof room>) => level.entities.find(entity => entity.model === 'storage-rack')!;

  test('posé depuis l’outil, le meuble est « Rangée » ; chaque garniture se reconnaît après coup', () => {
    let level = room();
    const base = baseOf(level);
    expect(garnishOf(level, base)).toBe('tidy');
    for (const garnish of ['sparse', 'messy', 'none', 'tidy'] as const) {
      level = currentRoomSchema.parse(regarnish(level, base.id, garnish));
      expect(garnishOf(level, baseOf(level)), garnish).toBe(garnish);
    }
  });

  test('changer de garniture garde le meuble (id, place, taille, couleur, liens) et ne touche pas à ce qui est posé à la main dessus', () => {
    const level = room();
    const base = baseOf(level);
    const paper = { id: 'papier', label: 'Papier', position: [0, 2.05, 0], size: [0.2, 0.01, 0.3], color: '#ffffff', solid: false, parent: base.id } as typeof base;
    const before = { ...level, entities: [...level.entities, paper] };
    const sparse = regarnish(before, base.id, 'sparse');
    expect(baseOf(sparse)).toEqual(base);
    expect(sparse.entities.some(entity => entity.id === 'papier')).toBe(true);
    const items = sparse.entities.filter(entity => entity.parent === base.id && entity.assembly === base.assembly);
    expect(items).toHaveLength(5);
    const bare = regarnish(sparse, base.id, 'none');
    expect(bare.entities.filter(entity => entity.parent === base.id).map(entity => entity.id)).toEqual(['papier']);
    expect(garnishOf(bare, baseOf(bare))).toBe('none');
  });

  test('un meuble nu du Catalogue se garnit : il prend un assemblage à lui, un clic choisit le tout', () => {
    const level = createClosedRoom('r', 'Salle', { width: 8, depth: 8, height: 3 });
    const desk = { id: 'bureau', label: 'Bureau', position: [1, 0.375, 1], size: [1.4, 0.75, 0.7], color: '#8a6a4a', solid: true, model: 'desk', yaw: 1 } as (typeof level.entities)[number];
    const dressed = currentRoomSchema.parse(regarnish({ ...level, entities: [...level.entities, desk] }, 'bureau', 'tidy'));
    const base = dressed.entities.find(entity => entity.id === 'bureau')!;
    expect(base.assembly).toBe('dressed-desk-1');
    expect(garnishBase(dressed, dressed.entities.find(entity => entity.parent === 'bureau'))?.id).toBe('bureau');
    expect(garnishOf(dressed, base)).toBe('tidy');
  });

  test('chaque meuble : clairsemée a moins d’objets, en désordre autant, jamais plus de 11 objets', () => {
    for (const [key, dressing] of Object.entries(dressings)) {
      const count = (garnish: 'tidy' | 'sparse' | 'messy') => dressedEntities(key, { prefix: 'x', position: [0, dressing.size[1] / 2, 0], garnish }).length - 1;
      expect(count('sparse'), key).toBeLessThan(count('tidy'));
      expect(count('messy'), key).toBe(count('tidy'));
      expect(count('tidy'), key).toBeLessThanOrEqual(11);
    }
  });

  test('l’outil Garniture range tous les meubles garnis, une fois chacun', () => {
    const listed = DRESSING_ROOMS.flatMap(([, keys]) => keys);
    expect([...listed].sort()).toEqual(Object.keys(dressings).sort());
  });
});
