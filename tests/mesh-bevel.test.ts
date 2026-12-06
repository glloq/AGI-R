import { describe, expect, it } from 'vitest';
import { bevelEdges } from '../src/geometry/bevel';
import { diagnose } from '../src/geometry/diagnostics';
import { allEdges } from '../src/geometry/edges';
import { dot, edgeEnds, edgeKey, faceArea, faceCenter, faceNormal, makeMesh, vertex, type EditableMesh, type Vec3 } from '../src/geometry/mesh';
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
