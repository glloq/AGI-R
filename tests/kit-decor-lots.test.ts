// Lots de décor à la demande (lot P2, ADR 0106) : l'index dit juste, un objet non chargé reste une
// boîte à sa taille, le chargement remplace la boîte, et une salle vide n'en télécharge aucun.
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { kitAssetFor, kitAssetIds } from '../src/content/asset-kit';
import { kitAssets } from '../src/content/kit-catalog';
import { kitBuilders } from '../src/rendering/kit/assets';
import { buildKitAsset } from '../src/rendering/kit/build';
import { DECOR_LOTS } from '../src/rendering/kit/decor-index';
import { decorLotOf, loadAllKitAssets, loadKitAssets } from '../src/rendering/kit/decor-lots';

const decorIds = Object.values(DECOR_LOTS).flat();

it('l’index nomme exactement les objets de chaque lot, chacun une seule fois', async () => {
  expect(new Set(decorIds).size).toBe(decorIds.length);
  for (const [lot, ids] of Object.entries(DECOR_LOTS)) {
    const module = await import(`../src/rendering/kit/assets-decor-${lot}.ts`) as Record<string, Record<string, unknown>>;
    expect(Object.keys(module[`decorLot${lot}Builders`]!).sort(), `lot ${lot}`).toEqual([...ids].sort());
  }
  // Every kit object is either always in the kit or in a decor lot.
  expect(kitAssetIds.filter(id => !(id in kitBuilders))).toEqual([]);
  for (const id of decorIds) expect(kitAssetIds as readonly string[]).toContain(id);
});

it('un objet de décor non chargé est une boîte à sa taille, puis son modèle une fois son lot chargé', async () => {
  const spec = { size: [0.4, 0.8, 0.3] as [number, number, number], color: '#808080' };
  // The test above imported the lots but did not register them: still the box.
  expect(kitBuilders['fire-extinguisher' as keyof typeof kitBuilders]).toBe(kitBuilders.block);
  const box = buildKitAsset('fire-extinguisher' as never, spec);
  expect(box.body.triangles).toBe(12);
  await loadKitAssets(['fire-extinguisher', 'block']);
  expect(kitBuilders['fire-extinguisher' as keyof typeof kitBuilders]).not.toBe(kitBuilders.block);
  expect(buildKitAsset('fire-extinguisher' as never, spec).body.triangles).toBeGreaterThan(12);
  await loadAllKitAssets();
  for (const id of decorIds) expect(kitBuilders[id as keyof typeof kitBuilders], id).not.toBe(kitBuilders.block);
});

// The contact shadows of a level build a model with its hidden faces: over the budget there, the level stops.
it('chaque objet tient dans son budget de triangles, même avec ses faces cachées (USINE-3)', async () => {
  await loadAllKitAssets();
  for (const id of kitAssetIds) expect(() => buildKitAsset(id, { size: [...kitAssets[id].size], color: '#808080' }, true), id).not.toThrow();
  // The post has its isolator besides, once it can be switched off.
  expect(() => buildKitAsset('utility-post', { size: [...kitAssets['utility-post'].size], color: '#808080', mechanism: { type: 'switch', initial: true } }, true)).not.toThrow();
});

it('une salle vide ne demande aucun lot de décor', () => {
  const manifest = JSON.parse(readFileSync('tests/fixtures/jeu-n1/campaign.json', 'utf8')) as { levels: { file: string }[] };
  for (const { file } of manifest.levels) {
    const room = JSON.parse(readFileSync(`tests/fixtures/jeu-n1/${file}`, 'utf8')) as { entities: Parameters<typeof kitAssetFor>[0][] };
    expect(room.entities.map(kitAssetFor).filter(asset => decorLotOf(asset) !== undefined), file).toEqual([]);
  }
});
