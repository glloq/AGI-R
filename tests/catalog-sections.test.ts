import { describe, expect, test } from 'vitest';
import { appearanceChoices, catalogFamilies, decorFunction, functionalDefault, functionalKit, hiddenEntries, itemValues } from '../src/content/catalog-sections';
import { kitAssetFits, type KitAssetId } from '../src/content/asset-kit';
import { kitAssets } from '../src/content/kit-catalog';
import { createPiece, pieceOptions, socketCompanion } from '../src/content/pieces';
import { buildTemplate } from '../src/content/room-templates';
import { prefabLibrary } from '../src/content/prefabs';
import { mechanismSchema } from '../src/content/room';
import { roomSchema } from '../src/content/room-migrations';

const listed = catalogFamilies.flatMap(family => family.sections.flatMap(section => section.items.flatMap(itemValues)));
const palette = [...pieceOptions().map(([value]) => value), ...Object.keys(prefabLibrary).map(key => `prefab:${key}`)];

describe('catalogue sections (docs/engine/31)', () => {
  test('every palette entry is listed exactly once, or hidden as a duplicate', () => {
    const counts = new Map<string, number>();
    for (const value of listed) counts.set(value, (counts.get(value) ?? 0) + 1);
    expect([...counts].filter(([, count]) => count > 1).map(([value]) => value)).toEqual([]);
    expect(palette.filter(value => !counts.has(value) && !hiddenEntries.includes(value))).toEqual([]);
    expect(listed.filter(value => !palette.includes(value))).toEqual([]);
    expect(hiddenEntries.filter(value => !palette.includes(value) || counts.has(value))).toEqual([]);
  });

  test('ids of families and sections are unique and no section is empty', () => {
    const ids = catalogFamilies.flatMap(family => [family.id, ...family.sections.map(section => `${family.id}/${section.id}`)]);
    expect(new Set(ids).size).toBe(ids.length);
    for (const family of catalogFamilies) for (const section of family.sections) expect(section.items.length, section.id).toBeGreaterThan(0);
  });

  test('functional kit models get a valid mechanism their model fits', () => {
    for (const asset of Object.keys(functionalKit) as KitAssetId[]) {
      const mechanism = functionalDefault(asset)!;
      expect(mechanismSchema.safeParse(mechanism).success, asset).toBe(true);
      expect(kitAssetFits(asset, mechanism.type), asset).toBe(true);
    }
  });

  test('decor functions are known kit assets', () => {
    expect(decorFunction('table')).toBe('meuble');
    expect(decorFunction('generator')).toBe('appareil');
    expect(Object.keys(kitAssets).length).toBeGreaterThan(400);
  });

  test('a functional kit model added from the catalogue works in a valid room', () => {
    const empty = buildTemplate('empty', { width: 5, depth: 5, height: 2.5 });
    for (const asset of Object.keys(functionalKit) as KitAssetId[]) {
      const piece = createPiece(empty, `kit:${asset}`);
      expect(piece.mechanism?.type, asset).toBe(functionalDefault(asset)!.type);
      // A machine of a production line (docs/161) stands on the ground like decor; the arrival hangs.
      const machine = piece.mechanism?.type.startsWith('part-') === true;
      expect(piece.solid, asset).toBe(machine ? asset !== 'part-chute' : piece.mechanism?.type === 'door');
      // A socket comes with its object (lot ACT-1): alone, it would wait for nothing.
      const companion = socketCompanion(empty, piece, 0, 0);
      expect(companion === undefined, asset).toBe(piece.mechanism?.type !== 'socket');
      const parsed = roomSchema.safeParse({ ...empty, entities: [...empty.entities, piece, ...companion ? [companion] : []] });
      expect(parsed.success, `${asset} ${parsed.error?.issues[0]?.message}`).toBe(true);
    }
    // Decor stays decor.
    expect(createPiece(empty, 'kit:table').mechanism).toBeUndefined();
  });

  test('the model choice offers the variants, then other models that fit the mechanism', () => {
    const door = appearanceChoices('swing-door', 'door');
    expect(door.family.slice(0, 4)).toEqual(['swing-door', 'porthole-door', 'wooden-door', 'low-gate']);
    expect(door.others).toContain('glass-door');
    expect(door.others).not.toContain('swing-door');
    for (const asset of [...door.family, ...door.others]) expect(kitAssetFits(asset, 'door'), asset).toBe(true);
    // Decor swaps within its variants only.
    expect(appearanceChoices('plant')).toEqual({ family: ['plant', 'plant-snake', 'plant-cactus'], others: [] });
    expect(appearanceChoices('generator')).toEqual({ family: ['generator'], others: [] });
  });
});
