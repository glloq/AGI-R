import { describe, expect, test } from 'vitest';
import { MeshEditorModel, mirroredCuts } from '../src/apps/mesh-editor/model';
import { diagnose } from '../src/geometry/diagnostics';
import { mirroredLoopCuts } from '../src/geometry/edges';
import { bounds, edgeKey, vertex, type EditableMesh } from '../src/geometry/mesh';
import { mirrorFollow, mirrorImages, reflect, symmetrize, translateVertices } from '../src/geometry/operations';
import { buildPrimitive } from '../src/geometry/primitives';

/** « Symétrie » sur les plans Y = 0 et Z = 0 (docs/49 § 7.3 sexies) : les mêmes règles qu'en X. */
function editor() {
  let n = 0;
  let clock = 0;
  return new MeshEditorModel({ newId: () => `ast-${(++n).toString(16).padStart(16, '0')}`, now: () => '2026-12-06T00:00:00.000Z', clock: () => (clock += 100) });
}
const close = (actual: readonly number[], expected: readonly number[], digits = 6) => actual.forEach((value, k) => expect(value).toBeCloseTo(expected[k]!, digits));
const cube = () => buildPrimitive('box', { w: 0.4, h: 0.4, d: 0.4 });
/** The point of `mesh` at `p` (to 1e-6). */
const pointAt = (mesh: EditableMesh, p: readonly number[]) => {
  const found = [...new Set(mesh.faces.flatMap(face => face.verts))].find(v => vertex(mesh, v).every((value, k) => Math.abs(value - p[k]!) < 1e-6));
  expect(found, `aucun point en ${p.join(', ')}`).toBeDefined();
  return found!;
};
/** A box in Modélisation, Point mode, « Symétrie » on, across the plane `axis` = 0. */
function box(axis: 0 | 1 | 2) {
  const model = editor();
  model.addPrimitive('box', { w: 0.4, h: 0.4, d: 0.4 });
  model.setMode('model');
  model.setElement('vertex');
  model.setMirrorAxis(axis);
  model.setModelMirror(true);
  return model;
}

describe('géométrie : un plan de symétrie au choix', () => {
  test('reflect : la coordonnée de l’axe changée de signe, sans −0', () => {
    expect(reflect([1, 2, 3], 0)).toEqual([-1, 2, 3]);
    expect(reflect([1, 2, 3], 1)).toEqual([1, -2, 3]);
    expect(reflect([1, 2, 3], 2)).toEqual([1, 2, -3]);
    expect(Object.is(reflect([0, 0, 0], 1)[1], -0)).toBe(false);
  });

  test('mirrorFollow en Y et en Z : l’image suit, la coordonnée de l’axe inversée', () => {
    for (const axis of [1, 2] as const) {
      const before = cube();
      const p = [0.2, 0.2, 0.2];
      const v = pointAt(before, p);
      const image = pointAt(before, reflect(p, axis));
      const after = translateVertices(before, [v], [0.05, 0.1, -0.02]);
      const { mesh, followed } = mirrorFollow(before, after, 1e-4, axis);
      expect(followed, `axe ${axis}`).toBe(1);
      close(vertex(mesh, image), reflect([0.25, 0.3, 0.18], axis));
      // In X, nothing follows a point moved along Y: its X image is elsewhere.
      expect(mirrorFollow(before, after, 1e-4, 0).followed).toBe(1);
    }
  });

  test('mirrorImages en Z : la face +Z a pour image la face −Z ; un point du plan Z = 0 est sa propre image', () => {
    const mesh = cube();
    const centre = (id: number) => { const face = mesh.faces.find(item => item.id === id)!; return face.verts.reduce((sum, v) => sum + vertex(mesh, v)[2] / face.verts.length, 0); };
    const front = mesh.faces.find(face => centre(face.id) > 0.1)!.id;
    const back = mesh.faces.find(face => centre(face.id) < -0.1)!.id;
    expect(mirrorImages(mesh, { faces: [front] }, 1e-4, 2).faces).toEqual([back]);
    expect(mirrorImages(mesh, { faces: [front] }, 1e-4, 0).faces).toEqual([front]);
    const top = pointAt(mesh, [0.2, 0.2, 0.2]);
    expect(mirrorImages(mesh, { vertices: [top] }, 1e-4, 1).vertices).toEqual([pointAt(mesh, [0.2, -0.2, 0.2])]);
  });

  test('symmetrize en Y : le bas prend la place miroir du haut', () => {
    const mesh = cube();
    const low = pointAt(mesh, [0.2, -0.2, 0.2]);
    const bent = translateVertices(mesh, [low], [0.003, -0.004, 0]);
    const { mesh: fixed, moved } = symmetrize(bent, 1, 0.01, 0.001, 1);
    expect(moved).toBe(1);
    close(vertex(fixed, low), [0.2, -0.2, 0.2]);
    expect(symmetrize(fixed, 1, 0.01, 0.001, 1).moved).toBe(0);
  });

  test('coupe en boucle en Z : la coupe et son image, le cube reste fermé', () => {
    const mesh = cube();
    // An edge along Z (x = y = 0.2): its ring goes round the box across Z; cut at 30 %.
    const along = edgeKey(pointAt(mesh, [0.2, 0.2, -0.2]), pointAt(mesh, [0.2, 0.2, 0.2]));
    const { mesh: cut, image, edges } = mirroredLoopCuts(mesh, along, [0.3], 2);
    expect(image).toBe('ring');
    expect(edges).toHaveLength(8);
    const zs = [...new Set(cut.faces.flatMap(face => face.verts).map(v => Math.round(vertex(cut, v)[2] * 1000) / 1000))].sort((p, q) => p - q);
    expect(zs).toEqual([-0.2, -0.08, 0.08, 0.2]);
    expect(diagnose(cut).closed).toBe(true);
    expect(diagnose(cut).nonManifoldEdges).toBe(0);
  });

  test('mirroredCuts en Y : le plan de coupe et la part gardée en miroir', () => {
    const [image] = mirroredCuts([{ plane: { point: [0, 0.1, 0], normal: [0, 1, 0] }, keep: p => p[1] > 0 }], 1);
    close(image!.plane.point, [0, -0.1, 0]);
    close(image!.plane.normal, [0, -1, 0]);
    expect(image!.keep!([0, -0.2, 0])).toBe(true);
    expect(image!.keep!([0, 0.2, 0])).toBe(false);
  });
});

describe('atelier : Symétrie Y et Z', () => {
  test('le plan se choisit ; le message le nomme ; déplacer un point du haut déplace celui du bas', () => {
    const model = box(1);
    expect(model.mirrorName).toBe('Y');
    const id = model.selection.active!;
    const top = pointAt(model.activeMesh!, [0.2, 0.2, 0.2]);
    const bottom = pointAt(model.activeMesh!, [0.2, -0.2, 0.2]);
    model.selectElements(id, [], [top]);
    expect(model.moveElements([0.05, 0.1, 0])).toBe(true);
    expect(model.message).toMatch(/1 point\(s\) suivi\(s\) de l’autre côté \(Symétrie Y\)/);
    close(vertex(model.activeMesh!, bottom), [0.25, -0.3, 0.2]);
    model.undo();
    close(vertex(model.activeMesh!, bottom), [0.2, -0.2, 0.2]);
  });

  test('extruder la face +Z extrude aussi la −Z ; le choix reste devant', () => {
    const model = box(2);
    model.setElement('face');
    const id = model.selection.active!;
    const mesh = model.activeMesh!;
    const front = mesh.faces.find(face => face.verts.every(v => vertex(mesh, v)[2] > 0.1))!.id;
    model.selectElements(id, [front], []);
    expect(model.extrude(0.1)).toBe(true);
    expect(model.message).toMatch(/de l’autre côté de Z = 0 \(Symétrie Z : 1 de plus\)/);
    close(bounds(model.activeMesh!)!.min, [-0.2, -0.2, -0.3]);
    close(bounds(model.activeMesh!)!.max, [0.2, 0.2, 0.3]);
    expect(model.selection.faces).toEqual([front]);
  });

  test('Symétriser en Z : −Z suit +Z ; Image en Y', () => {
    const model = box(2);
    model.setModelMirror(false);
    const id = model.selection.active!;
    const back = pointAt(model.activeMesh!, [0.2, 0.2, -0.2]);
    model.selectElements(id, [], [back]);
    model.moveElements([0.002, 0, -0.004]);
    model.selectElements(id, [], []);
    expect(model.symmetrize()).toBe(true);
    expect(model.message).toMatch(/\+Z vers l’autre côté\) : 1 point/);
    close(vertex(model.activeMesh!, back), [0.2, 0.2, -0.2]);
    model.setMirrorAxis(1);
    expect(model.message).toMatch(/plan Y = 0 \(la symétrie n’est pas en marche\)/);
    const top = pointAt(model.activeMesh!, [0.2, 0.2, 0.2]);
    model.selectElements(id, [], [top]);
    expect(model.selectMirror()).toBe(true);
    expect([...model.selection.vertices].sort()).toEqual([top, pointAt(model.activeMesh!, [0.2, -0.2, 0.2])].sort());
    expect(model.message).toMatch(/de l’autre côté de Y = 0/);
  });

  test('Peinture en Z : le pinceau peint aussi la face de derrière', () => {
    const model = editor();
    model.addPrimitive('box', { w: 0.4, h: 0.4, d: 0.4 });
    model.setMode('paint');
    const id = model.selection.active!;
    const mesh = () => model.meshOf(id)!;
    const z = (face: { verts: readonly number[] }) => face.verts.reduce((sum, v) => sum + mesh().positions[v * 3 + 2]!, 0) / face.verts.length;
    const front = mesh().faces.find(face => z(face) > 0.1)!;
    const back = mesh().faces.find(face => z(face) < -0.1)!;
    model.color = 0x223344;
    model.setMirrorAxis(2);
    model.setPaintMirror(true);
    expect(model.message).toMatch(/Symétrie Z : le pinceau/);
    expect(model.brush(id, front.id, undefined, 'a')).toBe(true);
    model.seal();
    expect(mesh().faces.filter(face => face.color === 0x223344).map(face => face.id).sort()).toEqual([front.id, back.id].sort());
  });
});
