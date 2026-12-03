import { describe, expect, it } from 'vitest';
import { kitAssetIds, kitAssets, kitColors, type KitAssetId } from '../src/content/asset-kit';
import { buildKitAsset, kitSoups } from '../src/rendering/kit/build';
import { Mesher } from '../src/rendering/kit/mesher';
import { hiddenTriangles } from '../src/rendering/kit/solids';
import { sampleMechanism } from '../tools/model-audit/collect';
import { audit } from '../tools/model-audit/geometry';

type Vec3 = [number, number, number];

/**
 * Models still showing two faces on one plane. All of them are on the rework list of the model
 * review (docs/STATUS.md): the entry goes away with the new version of the model.
 */
const pendingRework: readonly KitAssetId[] = [
  'blast-door', 'gear', 'workbench', 'server-rack', 'chair', 'sign', 'whiteboard', 'filing-cabinet', 'sofa', 'optical-table',
  'printer', 'water-cooler', 'cardboard-box', 'fridge', 'microwave', 'vending-machine', 'rug',
];

/** The catalogue size, and a stretched one: proportions must not bring faces back onto one plane. */
const variants = (asset: KitAssetId): Vec3[] => {
  const [w, h, d] = kitAssets[asset].size;
  return [[w, h, d], [w * 1.3, h * 0.8, d * 1.2]];
};

const spec = (asset: KitAssetId, size: Vec3) => ({ size, color: kitColors[asset] ?? '#6c7a83', mechanism: sampleMechanism(asset) });

function bounds(...meshers: Mesher[]) {
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (const mesher of meshers) mesher.positions.forEach((value, i) => {
    min[i % 3] = Math.min(min[i % 3]!, value);
    max[i % 3] = Math.max(max[i % 3]!, value);
  });
  return [...min, ...max];
}

describe('géométrie du kit : faces cachées et faces superposées', () => {
  it('Mesher.face trace la seule face demandée d’une boîte', () => {
    const mesher = new Mesher();
    mesher.face([1, 2, 3], [0.4, 0.2, 0.1], 2, 1, [1, 0, 0]);
    expect(mesher.triangles).toBe(2);
    expect(mesher.prims).toEqual([{ start: 0, end: 2, solid: false }]);
    expect(bounds(mesher)).toEqual([0.8, 1.9, 3.05, 1.2, 2.1, 3.05].map(value => expect.closeTo(value, 9)));
    expect(mesher.normals.slice(0, 3)).toEqual([0, 0, 1]);
  });

  it('Mesher.remove retire des triangles et recale les primitives', () => {
    const mesher = new Mesher();
    mesher.box([0, 0, 0], [1, 1, 1], [1, 0, 0]);
    mesher.box([2, 0, 0], [1, 1, 1], [0, 1, 0]);
    const flags = new Uint8Array(24);
    flags[2] = flags[3] = flags[23] = 1;
    expect(mesher.remove(flags)).toBe(3);
    expect(mesher.triangles).toBe(21);
    expect(mesher.prims).toEqual([{ start: 0, end: 10, solid: true }, { start: 10, end: 21, solid: true }]);
    expect(mesher.colors.slice(10 * 9, 10 * 9 + 3)).toEqual([0, 1, 0]);
    expect(mesher.normals).toHaveLength(21 * 9);
  });

  it('un voyant ne cache jamais une face du corps, qui reste fermé pour les ombres', () => {
    const body = new Mesher();
    const light = new Mesher();
    body.box([0, 0, 0], [1, 1, 1], [0.5, 0.5, 0.5]);
    // The lamp covers the whole top of the body and overlaps it.
    light.box([0, 0.5, 0], [1, 0.2, 1], [1, 1, 0]);
    const hidden = hiddenTriangles(kitSoups(body, light));
    expect([...hidden.slice(0, 12)]).toEqual(new Array(12).fill(0));
    // The underside of the lamp is inside the body: that one goes.
    expect(hidden.slice(12).reduce((sum, flag) => sum + flag, 0)).toBe(2);
  });

  for (const asset of kitAssetIds) {
    it(`${asset} : faces cachées retirées, aucune face superposée visible`, () => {
      for (const size of variants(asset)) {
        const raw = buildKitAsset(asset, spec(asset, size), true);
        const report = audit(kitSoups(raw.body, raw.light));
        const shipped = buildKitAsset(asset, spec(asset, size));
        // The game ships exactly what the audit keeps, inside the same box.
        expect(shipped.triangles).toBe(report.kept);
        expect(bounds(shipped.body, shipped.light)).toEqual(bounds(raw.body, raw.light));
        const fighting = report.conflicts.filter(conflict => conflict.visible && !conflict.solved);
        if (pendingRework.includes(asset)) {
          if (size === variants(asset)[0]) expect(fighting.length, 'modèle corrigé : le retirer de pendingRework').toBeGreaterThan(0);
        } else {
          expect(fighting.map(conflict => ({ kind: conflict.kind, normal: conflict.normal, area: conflict.area, boxes: conflict.boxes }))).toEqual([]);
        }
      }
    });
  }
});
