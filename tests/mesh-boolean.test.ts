import { describe, expect, test } from 'vitest';
import { BOOLEAN_FACE_LIMIT, booleanMeshes, type BooleanOperation } from '../src/geometry/boolean';
import { diagnose, signedVolume } from '../src/geometry/diagnostics';
import type { EditableMesh, Vec3 } from '../src/geometry/mesh';
import { joinMeshes, transformVertices } from '../src/geometry/operations';
import { buildPrimitive, icosphere, lathe } from '../src/geometry/primitives';

/** Booleans of the Meshs atelier (docs/53 § 7.3 septies): closed in, closed out, volumes exact. */
const box = (w = 1, h = 1, d = 1, color?: number) => {
  const mesh = buildPrimitive('box', { w, h, d });
  return color === undefined ? mesh : { ...mesh, faces: mesh.faces.map(face => ({ ...face, color })) };
};
const moved = (mesh: EditableMesh, by: Vec3) => transformVertices(mesh, mesh.faces.flatMap(face => face.verts), p => [p[0] + by[0], p[1] + by[1], p[2] + by[2]]);
const closed = (mesh: EditableMesh) => {
  const report = diagnose(mesh);
  return report.closed && report.nonManifoldEdges === 0;
};

describe('booléens', () => {
  test('deux cubes décalés de moitié : union 1,5 m³, différence 0,5, intersection 0,5 ; fermés', () => {
    const a = box();
    const b = moved(box(), [0.5, 0, 0]);
    const expected: Record<BooleanOperation, number> = { union: 1.5, difference: 0.5, intersection: 0.5 };
    for (const operation of ['union', 'difference', 'intersection'] as const) {
      const result = booleanMeshes(a, b, operation);
      expect(signedVolume(result.mesh), operation).toBeCloseTo(expected[operation], 9);
      expect(closed(result.mesh), operation).toBe(true);
    }
  });

  test('un trou traversant : la face d’un cube percée, les côtés gardent leurs couleurs, fermé', () => {
    const plate = box(1, 0.2, 1, 0x336699);
    const drill = box(0.3, 1, 0.3, 0xaa3300);
    const result = booleanMeshes(plate, drill, 'difference');
    expect(signedVolume(result.mesh)).toBeCloseTo(0.2 - 0.3 * 0.3 * 0.2, 9);
    expect(closed(result.mesh)).toBe(true);
    // The walls of the hole come from the drill: its colour, faces turned inwards.
    expect(result.fromB).toBe(4);
    expect(result.mesh.faces.filter(face => face.color === 0xaa3300)).toHaveLength(4);
    // The four sides of the plate are untouched: they keep their ids.
    const kept = plate.faces.filter(face => result.mesh.faces.some(out => out.id === face.id));
    expect(kept).toHaveLength(4);
    // Top and bottom cut around the hole; nothing else split (the far faces are not touched).
    expect(result.cut).toBeLessThanOrEqual(8);
    expect(new Set(result.mesh.faces.map(face => face.id)).size).toBe(result.mesh.faces.length);
    expect(result.mesh.nextFace).toBeGreaterThan(Math.max(...result.mesh.faces.map(face => face.id)));
  });

  test('faces au même plan (dessus affleurant) : union fermée sans face en double', () => {
    const a = box(1, 1, 1);
    const b = moved(box(1, 1, 1), [0.5, 0, 0.5]);
    const result = booleanMeshes(a, b, 'union');
    expect(signedVolume(result.mesh)).toBeCloseTo(1.75, 9);
    expect(closed(result.mesh)).toBe(true);
  });

  test('cylindre percé par un cube, sphère moins cylindre : fermés, volumes cohérents', () => {
    const cylinder = buildPrimitive('cylinder', { r: 0.5, h: 1, n: 16 });
    const cut = moved(box(0.4, 2, 0.4), [0.3, 0, 0]);
    const result = booleanMeshes(cylinder, cut, 'difference');
    expect(closed(result.mesh)).toBe(true);
    const inter = booleanMeshes(cylinder, cut, 'intersection');
    expect(closed(inter.mesh)).toBe(true);
    expect(signedVolume(result.mesh) + signedVolume(inter.mesh)).toBeCloseTo(signedVolume(cylinder), 9);
    const sphere = icosphere(0.5, 2);
    const hole = booleanMeshes(sphere, buildPrimitive('cylinder', { r: 0.15, h: 2, n: 12 }), 'difference');
    expect(closed(hole.mesh)).toBe(true);
    expect(signedVolume(hole.mesh)).toBeLessThan(signedVolume(sphere));
  });

  test('refus expliqués : rien en commun, rien de reste, trop de faces, mesh vide', () => {
    expect(() => booleanMeshes(box(), moved(box(), [3, 0, 0]), 'intersection')).toThrow('ne se touchent pas');
    expect(() => booleanMeshes(box(0.5, 0.5, 0.5), box(2, 2, 2), 'difference')).toThrow('Il ne reste rien');
    const big = joinMeshes(Array.from({ length: 700 }, (_, k) => moved(box(0.1, 0.1, 0.1), [k * 0.2, 0, 0])));
    expect(big.faces.length).toBeGreaterThan(BOOLEAN_FACE_LIMIT);
    expect(() => booleanMeshes(big, box(), 'union')).toThrow('Trop de faces');
    expect(() => booleanMeshes({ positions: [], faces: [], nextFace: 0 }, box(), 'union')).toThrow('deux meshes');
    // Disjoint: union keeps both, difference keeps a whole (same ids).
    const apart = booleanMeshes(box(), moved(box(), [3, 0, 0]), 'union');
    expect(signedVolume(apart.mesh)).toBeCloseTo(2, 9);
    const same = booleanMeshes(box(), moved(box(), [3, 0, 0]), 'difference');
    expect(same.mesh.faces.map(face => face.id).sort()).toEqual(box().faces.map(face => face.id).sort());
  });

  test('couleurs de coin et UV suivent la coupe : coins pris au bout le plus proche, UV interpolées', () => {
    const a = box();
    const painted = { ...a, faces: a.faces.map(face => ({ ...face, corners: face.verts.map((_, k) => (k % 2 ? 0x111111 : 0x222222)), uvs: face.verts.flatMap((_, k) => [k % 2, k > 1 ? 1 : 0]) })) };
    const result = booleanMeshes(painted, moved(box(), [0.5, 0.5, 0]), 'difference');
    expect(closed(result.mesh)).toBe(true);
    for (const face of result.mesh.faces.filter(item => item.corners)) {
      expect(face.corners).toHaveLength(face.verts.length);
      for (const color of face.corners!) expect([0x111111, 0x222222, ...(face.color === undefined ? [] : [face.color])]).toContain(color);
    }
    for (const face of result.mesh.faces.filter(item => item.uvs)) {
      expect(face.uvs).toHaveLength(face.verts.length * 2);
      for (const value of face.uvs!) expect(value >= -1e-9 && value <= 1 + 1e-9).toBe(true);
    }
  });

  test('au hasard (graine fixe) : A∪B + A∩B = A + B, A−B + A∩B = A, résultats fermés', () => {
    let seed = 12345;
    const next = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
    const shapes = () => {
      const kind = Math.floor(next() * 3);
      const mesh = kind === 0 ? box(0.3 + next(), 0.3 + next(), 0.3 + next()) : kind === 1 ? buildPrimitive('cylinder', { r: 0.2 + next() * 0.4, h: 0.3 + next(), n: 5 + Math.floor(next() * 10) }) : icosphere(0.3 + next() * 0.4, 1);
      return moved(mesh, [next() - 0.5, next() - 0.5, next() - 0.5]);
    };
    let checked = 0;
    for (let round = 0; round < 40; round++) {
      const a = shapes();
      const b = shapes();
      let union: EditableMesh;
      let inter: EditableMesh;
      let diff: EditableMesh;
      try {
        union = booleanMeshes(a, b, 'union').mesh;
        inter = booleanMeshes(a, b, 'intersection').mesh;
        diff = booleanMeshes(a, b, 'difference').mesh;
      } catch {
        continue; // disjoint or contained: refused with a message, tested above
      }
      const [va, vb, vu, vi, vd] = [a, b, union, inter, diff].map(signedVolume) as [number, number, number, number, number];
      expect(vu + vi, `tour ${round}`).toBeCloseTo(va + vb, 6);
      expect(vd + vi, `tour ${round}`).toBeCloseTo(va, 6);
      for (const [name, mesh] of [['union', union], ['intersection', inter], ['différence', diff]] as const) {
        expect(closed(mesh), `tour ${round} ${name}`).toBe(true);
        expect(mesh.positions.every(Number.isFinite)).toBe(true);
      }
      checked++;
    }
    expect(checked).toBeGreaterThan(20);
  });

  test('un solide convexe de 1 920 faces (arbre en chaîne) passe ; les faces coupées pour rien sont recollées', () => {
    // A convex solid's BSP is a chain as long as its faces: the walk is a loop, not a recursion.
    const rings = 40;
    const profile = Array.from({ length: rings + 1 }, (_, i) => {
      const angle = -Math.PI / 2 + (Math.PI * i) / rings;
      return [Math.cos(angle) * 0.5, Math.sin(angle) * 0.5] as [number, number];
    });
    const ball = lathe(profile, 48);
    expect(ball.faces.length).toBe(1920);
    const drill = moved(buildPrimitive('cylinder', { r: 0.2, h: 2, n: 24 }), [0, -1, 0]);
    const hole = booleanMeshes(ball, drill, 'difference');
    expect(closed(hole.mesh)).toBe(true);
    // Faces of the ball far from the drill keep their id: a face is cut only where the drill passes.
    const kept = hole.mesh.faces.filter(face => face.id < ball.nextFace).length;
    expect(kept).toBeGreaterThan(1920 - 48 * 12);
    // Two overlapping balls: the faces of one outside the other come out whole (not in slivers).
    const small = lathe(profile.filter((_, i) => i % 2 === 0), 24);
    const union = booleanMeshes(small, moved(small, [0.3, 0, 0]), 'union');
    expect(closed(union.mesh)).toBe(true);
    expect(union.faces).toBeLessThan(small.faces.length * 2 * 1.6);
  });
});

