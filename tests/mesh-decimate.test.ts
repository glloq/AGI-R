import { describe, expect, test } from 'vitest';
import { MeshEditorModel } from '../src/apps/mesh-editor/model';
import { meshOf } from '../src/content/mesh-asset';
import { decimate, DECIMATE_FACE_LIMIT } from '../src/geometry/decimate';
import { diagnose, signedVolume } from '../src/geometry/diagnostics';
import { vertex, type EditableMesh, type MeshFace } from '../src/geometry/mesh';
import { paintFaces } from '../src/geometry/operations';
import { buildPrimitive, icosphere, plane } from '../src/geometry/primitives';

/** « Simplifier » (docs/53 § 7.3 octies): fewer triangles, same look, nothing protected touched. */
const sound = (mesh: EditableMesh) => {
  const report = diagnose(mesh);
  return report.closed && report.nonManifoldEdges === 0;
};
const key = (p: readonly number[]) => p.map(v => v.toFixed(9)).join();
const pointsOf = (mesh: EditableMesh) => new Set(Array.from({ length: mesh.positions.length / 3 }, (_, v) => key(vertex(mesh, v))));
const area = (mesh: EditableMesh) => {
  let sum = 0;
  for (const face of mesh.faces) {
    const [a, ...rest] = face.verts.map(v => vertex(mesh, v));
    for (let i = 0; i + 1 < rest.length; i++) {
      const b = rest[i]!;
      const c = rest[i + 1]!;
      const u = [b[0] - a![0], b[1] - a![1], b[2] - a![2]];
      const w = [c[0] - a![0], c[1] - a![1], c[2] - a![2]];
      sum += Math.hypot(u[1]! * w[2]! - u[2]! * w[1]!, u[2]! * w[0]! - u[0]! * w[2]!, u[0]! * w[1]! - u[1]! * w[0]!) / 2;
    }
  }
  return sum;
};

describe('Simplifier : géométrie', () => {
  test('icosphère de 1 280 triangles : moitié, fermée, mêmes points, volume à 3 % près', () => {
    const sphere = icosphere(0.5, 3);
    const result = decimate(sphere, 640, { maxDistance: 0.05 });
    expect(result.before).toBe(1280);
    expect(result.after).toBe(640);
    expect(diagnose(result.mesh).triangles).toBe(640);
    expect(sound(result.mesh)).toBe(true);
    // A vertex goes into a neighbour: no new position.
    const before = pointsOf(sphere);
    expect([...pointsOf(result.mesh)].every(p => before.has(p))).toBe(true);
    expect(signedVolume(result.mesh) / signedVolume(sphere)).toBeGreaterThan(0.97);
    // Ids stay unique and under nextFace.
    const ids = result.mesh.faces.map(face => face.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(Math.max(...ids)).toBeLessThan(result.mesh.nextFace);
    // A tight tolerance: nothing moves further, so nothing is done.
    expect(decimate(sphere, 640, { maxDistance: 0.0005 }).after).toBe(1280);
  });

  test('un cube reste un cube ; un sol quadrillé à plat devient quelques triangles, même contour et même aire', () => {
    const cube = buildPrimitive('box', { w: 1, h: 1, d: 1 });
    const kept = decimate(cube, 4, { maxDistance: 0.01 });
    expect(kept.after).toBe(12);
    expect(kept.mesh.faces).toEqual(cube.faces);
    const floor = plane(2, 1, 8, 8);
    const flat = decimate(floor, 2, { maxDistance: 0.001 });
    expect(flat.after).toBe(2);
    expect(area(flat.mesh)).toBeCloseTo(2, 9);
    expect(diagnose(flat.mesh).borderEdges).toBeGreaterThanOrEqual(4);
    expect(diagnose(flat.mesh).nonManifoldEdges).toBe(0);
    // The four corners are still there.
    const points = pointsOf(flat.mesh);
    for (const corner of [[-1, 0, -0.5], [1, 0, -0.5], [-1, 0, 0.5], [1, 0, 0.5]]) expect(points.has(key(corner)), corner.join()).toBe(true);
  });

  test('faces protégées identiques (même id, mêmes points) ; contours de couleur gardés', () => {
    const sphere = icosphere(0.5, 3);
    // Half the sphere red: the outline between the colours stays where it was.
    const red = sphere.faces.filter(face => vertex(sphere, face.verts[0]!)[1] > 0.1).map(face => face.id);
    const painted = paintFaces(sphere, red, 0xaa3300);
    const guarded = painted.faces.slice(0, 40).map(face => face.id);
    const result = decimate(painted, 300, { maxDistance: 0.08, locked: guarded });
    expect(result.after).toBeLessThan(900);
    expect(sound(result.mesh)).toBe(true);
    const byId = new Map(result.mesh.faces.map(face => [face.id, face]));
    for (const id of guarded) {
      const before = painted.faces.find(face => face.id === id)!;
      const after = byId.get(id);
      expect(after, `face ${id}`).toBeDefined();
      expect(after!.verts.map(v => key(vertex(result.mesh, v)))).toEqual(before.verts.map(v => key(vertex(painted, v))));
    }
    // Every vertex where red meets the base colour is still there.
    const outline = new Set<string>();
    const colorAt = new Map<number, Set<number | undefined>>();
    for (const face of painted.faces) for (const v of face.verts) (colorAt.get(v) ?? colorAt.set(v, new Set()).get(v)!).add(face.color);
    for (const [v, colors] of colorAt) if (colors.size > 1) outline.add(key(vertex(painted, v)));
    const after = pointsOf(result.mesh);
    expect(outline.size).toBeGreaterThan(10);
    expect([...outline].every(p => after.has(p))).toBe(true);
  });

  test('couleurs de coin suivies, UV des faces touchées retirées et comptées ; trop de faces refusé', () => {
    const sphere = icosphere(0.5, 3);
    const withCorners: EditableMesh = { ...sphere, faces: sphere.faces.map((face): MeshFace => ({ ...face, corners: face.verts.map(v => (vertex(sphere, v)[0] > 0 ? 0x223344 : 0x556677)), uvs: face.verts.flatMap(() => [0.5, 0.5]) })) };
    const result = decimate(withCorners, 640, { maxDistance: 0.05 });
    expect(result.after).toBeLessThan(1280);
    expect(result.uvDropped).toBeGreaterThan(0);
    for (const face of result.mesh.faces) {
      expect(face.corners?.length).toBe(face.verts.length);
      // The colour of a corner is its vertex's side, as before.
      face.verts.forEach((v, i) => expect(face.corners![i]).toBe(vertex(result.mesh, v)[0] > 0 ? 0x223344 : 0x556677));
      if (face.uvs) expect(face.uvs.length).toBe(face.verts.length * 2);
    }
    const huge = { ...sphere, faces: Array.from({ length: DECIMATE_FACE_LIMIT + 1 }, (_, id) => ({ ...sphere.faces[id % sphere.faces.length]!, id })), nextFace: DECIMATE_FACE_LIMIT + 2 };
    expect(() => decimate(huge, 10)).toThrow('Trop de faces');
  });

  test('au hasard (graine fixe) : formes bosselées, peintes en partie, part et écart au hasard — fermées, sans arête partagée par trois', () => {
    let seed = 777;
    const next = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
    for (let round = 0; round < 30; round++) {
      const base = next() < 0.5 ? icosphere(0.3 + next() * 0.4, 2 + Math.floor(next() * 2)) : buildPrimitive('cylinder', { r: 0.2 + next() * 0.3, h: 0.5 + next(), n: 6 + Math.floor(next() * 20) });
      const bumpy = { ...base, positions: base.positions.map(p => p + (next() - 0.5) * 0.01) };
      const painted = paintFaces(bumpy, bumpy.faces.filter(() => next() < 0.2).map(face => face.id), 0x336699);
      const triangles = diagnose(painted).triangles;
      const result = decimate(painted, Math.floor(triangles * (0.1 + next() * 0.8)), { maxDistance: 0.01 + next() * 0.1 });
      expect(sound(result.mesh), `tour ${round}`).toBe(true);
      expect(diagnose(result.mesh).triangles, `tour ${round}`).toBe(result.after);
      expect(result.mesh.faces.every(face => new Set(face.verts).size === face.verts.length && face.verts.length >= 3)).toBe(true);
    }
  });
});

describe('Simplifier dans l’atelier', () => {
  function editor() {
    let n = 0;
    let clock = 0;
    return new MeshEditorModel({ newId: () => `ast-${(++n).toString(16).padStart(16, '0')}`, now: () => '2026-12-07T00:00:00.000Z', clock: () => (clock += 100) });
  }

  test('une étape, message, annulée ; rien à faire dit ; faces protégées tenues ; réglages bornés', () => {
    const model = editor();
    model.addPrimitive('icosphere', { r: 0.5, sub: 2 });
    const id = model.selection.active!;
    const mesh = () => meshOf(model.asset, model.asset.nodes.find(node => node.id === id)!)!;
    const before = diagnose(mesh()).triangles;
    model.setSimplify(0.5, 0.08);
    expect(model.simplify()).toBe(true);
    expect(model.message).toContain(`${before} → `);
    expect(diagnose(mesh()).triangles).toBeLessThan(before);
    expect(diagnose(mesh()).closed).toBe(true);
    model.undo();
    expect(diagnose(mesh()).triangles).toBe(before);
    // Too tight: nothing done, said, no step.
    const steps = model.asset;
    expect(model.simplify(0.5, 0.001)).toBe(false);
    expect(model.message).toContain('Rien à simplifier');
    expect(model.asset).toBe(steps);
    // Protected faces stay.
    model.setMode('configure');
    model.setElement('face');
    const guarded = mesh().faces.slice(0, 10).map(face => face.id);
    model.selectElements(id, guarded, []);
    model.protect(true);
    model.setMode('optimize');
    expect(model.simplify(0.25, 0.08)).toBe(true);
    const ids = new Set(mesh().faces.map(face => face.id));
    expect(guarded.every(face => ids.has(face))).toBe(true);
    model.setSimplify(5, -1);
    expect([model.simplifyRatio, model.simplifyTolerance]).toEqual([0.95, 0.001]);
  });
});
