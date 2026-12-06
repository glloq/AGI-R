import { describe, expect, it } from 'vitest';
import { BEVEL_SEGMENTS, bevelEdges, bevelVertices } from '../src/geometry/bevel';
import { diagnose, signedVolume } from '../src/geometry/diagnostics';
import { allEdges, splitEdges } from '../src/geometry/edges';
import { dot, edgeEnds, edgeKey, faceArea, faceCenter, faceNormal, makeMesh, sub, vertex, type EditableMesh, type Vec3 } from '../src/geometry/mesh';
import { GeometryError } from '../src/geometry/operations';
import { buildPrimitive, plane } from '../src/geometry/primitives';

const box = buildPrimitive('box', { w: 1, h: 1, d: 1 });
const area = (mesh: EditableMesh) => mesh.faces.reduce((sum, face) => sum + faceArea(mesh, face), 0);
/** An edge of the box whose two ends satisfy `test`. */
const edgeWhere = (mesh: EditableMesh, test: (a: Vec3, b: Vec3) => boolean) =>
  allEdges(mesh).find(key => { const [a, b] = edgeEnds(key); return test(vertex(mesh, a), vertex(mesh, b)); })!;

describe('biseau des arêtes (docs/49 § 7.3)', () => {
  it('chamfers one edge of a box: a strip, five-sided ends, still closed', () => {
    const top = edgeWhere(box, (a, b) => a[1] > 0 && b[1] > 0 && a[2] > 0 && b[2] > 0);
    const { mesh, faces } = bevelEdges(box, [top], 0.1);
    expect(faces).toHaveLength(1);
    expect(mesh.faces).toHaveLength(7);
    expect(diagnose(mesh).closed).toBe(true);
    expect(mesh.positions.length / 3).toBe(10);
    const sides = mesh.faces.map(face => face.verts.length).sort();
    expect(sides).toEqual([4, 4, 4, 4, 4, 5, 5]);
    // The strip is √2·0.1 wide and 1 long.
    const strip = mesh.faces.find(face => face.id === faces[0])!;
    expect(faceArea(mesh, strip)).toBeCloseTo(Math.SQRT2 * 0.1, 9);
    // Area: the box loses two corners of 0.1 on its two faces, gains the strip, the ends lose two triangles.
    expect(area(mesh)).toBeCloseTo(6 - 0.2 - 0.01 + Math.SQRT2 * 0.1, 9);
  });

  it('chamfers every edge of a box: a corner triangle at each of the eight corners', () => {
    const { mesh, faces } = bevelEdges(box, allEdges(box), 0.1);
    expect(faces).toHaveLength(12 + 8);
    expect(mesh.faces).toHaveLength(6 + 12 + 8);
    expect(diagnose(mesh).closed).toBe(true);
    const triangles = mesh.faces.filter(face => face.verts.length === 3);
    expect(triangles).toHaveLength(8);
    for (const face of triangles) expect(faceArea(mesh, face)).toBeCloseTo((Math.sqrt(3) / 4) * 2 * 0.01, 9);
    // Each corner triangle faces out of the box.
    for (const face of triangles) expect(dot(faceNormal(mesh, face), faceCenter(mesh, face))).toBeGreaterThan(0);
  });

  it('chamfers two edges meeting at a corner: the shared face corner moves in along both', () => {
    const top = edgeWhere(box, (a, b) => a[1] > 0 && b[1] > 0 && a[2] > 0 && b[2] > 0);
    const [a, b] = edgeEnds(top);
    const corner = vertex(box, a)[0] > vertex(box, b)[0] ? a : b;
    const down = edgeWhere(box, (p, q) => p[0] > 0 && q[0] > 0 && p[2] > 0 && q[2] > 0);
    expect(edgeEnds(down)).toContain(corner);
    const { mesh } = bevelEdges(box, [top, down], 0.1);
    expect(diagnose(mesh).closed).toBe(true);
    expect(mesh.faces.every(face => faceArea(mesh, face) > 1e-6)).toBe(true);
  });

  it('chamfers the rim of a cylinder all round', () => {
    const cylinder = buildPrimitive('cylinder', { r: 0.2, h: 0.4, n: 8 });
    const rim = allEdges(cylinder).filter(key => edgeEnds(key).every(v => vertex(cylinder, v)[1] > 0.1));
    expect(rim).toHaveLength(8);
    const { mesh, faces } = bevelEdges(cylinder, rim, 0.02);
    expect(faces).toHaveLength(8);
    expect(diagnose(mesh).closed).toBe(true);
    expect(mesh.faces.every(face => faceArea(mesh, face) > 1e-6)).toBe(true);
  });

  it('keeps ids, materials and interpolates corner colours', () => {
    const coloured: EditableMesh = { ...box, faces: box.faces.map(face => ({ ...face, material: 2, corners: face.verts.map((_, k) => (k % 2 ? 0xff0000 : 0x0000ff)) })) };
    const { mesh, faces } = bevelEdges(coloured, [allEdges(box)[0]!], 0.25);
    for (const face of box.faces) expect(mesh.faces.some(other => other.id === face.id)).toBe(true);
    for (const id of faces) {
      const face = mesh.faces.find(other => other.id === id)!;
      expect(face.material).toBe(2);
      expect(face.corners).toBeUndefined();
    }
    for (const face of mesh.faces) if (face.corners) expect(face.corners).toHaveLength(face.verts.length);
    expect(mesh.faces.flatMap(face => face.corners ?? []).some(color => color !== 0xff0000 && color !== 0x0000ff)).toBe(true);
  });

  it('rounds one edge in four segments: a quarter-round of arcs, ends flat and taking the arc, still closed', () => {
    const top = edgeWhere(box, (a, b) => a[1] > 0 && b[1] > 0 && a[2] > 0 && b[2] > 0);
    const { mesh, faces } = bevelEdges(box, [top], 0.1, 4);
    expect(faces).toHaveLength(4);
    const report = diagnose(mesh);
    expect(report.closed).toBe(true);
    expect(report.nonPlanar).toEqual([]);
    expect(report.degenerate).toEqual([]);
    // Two ends of five corners + three arc points: eight each.
    expect(mesh.faces.map(face => face.verts.length).sort((a, b) => a - b)).toEqual([4, 4, 4, 4, 4, 4, 4, 4, 8, 8]);
    // Every new point lies on the quadratic arc between (0.4, 0.5) and (0.5, 0.4) in Y–Z with control (0.5, 0.5):
    // inside the corner, never beyond the box.
    const arc = (t: number): [number, number] => [(1 - t) ** 2 * 0.4 + 2 * t * (1 - t) * 0.5 + t * t * 0.5, (1 - t) ** 2 * 0.5 + 2 * t * (1 - t) * 0.5 + t * t * 0.4];
    for (const id of faces) {
      for (const v of mesh.faces.find(face => face.id === id)!.verts) {
        const [, y, z] = vertex(mesh, v);
        expect(y).toBeLessThanOrEqual(0.5 + 1e-12);
        expect(z).toBeLessThanOrEqual(0.5 + 1e-12);
        expect([0, 0.25, 0.5, 0.75, 1].some(t => { const [ay, az] = arc(t); return Math.abs(ay - y) < 1e-9 && Math.abs(az - z) < 1e-9; }) || [0, 0.25, 0.5, 0.75, 1].some(t => { const [ay, az] = arc(t); return Math.abs(az - y) < 1e-9 && Math.abs(ay - z) < 1e-9; })).toBe(true);
      }
    }
    // Rounder than the chamfer: more area kept (the arc bulges out of the flat strip).
    expect(area(mesh)).toBeGreaterThan(area(bevelEdges(box, [top], 0.1).mesh));
    expect(area(mesh)).toBeLessThan(6);
  });

  it('rounds every edge of a box: corners filled by flat triangles round a centre, closed, facing out', () => {
    const { mesh } = bevelEdges(box, allEdges(box), 0.1, 3);
    const report = diagnose(mesh);
    expect(report.closed).toBe(true);
    expect(report.nonPlanar).toEqual([]);
    expect(report.degenerate).toEqual([]);
    expect(report.flippedEdges).toBe(0);
    expect(report.duplicateVertices).toBe(0);
    for (const face of mesh.faces) expect(dot(faceNormal(mesh, face), faceCenter(mesh, face))).toBeGreaterThan(0);
    // Nothing beyond the box; the corners rounded in (no point at a box corner).
    for (let v = 0; v < mesh.positions.length / 3; v++) {
      const p = vertex(mesh, v);
      expect(Math.max(...p.map(Math.abs))).toBeLessThanOrEqual(0.5 + 1e-12);
      expect(p.filter(c => Math.abs(Math.abs(c) - 0.5) < 1e-9)).not.toHaveLength(3);
    }
    // One segment is the flat bevel, unchanged; bounds of the count.
    expect(bevelEdges(box, allEdges(box), 0.1, 1)).toEqual(bevelEdges(box, allEdges(box), 0.1));
    expect(() => bevelEdges(box, [allEdges(box)[0]!], 0.1, 0)).toThrow(GeometryError);
    expect(() => bevelEdges(box, [allEdges(box)[0]!], 0.1, BEVEL_SEGMENTS + 1)).toThrow(GeometryError);
    expect(() => bevelEdges(box, [allEdges(box)[0]!], 0.1, 1.5)).toThrow(GeometryError);
  });

  it('rounds the rim of a cylinder and two edges meeting at a corner, colours interpolated along the arc', () => {
    const cylinder = buildPrimitive('cylinder', { r: 0.2, h: 0.4, n: 8 });
    const rim = allEdges(cylinder).filter(key => edgeEnds(key).every(v => vertex(cylinder, v)[1] > 0.1));
    const round = bevelEdges(cylinder, rim, 0.02, 4).mesh;
    expect(diagnose(round).closed).toBe(true);
    expect(diagnose(round).nonPlanar).toEqual([]);
    const top = edgeWhere(box, (a, b) => a[1] > 0 && b[1] > 0 && a[2] > 0 && b[2] > 0);
    const down = edgeWhere(box, (p, q) => p[0] > 0 && q[0] > 0 && p[2] > 0 && q[2] > 0);
    const two = bevelEdges(box, [top, down], 0.1, 3).mesh;
    expect(diagnose(two).closed).toBe(true);
    expect(diagnose(two).nonPlanar).toEqual([]);
    expect(two.faces.every(face => faceArea(two, face) > 1e-6)).toBe(true);
    const coloured: EditableMesh = { ...box, faces: box.faces.map(face => ({ ...face, corners: face.verts.map((_, k) => (k % 2 ? 0xff0000 : 0x0000ff)), uvs: face.verts.flatMap((_, k) => [k, 0]) })) };
    const painted = bevelEdges(coloured, [top], 0.1, 3).mesh;
    for (const face of painted.faces) {
      if (face.corners) expect(face.corners).toHaveLength(face.verts.length);
      if (face.uvs) expect(face.uvs).toHaveLength(face.verts.length * 2);
    }
  });

  it('refuses borders, a missing width and a width larger than the edges', () => {
    const flat = plane(1, 1);
    expect(() => bevelEdges(flat, [allEdges(flat)[0]!], 0.1)).toThrow(GeometryError);
    expect(() => bevelEdges(box, [], 0.1)).toThrow(GeometryError);
    expect(() => bevelEdges(box, [allEdges(box)[0]!], 0)).toThrow(GeometryError);
    expect(() => bevelEdges(box, allEdges(box), 0.5)).toThrow(/trop large/);
    expect(() => bevelEdges(box, [allEdges(box)[0]!], 0.99)).not.toThrow();
    expect(() => bevelEdges(box, [allEdges(box)[0]!], 1)).toThrow(/trop large/);
  });

  it('orients the corner faces by the faces round them, even at a strongly bent corner', () => {
    // Found by the randomized test (tests/mesh-editor-chaos.test.ts): a twisted prism whose top was bevelled.
    const positions = [0.2536, -0.2239, 0.2437, 0.3958, -0.262, 0.3709, 0.2577, -0.262, 0.5156, -0.3427, -0.3627, 0.2277, -0.1424, -0.3904, -0.0231, 0.202, -0.3496, -0.0506, 0.1228, 0.1619, 0.0213, 0.1708, 0.2, 0.2127, 0.0327, 0.2, 0.3574, -0.3936, 0.1889, -0.0818, -0.1933, 0.1612, -0.3326, -0.1575, 0.111, -0.1588, 0.5421, -0.3932, 0.0651, 0.2769, 0.3949, -0.04, 0.3249, 0.433, 0.1514, 0.61, -0.4313, 0.2857, -0.0337, -0.5464, 0.4291, -0.1337, -0.5464, 0.2559, -0.0337, -0.5464, 0.0826, 0.161, -0.5083, 0.0764, -0.0618, 0.4461, -0.0295, -0.0729, 0.4842, -0.1905, -0.1729, 0.4842, -0.0173, 0.0389, 0.4842, 0.3258];
    const mesh = makeMesh(positions, [[12, 13, 14, 15], [1, 7, 8, 2], [2, 8, 9, 3], [3, 9, 10, 4], [4, 10, 11, 5], [5, 11, 6, 0], [12, 15, 16, 17, 18, 19], [20, 21, 22, 23, 14, 13], [0, 6, 13, 12], [7, 1, 15, 14], [1, 2, 16, 15], [2, 3, 17, 16], [3, 4, 18, 17], [4, 5, 19, 18], [5, 0, 12, 19], [11, 10, 21, 20], [10, 9, 22, 21], [9, 8, 23, 22], [8, 7, 14, 23], [6, 11, 20, 13]]);
    expect(diagnose(mesh).closed).toBe(true);
    const result = bevelEdges(mesh, [[0, 5], [12, 15], [20, 21], [13, 20]].map(([a, b]) => edgeKey(a!, b!)), 0.005);
    expect(diagnose(result.mesh).closed).toBe(true);
  });

  it('refuses a plate without thickness: its two sides would cut the same points', () => {
    const positions = [0, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1];
    const plate = makeMesh(positions, [[0, 1, 2, 3], [3, 2, 1, 0]]);
    expect(diagnose(plate).closed).toBe(true);
    expect(() => bevelEdges(plate, [edgeKey(0, 1)], 0.1)).toThrow(/dos à dos/);
  });

  it('refuses a vertex joining two sheets (two tetrahedra sharing a point)', () => {
    const positions = [0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, -1, 0, 0, 0, -1, 0, 0, 0, -1];
    const tetra = (o: number, a: number, b: number, c: number) => [[o, b, a], [o, c, b], [o, a, c], [a, b, c]];
    const mesh = makeMesh(positions, [...tetra(0, 1, 2, 3), ...tetra(0, 4, 6, 5)]);
    expect(diagnose(mesh).closed).toBe(true);
    expect(() => bevelEdges(mesh, [edgeKey(0, 1)], 0.1)).toThrow(GeometryError);
  });
});

describe('biseau des points (docs/49 § 7.3 bis)', () => {
  const corner = (mesh: EditableMesh, test: (p: Vec3) => boolean) => Array.from({ length: mesh.positions.length / 3 }, (_, v) => v).filter(v => test(vertex(mesh, v)));

  it('cuts one corner of a box: a triangle facing out, three faces gain a corner, still closed, the volume of a tetrahedron less', () => {
    const [top] = corner(box, p => p[0] > 0 && p[1] > 0 && p[2] > 0);
    const { mesh, faces } = bevelVertices(box, [top!], 0.2);
    expect(faces).toHaveLength(1);
    expect(mesh.faces).toHaveLength(7);
    expect(diagnose(mesh).closed).toBe(true);
    expect(mesh.faces.map(face => face.verts.length).sort()).toEqual([3, 4, 4, 4, 5, 5, 5]);
    const cut = mesh.faces.find(face => face.id === faces[0])!;
    // The cut is an equilateral triangle of side 0.2·√2, facing (1, 1, 1).
    expect(faceArea(mesh, cut)).toBeCloseTo((Math.sqrt(3) / 4) * 2 * 0.04, 9);
    expect(dot(faceNormal(mesh, cut), [1 / Math.sqrt(3), 1 / Math.sqrt(3), 1 / Math.sqrt(3)])).toBeCloseTo(1, 9);
    expect(signedVolume(mesh)).toBeCloseTo(1 - 0.2 ** 3 / 6, 9);
  });

  it('cuts the eight corners: eight triangles, octagon-like faces, closed, outward', () => {
    const all = corner(box, () => true);
    const { mesh, faces } = bevelVertices(box, all, 0.25);
    expect(faces).toHaveLength(8);
    expect(diagnose(mesh).closed).toBe(true);
    expect(mesh.faces.filter(face => face.verts.length === 8)).toHaveLength(6);
    expect(signedVolume(mesh)).toBeCloseTo(1 - 8 * 0.25 ** 3 / 6, 9);
    for (const id of faces) {
      const face = mesh.faces.find(item => item.id === id)!;
      expect(dot(faceNormal(mesh, face), faceCenter(mesh, face))).toBeGreaterThan(0);
    }
    // Two cut ends share an edge: half of it at most.
    expect(() => bevelVertices(box, all, 0.5)).toThrow(/au plus 49\.9 cm/);
    expect(bevelVertices(box, all, 0.499).mesh.faces).toHaveLength(14);
  });

  it('the apex of a pyramid and the top of a cylinder: a polygon cut, colours of the corners slide', () => {
    const cone = buildPrimitive('cone', { r: 0.5, h: 1, n: 8 });
    const top = Math.max(...corner(cone, () => true).map(v => vertex(cone, v)[1]));
    const tip = corner(cone, p => p[1] === top);
    expect(tip).toHaveLength(1);
    const [apex] = tip;
    const painted = { ...cone, faces: cone.faces.map(face => ({ ...face, corners: face.verts.map(v => (v === apex ? 0xff0000 : 0x0000ff)) })) };
    const { mesh, faces } = bevelVertices(painted, [apex!], 0.3);
    const cut = mesh.faces.find(face => face.id === faces[0])!;
    expect(cut.verts).toHaveLength(8);
    expect(diagnose(mesh).closed).toBe(true);
    expect(faceNormal(mesh, cut)[1]).toBeCloseTo(1, 6);
    // 0.3 along slanted edges of length √1.25: red mixed towards blue by 0.3/√1.25.
    const t = 0.3 / Math.sqrt(1.25);
    const expected = (Math.round(255 * (1 - t)) << 16) | Math.round(255 * t);
    expect(cut.corners).toEqual(Array.from({ length: 8 }, () => expected));
  });

  it('a point whose edges go off unevenly (a sphere): cut by a plane, the cut face flat, the mean distance along the edges = the width', () => {
    for (const id of ['sphere', 'icosphere'] as const) {
      const ball = buildPrimitive(id);
      for (const v of [3, 7, 11]) {
        const { mesh, faces } = bevelVertices(ball, [v], 0.03);
        const cut = mesh.faces.find(face => face.id === faces[0])!;
        const n = faceNormal(mesh, cut);
        const p0 = vertex(mesh, cut.verts[0]!);
        for (const w of cut.verts) expect(Math.abs(dot(sub(vertex(mesh, w), p0), n))).toBeLessThan(1e-9);
        const centre = vertex(ball, v);
        const mean = cut.verts.reduce((sum, w) => sum + Math.hypot(...sub(vertex(mesh, w), centre)), 0) / cut.verts.length;
        expect(mean).toBeCloseTo(0.03, 9);
        expect(diagnose(mesh).closed).toBe(true);
        expect(diagnose(mesh).nonPlanar).toEqual([]);
      }
    }
  });

  it('a point in the middle of an edge: no cut face, the two faces close on each other', () => {
    const top = edgeWhere(box, (a, b) => a[1] > 0 && b[1] > 0 && a[2] > 0 && b[2] > 0);
    const split = splitEdges(box, [top], 0.5);
    const { mesh, faces } = bevelVertices(split.mesh, split.vertices, 0.1);
    expect(faces).toEqual([]);
    expect(diagnose(mesh).closed).toBe(true);
    expect(signedVolume(mesh)).toBeCloseTo(1, 9);
  });

  it('refuses a border point, a width too large or not positive, an empty choice', () => {
    const flat = plane(1, 1, 1);
    expect(() => bevelVertices(flat, [0], 0.1)).toThrow(/au bord/);
    expect(() => bevelVertices(box, [0], 1)).toThrow(/trop large/);
    expect(() => bevelVertices(box, [0], 0)).toThrow(GeometryError);
    expect(() => bevelVertices(box, [], 0.1)).toThrow(/Choisissez/);
  });
});
