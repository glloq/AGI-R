import { describe, expect, it } from 'vitest';
import { kitAssetIds, kitColors, type KitAssetId } from '../src/content/asset-kit';
import { kitAssets } from '../src/content/kit-catalog';
import { buildKitAsset, kitSoups } from '../src/rendering/kit/build';
import { Mesher } from '../src/rendering/kit/mesher';
import { hiddenTriangles } from '../src/rendering/kit/solids';
import { sampleMechanism } from '../tools/model-audit/collect';
import { audit } from '../tools/model-audit/geometry';

type Vec3 = [number, number, number];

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

  it('Mesher.tube : prisme fermé entre deux points quelconques', () => {
    const mesher = new Mesher();
    const from: Vec3 = [0.1, 0.2, 0.3];
    const to: Vec3 = [0.7, 1.1, -0.2];
    mesher.tube(from, to, 0.2, 8, [1, 0, 0], 0.1);
    expect(mesher.triangles).toBe(2 * 8 + 2 * 6);
    expect(mesher.prims).toEqual([{ start: 0, end: 28, solid: true }]);
    const axis = [to[0] - from[0], to[1] - from[1], to[2] - from[2]];
    const length = Math.hypot(...axis);
    for (let i = 0; i < mesher.positions.length; i += 3) {
      const p = [mesher.positions[i]! - from[0], mesher.positions[i + 1]! - from[1], mesher.positions[i + 2]! - from[2]];
      const along = (p[0]! * axis[0]! + p[1]! * axis[1]! + p[2]! * axis[2]!) / length;
      const off = Math.sqrt(Math.max(0, p[0]! ** 2 + p[1]! ** 2 + p[2]! ** 2 - along ** 2));
      // Every vertex is on one of the two end rings.
      expect(Math.abs(along) < 1e-9 ? off : along).toBeCloseTo(Math.abs(along) < 1e-9 ? 0.2 : length, 9);
      if (Math.abs(along) >= 1e-9) expect(off).toBeCloseTo(0.1, 9);
    }
  });

  it('Mesher.sphere : sphère fermée à facettes peintes, axe incliné', () => {
    const mesher = new Mesher();
    const tilt = 0.4;
    mesher.sphere([1, 2, 3], 0.5, 10, 6, (i, j) => [i / 10, j / 6, 0], tilt);
    expect(mesher.triangles).toBe(2 * 10 * 5);
    expect(mesher.prims).toEqual([{ start: 0, end: 100, solid: true }]);
    for (let t = 0; t < mesher.triangles; t++) {
      const p = mesher.positions.slice(9 * t, 9 * t + 9);
      const n = mesher.normals.slice(9 * t, 9 * t + 3);
      for (let k = 0; k < 9; k += 3) expect(Math.hypot(p[k]! - 1, p[k + 1]! - 2, p[k + 2]! - 3)).toBeCloseTo(0.5, 9);
      // Outward: the normal points away from the centre.
      expect(n[0]! * (p[0]! - 1) + n[1]! * (p[1]! - 2) + n[2]! * (p[2]! - 3)).toBeGreaterThan(0);
    }
    // The poles lie on the tilted axis.
    const vertices = Array.from({ length: mesher.positions.length / 3 }, (_, i) => mesher.positions.slice(3 * i, 3 * i + 3));
    for (const sign of [1, -1]) {
      const pole = [1 + sign * 0.5 * Math.sin(tilt), 2 + sign * 0.5 * Math.cos(tilt), 3];
      expect(vertices.some(v => Math.hypot(v[0]! - pole[0]!, v[1]! - pole[1]!, v[2]! - pole[2]!) < 1e-9)).toBe(true);
    }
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

  /**
   * Faces are turned away from the centre of their primitive: that is only right if a solid one
   * is convex. A twisted hexahedron (a blade with a pitch varying along it) is not, and some of its
   * faces end up turned inside out, invisible from the front.
   */
  const concave = (mesher: Mesher) => mesher.prims.flatMap((prim, index) => {
    if (!prim.solid) return [];
    const p = mesher.positions;
    const vertices: number[][] = [];
    for (let i = prim.start * 9; i < prim.end * 9; i += 3) vertices.push([p[i]!, p[i + 1]!, p[i + 2]!]);
    let worst = 0;
    for (let t = prim.start; t < prim.end; t++) {
      const n = mesher.normals.slice(9 * t, 9 * t + 3);
      const a = p.slice(9 * t, 9 * t + 3);
      for (const v of vertices) worst = Math.max(worst, n[0]! * (v[0]! - a[0]!) + n[1]! * (v[1]! - a[1]!) + n[2]! * (v[2]! - a[2]!));
    }
    return worst > 1e-6 ? [{ primitive: index, beyond: Number(worst.toFixed(6)) }] : [];
  });

  it('un volume tordu est repéré comme non convexe', () => {
    const mesher = new Mesher();
    mesher.box([0, 0, 0], [1, 1, 1], [1, 0, 0]);
    // Front corners raised at one end, lowered at the other: a twisted slab.
    mesher.hexahedron(Array.from({ length: 8 }, (_, i): [number, number, number] =>
      [i & 1 ? 1 : 0, (i & 2 ? 0.05 : -0.05) + (i & 1 ? 0.5 : -0.5) * (i & 4 ? 1 : -1), i & 4 ? 1 : 0]), [0, 1, 0]);
    expect(concave(mesher).map(entry => entry.primitive)).toEqual([1]);
  });

  for (const asset of kitAssetIds) {
    it(`${asset} : volumes convexes, faces tournées vers l’extérieur`, () => {
      for (const size of variants(asset)) {
        const raw = buildKitAsset(asset, spec(asset, size), true);
        expect([...concave(raw.body), ...concave(raw.light)]).toEqual([]);
      }
    });
  }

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
        expect(fighting.map(conflict => ({ kind: conflict.kind, normal: conflict.normal, area: conflict.area, boxes: conflict.boxes }))).toEqual([]);
      }
    });
  }
});
