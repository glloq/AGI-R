import { describe, expect, it } from 'vitest';
import { diagnose, signedVolume } from '../src/geometry/diagnostics';
import { knifeCut, type CutPlane } from '../src/geometry/edges';
import { edgeEnds, faceArea, makeMesh, vertex, type EditableMesh, type Vec3 } from '../src/geometry/mesh';
import { GeometryError } from '../src/geometry/operations';
import { buildPrimitive, primitives, type PrimitiveId } from '../src/geometry/primitives';
import { triangleCount } from '../src/geometry/triangulate';

const box = buildPrimitive('box', { w: 1, h: 1, d: 1 });
const area = (mesh: EditableMesh) => mesh.faces.reduce((sum, face) => sum + faceArea(mesh, face), 0);
/** Every new edge lies in the plane. */
function inPlane(mesh: EditableMesh, edges: readonly number[], plane: CutPlane) {
  const n = Math.hypot(...plane.normal);
  for (const key of edges) for (const v of edgeEnds(key)) {
    const p = vertex(mesh, v);
    const d = ((p[0] - plane.point[0]) * plane.normal[0] + (p[1] - plane.point[1]) * plane.normal[1] + (p[2] - plane.point[2]) * plane.normal[2]) / n;
    expect(Math.abs(d)).toBeLessThan(1e-9);
  }
}

describe('couteau (docs/53 § 7.3 ter)', () => {
  it('cuts a box through: the four faces crossed become two each, the box stays closed and whole', () => {
    const plane: CutPlane = { point: [0.1, 0, 0], normal: [1, 0, 0] };
    const { mesh, edges, vertices } = knifeCut(box, plane);
    expect(edges).toHaveLength(4);
    expect(vertices).toHaveLength(4);
    expect(mesh.faces).toHaveLength(10);
    inPlane(mesh, edges, plane);
    const report = diagnose(mesh);
    expect(report.closed).toBe(true);
    expect(report.degenerate).toEqual([]);
    expect(signedVolume(mesh)).toBeCloseTo(1, 9);
    expect(area(mesh)).toBeCloseTo(6, 9);
    // Face ids stay unique, the first piece keeps the face's id.
    expect(new Set(mesh.faces.map(face => face.id)).size).toBe(10);
    expect(mesh.nextFace).toBe(box.nextFace + 4);
  });

  it('cuts only between the ends of the drawn line: a face half crossed is left, its edge only gets a point', () => {
    const plane: CutPlane = { point: [0.1, 0, 0], normal: [1, 0, 0] };
    // The segment covers the top only (y > 0.4).
    const { mesh, edges, vertices } = knifeCut(box, plane, { keep: point => point[1] > 0.4 });
    expect(edges).toHaveLength(1);
    expect(vertices).toHaveLength(2);
    expect(mesh.faces).toHaveLength(7);
    expect(diagnose(mesh).closed).toBe(true);
    expect(signedVolume(mesh)).toBeCloseTo(1, 9);
  });

  it('uses corners lying on the plane, and leaves a face whose edge lies in it', () => {
    // The plane x = z holds two diagonals (top, bottom) and two vertical edges of the box.
    const plane: CutPlane = { point: [0, 0, 0], normal: [1, 0, -1] };
    const { mesh, edges, vertices } = knifeCut(box, plane);
    expect(vertices).toEqual([]);
    expect(edges).toHaveLength(2);
    expect(mesh.faces).toHaveLength(8);
    inPlane(mesh, edges, plane);
    expect(diagnose(mesh).closed).toBe(true);
  });

  it('a concave face crossed four times gets two cuts', () => {
    // A U, flat on the ground, cut across both prongs.
    const u = makeMesh([0, 0, 0, 3, 0, 0, 3, 0, 3, 2, 0, 3, 2, 0, 1, 1, 0, 1, 1, 0, 3, 0, 0, 3], [[0, 7, 6, 5, 4, 3, 2, 1]]);
    const plane: CutPlane = { point: [0, 0, 2], normal: [0, 0, 1] };
    const { mesh, edges } = knifeCut(u, plane);
    expect(edges).toHaveLength(2);
    expect(mesh.faces).toHaveLength(3);
    expect(area(mesh)).toBeCloseTo(area(u), 9);
    // The two prong tips cut off (quads), the U's base left an octagon: no piece spans the gap.
    expect(mesh.faces.map(face => face.verts.length).sort()).toEqual([4, 4, 8]);
  });

  it('limits the cut to chosen faces; the neighbours only get the new points', () => {
    const top = box.faces.find(face => face.verts.every(v => vertex(box, v)[1] > 0))!;
    const { mesh, edges } = knifeCut(box, { point: [0, 0, 0], normal: [1, 0, 0] }, { faces: [top.id] });
    expect(edges).toHaveLength(1);
    expect(mesh.faces).toHaveLength(7);
    expect(diagnose(mesh).closed).toBe(true);
  });

  it('mixes corner colours and UVs at the new points', () => {
    const quad = makeMesh([0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0], [[0, 1, 2, 3]]);
    const painted: EditableMesh = { ...quad, faces: [{ ...quad.faces[0]!, corners: [0xff0000, 0x0000ff, 0x0000ff, 0xff0000], uvs: [0, 0, 1, 0, 1, 1, 0, 1] }] };
    const { mesh } = knifeCut(painted, { point: [0.25, 0, 0], normal: [1, 0, 0] });
    expect(mesh.faces).toHaveLength(2);
    const left = mesh.faces.find(face => face.verts.every(v => vertex(mesh, v)[0] < 0.3))!;
    const at = (x: number, y: number) => left.verts.findIndex(v => Math.abs(vertex(mesh, v)[0] - x) < 1e-9 && Math.abs(vertex(mesh, v)[1] - y) < 1e-9);
    const k = at(0.25, 0);
    expect(left.corners![k]).toBe((Math.round(255 * 0.75) << 16) | Math.round(255 * 0.25));
    expect(left.uvs![k * 2]).toBeCloseTo(0.25, 9);
  });

  it('nothing to cut: the same mesh; a plane without a direction is refused', () => {
    const away = knifeCut(box, { point: [5, 0, 0], normal: [1, 0, 0] });
    expect(away.mesh).toBe(box);
    expect(away.edges).toEqual([]);
    // Along a face: touching, not crossing.
    expect(knifeCut(box, { point: [0.5, 0, 0], normal: [1, 0, 0] }).mesh).toBe(box);
    expect(() => knifeCut(box, { point: [0, 0, 0], normal: [0, 0, 0] })).toThrow(GeometryError);
  });

  it('random planes across every primitive: closed stays closed, area and volume kept, cuts in the plane', () => {
    let seed = 7;
    const random = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    let cuts = 0;
    for (const id of Object.keys(primitives) as PrimitiveId[]) {
      const shape = buildPrimitive(id);
      const before = diagnose(shape);
      for (let k = 0; k < 15; k++) {
        const normal: Vec3 = [random() - 0.5, random() - 0.5, random() - 0.5];
        const point: Vec3 = [(random() - 0.5) * 0.6, (random() - 0.5) * 0.6, (random() - 0.5) * 0.6];
        const limit = random() < 0.5 ? undefined : (p: Vec3) => p[0] + p[1] > -0.1;
        const plane = { point, normal };
        const { mesh, edges } = knifeCut(shape, plane, limit ? { keep: limit } : {});
        cuts += edges.length;
        inPlane(mesh, edges, plane);
        const after = diagnose(mesh);
        expect(after.closed, `${id} #${k}`).toBe(before.closed);
        expect(after.degenerate, `${id} #${k}`).toEqual([]);
        expect(area(mesh)).toBeCloseTo(area(shape), 9);
        if (before.closed) expect(signedVolume(mesh)).toBeCloseTo(signedVolume(shape), 9);
        expect(triangleCount(mesh)).toBeGreaterThanOrEqual(triangleCount(shape));
      }
    }
    expect(cuts).toBeGreaterThan(200);
  });
});
