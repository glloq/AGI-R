import { describe, expect, test } from 'vitest';
import { MeshEditorModel } from '../src/apps/mesh-editor/model';
import { bounds, edgeKey, vertex } from '../src/geometry/mesh';
import { mirrorFollow, translateVertices, rotateVertices } from '../src/geometry/operations';
import { plane } from '../src/geometry/primitives';

/** « Symétrie X » de la Modélisation (docs/49 § 7.2 bis) : un point déplacé déplace son image. */
function editor() {
  let n = 0;
  let clock = 0;
  return new MeshEditorModel({ newId: () => `ast-${(++n).toString(16).padStart(16, '0')}`, now: () => '2026-12-06T00:00:00.000Z', clock: () => (clock += 100) });
}
const close = (actual: readonly number[], expected: readonly number[], digits = 6) => actual.forEach((value, k) => expect(value).toBeCloseTo(expected[k]!, digits));

/** A 0.4 m box in Modélisation, Point mode, « Symétrie X » on. */
function box() {
  const model = editor();
  model.addPrimitive('box', { w: 0.4, h: 0.4, d: 0.4 });
  model.setMode('model');
  model.setElement('vertex');
  model.setModelMirror(true);
  return model;
}
/** The vertex of the active mesh at `p` (to 1e-6). */
const at = (model: MeshEditorModel, p: readonly number[]) => {
  const mesh = model.activeMesh!;
  const found = [...new Set(mesh.faces.flatMap(face => face.verts))].find(v => vertex(mesh, v).every((value, k) => Math.abs(value - p[k]!) < 1e-6));
  expect(found, `aucun point en ${p.join(', ')}`).toBeDefined();
  return found!;
};

describe('mirrorFollow (géométrie)', () => {
  // 3 × 2 points: x = −1, 0, 1 ; z = −0.5, 0.5 (indices 0–2, 3–5).
  const grid = () => plane(2, 1, 2, 1);

  test('le point déplacé emmène son image : même mouvement, X inversé', () => {
    const before = grid();
    const after = translateVertices(before, [2], [0.1, 0.2, 0.05]);
    const { mesh, followed } = mirrorFollow(before, after);
    expect(followed).toBe(1);
    close(vertex(mesh, 2), [1.1, 0.2, -0.45]);
    close(vertex(mesh, 0), [-1.1, 0.2, -0.45]);
    // The others stay; the input is untouched.
    close(vertex(mesh, 5), [1, 0, 0.5]);
    close(vertex(before, 0), [-1, 0, -0.5]);
  });

  test('un point et son image déplacés tous les deux : rien n’est changé (tourner le tout reste exact)', () => {
    const before = grid();
    const after = rotateVertices(before, [0, 1, 2, 3, 4, 5], [0, 1, 0], Math.PI / 6, [0, 0, 0]);
    const result = mirrorFollow(before, after);
    expect(result.followed).toBe(0);
    expect(result.mesh).toBe(after);
  });

  test('un point du plan X = 0 y reste quand un côté seulement bouge', () => {
    const before = grid();
    // The right column and the middle one go right and up.
    const after = translateVertices(before, [1, 2, 4, 5], [0.3, 0.1, 0]);
    const { mesh, followed } = mirrorFollow(before, after);
    expect(followed).toBe(2);
    close(vertex(mesh, 1), [0, 0.1, -0.5]);
    close(vertex(mesh, 4), [0, 0.1, 0.5]);
    close(vertex(mesh, 3), [-1.3, 0.1, 0.5]);
  });

  test('sans image en face, ou topologie changée : le résultat est laissé tel quel', () => {
    const before = grid();
    const moved = translateVertices(before, [2], [0, 1, 0]);
    // The image of point 2 is moved away first: no point stands at (−1, 0, −0.5) any more.
    const lonely = translateVertices(before, [0], [0, 0, 3]);
    const after = translateVertices(lonely, [2], [0, 1, 0]);
    expect(mirrorFollow(lonely, after).followed).toBe(0);
    expect(mirrorFollow(before, { ...moved, positions: [...moved.positions, 0, 0, 0] }).followed).toBe(0);
  });
});

describe('Symétrie X de la Modélisation', () => {
  test('déplacer un point déplace son image ; une seule étape annulée ; arrêtée, plus rien ne suit', () => {
    const model = box();
    const id = model.selection.active!;
    const right = at(model, [0.2, 0.2, 0.2]);
    const left = at(model, [-0.2, 0.2, 0.2]);
    model.selectElements(id, [], [right]);
    expect(model.moveElements([0.1, 0.05, 0])).toBe(true);
    expect(model.message).toMatch(/1 point\(s\) suivi/);
    close(vertex(model.activeMesh!, right), [0.3, 0.25, 0.2]);
    close(vertex(model.activeMesh!, left), [-0.3, 0.25, 0.2]);
    model.undo();
    close(vertex(model.activeMesh!, left), [-0.2, 0.2, 0.2]);
    close(vertex(model.activeMesh!, right), [0.2, 0.2, 0.2]);
    model.setModelMirror(false);
    model.moveElements([0.1, 0, 0]);
    close(vertex(model.activeMesh!, left), [-0.2, 0.2, 0.2]);
  });

  test('le gizmo (glisser) : chaque pas suit, une étape pour tout le geste', () => {
    const model = box();
    const id = model.selection.active!;
    const right = at(model, [0.2, -0.2, -0.2]);
    const left = at(model, [-0.2, -0.2, -0.2]);
    model.selectElements(id, [], [right]);
    for (let i = 0; i < 4; i++) model.moveSelection([0.025, 0, -0.025], 'drag');
    model.seal();
    close(vertex(model.activeMesh!, left), [-0.3, -0.2, -0.3]);
    // One undo takes the whole drag back, image included.
    model.undo();
    close(vertex(model.activeMesh!, left), [-0.2, -0.2, -0.2]);
    close(vertex(model.activeMesh!, right), [0.2, -0.2, -0.2]);
    model.redo();
    // Turn about Y through the point itself: the image turns the other way.
    model.rotateSelection(1, 90, [0.3, 0, -0.3], 'turn');
    close(vertex(model.activeMesh!, left), [-0.3, -0.2, -0.3]);
    model.scaleSelection([2, 2, 2], [0, 0, 0], 'scale');
    close(vertex(model.activeMesh!, right), [0.6, -0.2, -0.6]);
    close(vertex(model.activeMesh!, left), [-0.6, -0.2, -0.6]);
  });

  test('pousser la face +X pousse aussi la face −X ; tout tourner reste exact', () => {
    const model = box();
    const id = model.selection.active!;
    model.setElement('face');
    const mesh = model.activeMesh!;
    const plusX = mesh.faces.find(face => face.verts.every(v => Math.abs(vertex(mesh, v)[0] - 0.2) < 1e-9))!.id;
    model.selectElements(id, [plusX], []);
    expect(model.pushPull(0.1)).toBe(true);
    const box1 = bounds(model.activeMesh!)!;
    close(box1.min, [-0.3, -0.2, -0.2]);
    close(box1.max, [0.3, 0.2, 0.2]);
    // Everything chosen: each point and its image move together, the turn is left as made.
    model.selectAll();
    model.rotateElements(1, 90);
    expect(model.message).toMatch(/aucun point à suivre/);
    const box2 = bounds(model.activeMesh!)!;
    close(box2.min, [-0.2, -0.2, -0.3]);
    close(box2.max, [0.2, 0.2, 0.3]);
  });

  test('Glisser des arêtes : l’image glisse aussi, dans la même étape', () => {
    const model = editor();
    model.addPrimitive('cylinder', { n: 8 });
    model.setMode('model');
    model.setElement('edge');
    model.setModelMirror(true);
    const id = model.selection.active!;
    const mesh = model.activeMesh!;
    // A vertical side edge right of the plane (x > 0, not on it) and its image.
    const ends = new Map<string, number[]>();
    for (const face of mesh.faces) face.verts.forEach((a, i) => {
      const b = face.verts[(i + 1) % face.verts.length]!;
      const pa = vertex(mesh, a);
      const pb = vertex(mesh, b);
      if (Math.abs(pa[0] - pb[0]) < 1e-9 && Math.abs(pa[2] - pb[2]) < 1e-9 && pa[0] > 0.01) ends.set(`${Math.min(a, b)}-${Math.max(a, b)}`, [a, b]);
    });
    const [a, b] = [...ends.values()][0]!;
    model.selectElements(id, [], [], false, [edgeKey(a!, b!)]);
    expect(model.edges.length).toBe(1);
    const before = vertex(mesh, a!);
    const image = at(model, [-before[0], before[1], before[2]]);
    expect(model.slideEdges(0.2)).toBe(true);
    expect(model.slideEdges(0.5)).toBe(true);
    model.endSlide();
    const moved = vertex(model.activeMesh!, a!);
    expect(Math.hypot(moved[0] - before[0], moved[2] - before[2])).toBeGreaterThan(0.01);
    close(vertex(model.activeMesh!, image), [-moved[0], moved[1], moved[2]]);
    expect(model.message).toMatch(/suivi\(s\) de l’autre côté/);
    // The whole slide is one step: one undo brings both sides back.
    model.undo();
    close(vertex(model.activeMesh!, a!), before);
    close(vertex(model.activeMesh!, image), [-before[0], before[1], before[2]]);
  });
});
