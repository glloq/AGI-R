import { describe, expect, test } from 'vitest';
import { MeshEditorModel } from '../src/apps/mesh-editor/model';
import { diagnose } from '../src/geometry/diagnostics';
import { allEdges, edgesOfFaces, verticesOfEdges } from '../src/geometry/edges';
import { edgeEnds, vertex } from '../src/geometry/mesh';

/** Mode Arête of the atelier (docs/49 § 7.3): choice, conversions, edge commands, one step each. */
function editor() {
  let n = 0;
  let clock = 0;
  return new MeshEditorModel({ newId: () => `ast-${(++n).toString(16).padStart(16, '0')}`, now: () => '2026-12-06T00:00:00.000Z', clock: () => (clock += 100) });
}

/** A vertical side edge of the active cylinder. */
function side(model: MeshEditorModel) {
  const mesh = model.activeMesh!;
  return allEdges(mesh).find(key => {
    const [a, b] = edgeEnds(key);
    const pa = vertex(mesh, a);
    const pb = vertex(mesh, b);
    return Math.abs(pa[0] - pb[0]) < 1e-9 && Math.abs(pa[2] - pb[2]) < 1e-9;
  })!;
}

function cylinder() {
  const model = editor();
  model.addPrimitive('cylinder', { n: 8 });
  model.setMode('model');
  model.setElement('edge');
  return model;
}

describe('atelier Meshs : mode Arête', () => {
  test('Point, Arête, Face : le choix suit d’un mode à l’autre', () => {
    const model = editor();
    model.addPrimitive('box');
    model.setMode('model');
    const id = model.selection.active!;
    const face = model.activeMesh!.faces[0]!.id;
    model.selectElements(id, [face], []);
    model.setElement('edge');
    expect(model.edges).toHaveLength(4);
    expect(model.selection.faces).toEqual([]);
    model.setElement('vertex');
    expect(model.selection.vertices).toHaveLength(4);
    expect(model.edges).toHaveLength(0);
    model.setElement('edge');
    expect(model.edges).toHaveLength(4);
    model.setElement('face');
    expect(model.selection.faces).toEqual([face]);
    // « Tout » chooses every edge, a second time none.
    model.setElement('edge');
    model.selectAll();
    expect(model.edges).toHaveLength(12);
    model.selectAll();
    expect(model.edges).toHaveLength(0);
  });

  test('une arête choisie (clic, Maj + clic bascule) ; anneau et boucle', () => {
    const model = cylinder();
    const id = model.selection.active!;
    const key = side(model);
    model.selectElements(id, [], [], false, [key]);
    expect(model.edges).toEqual([key]);
    model.selectElements(id, [], [], true, [key]);
    expect(model.edges).toEqual([]);
    model.selectElements(id, [], [], false, [key]);
    expect(model.selectLoop('ring')).toBe(true);
    expect(model.edges).toHaveLength(8);
    // The clicked edge stays the last (the active one).
    expect(model.edges[model.edges.length - 1]).toBe(key);
    // Selection of the whole part from an edge.
    model.selectElements(id, [], [], false, [key]);
    model.selectLinked();
    expect(model.edges).toHaveLength(allEdges(model.activeMesh!).length);
  });

  test('Coupe en boucle puis Dissoudre : une étape chacune, le mesh reste fermé', () => {
    const model = cylinder();
    const id = model.selection.active!;
    const before = model.activeMesh!.faces.length;
    model.selectElements(id, [], [], false, [side(model)]);
    expect(model.loopCut()).toBe(true);
    expect(model.activeMesh!.faces.length).toBe(before + 8);
    expect(model.edges).toHaveLength(8);
    expect(diagnose(model.activeMesh!).closed).toBe(true);
    expect(model.dissolveEdges()).toBe(true);
    expect(model.activeMesh!.faces.length).toBe(before);
    expect(diagnose(model.activeMesh!).closed).toBe(true);
    model.undo();
    expect(model.activeMesh!.faces.length).toBe(before + 8);
    model.undo();
    expect(model.activeMesh!.faces.length).toBe(before);
  });

  test('Position de la coupe : juste après une coupe, la déplace en restant une étape ; après une autre commande, vaut pour la suivante', () => {
    const model = cylinder();
    const id = model.selection.active!;
    const key = side(model);
    const [first, second] = edgeEnds(key);
    const y = (v: number) => vertex(model.activeMesh!, v)[1];
    const [low, high] = [y(first), y(second)];
    const before = model.activeMesh!.faces.length;
    model.selectElements(id, [], [], false, [key]);
    expect(model.loopCut()).toBe(true);
    const heights = () => [...new Set(model.edges.flatMap(edge => edgeEnds(edge)).map(v => Math.round(y(v) * 1e6) / 1e6))];
    expect(heights()).toEqual([Math.round(((low + high) / 2) * 1e6) / 1e6]);
    // Moved to 25 %: same faces count, the loop at a quarter from the first end, still one step.
    expect(model.setLoopCutPosition(0.25)).toBe(true);
    expect(model.activeMesh!.faces.length).toBe(before + 8);
    expect(heights()).toEqual([Math.round((low + (high - low) * 0.25) * 1e6) / 1e6]);
    expect(diagnose(model.activeMesh!).closed).toBe(true);
    expect(model.undoLabel).toBe('Coupe en boucle');
    // Bounded to 5–95 %, by steps of 1 %.
    model.setLoopCutPosition(2);
    expect(model.loopCutAt).toBe(0.95);
    expect(heights()).toEqual([Math.round((low + (high - low) * 0.95) * 1e6) / 1e6]);
    // Another command since: the setting only applies to the next cut.
    expect(model.dissolveEdges()).toBe(true);
    const dissolved = model.activeMesh!;
    expect(model.setLoopCutPosition(0.3)).toBe(false);
    expect(model.activeMesh).toBe(dissolved);
    // The cut and its two moves are one step: two undos go back to before the cut.
    model.undo();
    expect(model.activeMesh!.faces.length).toBe(before + 8);
    model.undo();
    expect(model.activeMesh!.faces.length).toBe(before);
    expect(model.undoLabel).not.toBe('Coupe en boucle');
  });

  test('Coupe en boucle depuis la vue : par une arête, à une part ; choix selon Point / Arête / Face ; « Position » la déplace ; refus sans quad', () => {
    const model = cylinder();
    const id = model.selection.active!;
    const key = side(model);
    const [first, second] = edgeEnds(key);
    const y = (v: number) => vertex(model.activeMesh!, v)[1];
    const [low, high] = [y(first), y(second)];
    const before = model.activeMesh!.faces.length;
    const round = (value: number) => Math.round(value * 1e6) / 1e6;
    // Nothing chosen beforehand: the view gives the edge; the share counts from its first end.
    model.select([id]);
    expect(model.edges).toEqual([]);
    expect(model.loopCutThrough(key, 0.3)).toBe(true);
    expect(model.loopCutAt).toBe(0.3);
    expect(model.activeMesh!.faces.length).toBe(before + 8);
    expect(diagnose(model.activeMesh!).closed).toBe(true);
    expect(model.edges).toHaveLength(8);
    const heights = () => [...new Set(model.edges.flatMap(edge => edgeEnds(edge)).map(v => round(y(v))))];
    expect(heights()).toEqual([round(low + (high - low) * 0.3)]);
    expect(model.undoLabel).toBe('Coupe en boucle');
    // « Position » right after moves it, still one step.
    expect(model.setLoopCutPosition(0.7)).toBe(true);
    expect(heights()).toEqual([round(low + (high - low) * 0.7)]);
    model.undo();
    expect(model.activeMesh!.faces.length).toBe(before);
    // Point mode: the loop's points are chosen; Face mode: the faces on both sides of the loop.
    model.setElement('vertex');
    expect(model.loopCutThrough(key, 0.5)).toBe(true);
    expect(model.selection.vertices).toHaveLength(8);
    expect(model.selection.vertices.every(v => round(y(v)) === round((low + high) / 2))).toBe(true);
    model.undo();
    model.setElement('face');
    expect(model.loopCutThrough(key, 0.5)).toBe(true);
    expect(model.selection.faces).toHaveLength(16);
    // Bounded to 5–95 %; an edge not in the mesh, or one without a quad around it, is refused.
    model.undo();
    model.setElement('edge');
    expect(model.loopCutThrough(key, 3)).toBe(true);
    expect(model.loopCutAt).toBe(0.95);
    model.undo();
    const count = model.activeMesh!.faces.length;
    expect(model.loopCutThrough(999_999_999, 0.5)).toBe(false);
    const cap = model.activeMesh!.faces.find(face => face.verts.length === 8)!;
    const rim = edgesOfFaces(model.activeMesh!, [cap.id])[0]!;
    // A rim edge lies between the cap (8 sides) and a side quad: the ring goes through the side.
    expect(model.loopCutThrough(rim, 0.5)).toBe(true);
    model.undo();
    model.addPrimitive('icosphere', { subdivisions: 0 });
    const ico = model.activeMesh!;
    const triangles = ico.faces.length;
    expect(model.loopCutThrough(allEdges(ico)[0]!, 0.5)).toBe(false);
    expect(model.activeMesh!.faces.length).toBe(triangles);
    expect(model.message).toMatch(/aucun quad/);
    expect(count).toBe(before);
  });

  test('Plusieurs boucles : le nombre réglé avant ou juste après la coupe (une étape) ; « Position » centre le groupe, « Écart » le resserre', () => {
    const model = cylinder();
    const id = model.selection.active!;
    const key = side(model);
    const before = model.activeMesh!.faces.length;
    const heights = () => [...new Set(verticesOfEdges(model.edges).map(v => Math.round(vertex(model.activeMesh!, v)[1] * 1e6) / 1e6))].sort((a, b) => a - b);
    model.select([id]);
    expect(model.loopCutThrough(key, 0.5)).toBe(true);
    expect(model.activeMesh!.faces.length).toBe(before + 8);
    // Right after: three loops instead, the same step.
    expect(model.setLoopCutCount(3)).toBe(true);
    expect(model.loopCutCount).toBe(3);
    expect(model.activeMesh!.faces.length).toBe(before + 24);
    expect(model.edges).toHaveLength(24);
    expect(model.message).toMatch(/3 boucles régulières, 8 quad\(s\) coupé\(s\) en 4/);
    expect(diagnose(model.activeMesh!).closed).toBe(true);
    const even = heights();
    expect(even).toHaveLength(3);
    const gap = even[1]! - even[0]!;
    expect(even[2]! - even[1]!).toBeCloseTo(gap, 6);
    // « Écart » 50 %: the same three loops, packed in the middle half (gaps halved), one step.
    expect(model.setLoopCutSpread(0.5)).toBe(true);
    expect(model.activeMesh!.faces.length).toBe(before + 24);
    const packed = heights();
    expect(packed[1]).toBeCloseTo(even[1]!, 6);
    expect(packed[1]! - packed[0]!).toBeCloseTo(gap / 2, 6);
    expect(model.message).toMatch(/3 boucles régulièrement espacées sur 50 % de l’arête, centrées à 50 %/);
    // « Position » moves the group (its centre), the same step; past an end, it stays inside.
    expect(model.setLoopCutPosition(0.95)).toBe(true);
    const moved = heights();
    expect(moved[1]! - moved[0]!).toBeCloseTo(gap / 2, 6);
    expect(moved[2]).toBeGreaterThan(packed[2]!);
    expect(diagnose(model.activeMesh!).closed).toBe(true);
    model.undo();
    expect(model.activeMesh!.faces.length).toBe(before);
    // Bounded 1–16 and 5–100 %; set before a cut, they apply to the next one (Ctrl + R).
    expect(model.setLoopCutCount(40)).toBe(false);
    expect(model.loopCutCount).toBe(16);
    model.setLoopCutSpread(0);
    expect(model.loopCutSpread).toBe(0.05);
    model.setLoopCutSpread(1);
    model.setLoopCutPosition(0.5);
    model.setLoopCutCount(2);
    model.selectElements(id, [], [], false, [key]);
    expect(model.loopCut()).toBe(true);
    expect(model.activeMesh!.faces.length).toBe(before + 16);
    model.setLoopCutCount(1);
    expect(model.activeMesh!.faces.length).toBe(before + 8);
    expect(model.setLoopCutPosition(0.6)).toBe(true);
    expect(model.loopCutAt).toBe(0.6);
  });

  test('Glisser : refait depuis le début du geste, une étape ; relâché, le suivant part de la forme obtenue', () => {
    const model = cylinder();
    const id = model.selection.active!;
    model.selectElements(id, [], [], false, [side(model)]);
    expect(model.loopCut()).toBe(true);
    const loop = [...model.edges];
    const y = () => [...new Set(loop.flatMap(edge => edgeEnds(edge)).map(v => Math.round(vertex(model.activeMesh!, v)[1] * 1e6) / 1e6))];
    expect(y()).toEqual([0]);
    const before = model.activeMesh;
    // A drag: 30 %, then 60 % — from where it started, not 30 % then 60 % of what is left.
    expect(model.slideEdges(0.3)).toBe(true);
    const third = y()[0]!;
    expect(Math.abs(third)).toBeCloseTo(0.06, 6);
    expect(model.slideEdges(0.6)).toBe(true);
    expect(y()).toEqual([Math.round(third * 2 * 1e6) / 1e6]);
    expect(model.undoLabel).toBe('Glisser');
    expect(model.edges).toEqual(loop);
    // Back to 0 in the same drag: the shape before the slide.
    model.slideEdges(0);
    expect(y()).toEqual([0]);
    model.slideEdges(0.5);
    model.endSlide();
    model.seal();
    // A second drag starts from the shape left by the first.
    model.slideEdges(0.5);
    model.endSlide();
    expect(Math.abs(y()[0]!)).toBeCloseTo(0.15, 6);
    model.undo();
    expect(Math.abs(y()[0]!)).toBeCloseTo(0.1, 6);
    model.undo();
    expect(model.activeMesh).toBe(before);
    expect(model.undoLabel).toBe('Coupe en boucle');
  });

  test('Subdiviser en trois parts égales ; les morceaux sont choisis', () => {
    const model = cylinder();
    const id = model.selection.active!;
    const key = side(model);
    const [a, b] = edgeEnds(key);
    const length = Math.abs(vertex(model.activeMesh!, a)[1] - vertex(model.activeMesh!, b)[1]);
    model.selectElements(id, [], [], false, [key]);
    expect(model.subdivideEdges(2)).toBe(true);
    const mesh = model.activeMesh!;
    expect(model.edges).toHaveLength(3);
    for (const piece of model.edges) {
      const [p, q] = edgeEnds(piece);
      expect(Math.abs(vertex(mesh, p)[1] - vertex(mesh, q)[1])).toBeCloseTo(length / 3, 9);
    }
    expect(diagnose(mesh).closed).toBe(true);
  });

  test('Supprimer des arêtes retire les faces de part et d’autre ; sans arête, un message', () => {
    const model = editor();
    model.addPrimitive('box');
    model.setMode('model');
    model.setElement('edge');
    expect(model.dissolveEdges()).toBe(false);
    expect(model.message).toContain('Choisissez des arêtes');
    const id = model.selection.active!;
    const mesh = model.activeMesh!;
    const shared = edgesOfFaces(mesh, [mesh.faces[0]!.id])[0]!;
    model.selectElements(id, [], [], false, [shared]);
    expect(model.deleteElements()).toBe(true);
    expect(model.activeMesh!.faces).toHaveLength(4);
    expect(model.edges).toEqual([]);
  });

  test('Relier deux sommets coupe la face ; deux sommets voisins : refus', () => {
    const model = editor();
    model.addPrimitive('box');
    model.setMode('model');
    model.setElement('vertex');
    const id = model.selection.active!;
    const face = model.activeMesh!.faces[0]!;
    const count = model.activeMesh!.faces.length;
    model.selectElements(id, [], [face.verts[0]!, face.verts[1]!]);
    expect(model.connectVertices()).toBe(false);
    model.selectElements(id, [], [face.verts[0]!, face.verts[2]!]);
    expect(model.connectVertices()).toBe(true);
    expect(model.activeMesh!.faces).toHaveLength(count + 1);
    expect(diagnose(model.activeMesh!).closed).toBe(true);
  });

  test('Relier en Symétrie X : l’image de l’arête est faite de l’autre côté, en une étape ; sa propre image : une seule', () => {
    const model = editor();
    model.addPrimitive('plane', { w: 2, d: 1, cx: 2, cz: 1 });
    model.setMode('model');
    model.setElement('vertex');
    model.setModelMirror(true);
    const id = model.selection.active!;
    const mesh = model.activeMesh!;
    const at = (x: number, z: number) => mesh.positions.findIndex((_, i) => i % 3 === 0 && Math.abs(mesh.positions[i]! - x) < 1e-6 && Math.abs(mesh.positions[i + 2]! - z) < 1e-6) / 3;
    const faces = mesh.faces.length;
    // A diagonal of the +X quad: its image, in the −X quad, is joined too.
    model.selectElements(id, [], [at(0, -0.5), at(1, 0.5)]);
    expect(model.connectVertices()).toBe(true);
    expect(model.activeMesh!.faces).toHaveLength(faces + 2);
    expect(model.message).toContain('les deux images reliées');
    // The point on X = 0 is its own image: chosen once (three points, no double).
    expect(model.selection.vertices).toHaveLength(3);
    expect(new Set(model.selection.vertices).size).toBe(3);
    model.undo();
    expect(model.activeMesh!.faces).toHaveLength(faces);
    // Without Symétrie X: one face cut.
    model.setModelMirror(false);
    model.selectElements(id, [], [at(0, -0.5), at(1, 0.5)]);
    expect(model.connectVertices()).toBe(true);
    expect(model.activeMesh!.faces).toHaveLength(faces + 1);
    model.undo();
    // One quad across X = 0 (no division): a diagonal's image is the other diagonal, which the
    // first cut has crossed: one side only, and the message says so.
    const single = editor();
    single.addPrimitive('plane', { w: 2, d: 1, cx: 1, cz: 1 });
    single.setMode('model');
    single.setElement('vertex');
    single.setModelMirror(true);
    const plate = single.activeMesh!;
    const corner = (x: number, z: number) => plate.positions.findIndex((_, i) => i % 3 === 0 && Math.abs(plate.positions[i]! - x) < 1e-6 && Math.abs(plate.positions[i + 2]! - z) < 1e-6) / 3;
    single.selectElements(single.selection.active!, [], [corner(-1, -0.5), corner(1, 0.5)]);
    expect(single.connectVertices()).toBe(true);
    expect(single.activeMesh!.faces).toHaveLength(plate.faces.length + 1);
    expect(single.message).toContain('pas d’image à relier');
  });

  test('Biseau en mode Point : les coins choisis coupés en une étape, les nouveaux points choisis, Ctrl + Z', () => {
    const model = editor();
    model.addPrimitive('box');
    model.setMode('model');
    model.setElement('vertex');
    const id = model.selection.active!;
    const before = model.activeMesh!;
    expect(model.bevel(0.02)).toBe(false);
    expect(model.message).toMatch(/Choisissez des points/);
    model.selectElements(id, [], [0, 1]);
    // Segments are for edges: a point bevel stays flat.
    expect(model.bevel(0.05, 4)).toBe(true);
    expect(model.message).toMatch(/2 point\(s\) coupé\(s\), 2 face\(s\)/);
    expect(model.activeMesh!.faces).toHaveLength(8);
    expect(diagnose(model.activeMesh!).closed).toBe(true);
    expect(model.selection.vertices).toHaveLength(6);
    expect(model.bevel(5)).toBe(false);
    expect(model.message).toMatch(/trop large/);
    model.undo();
    expect(model.activeMesh).toBe(before);
  });

  test('le gizmo déplace les sommets des arêtes choisies', () => {
    const model = cylinder();
    const id = model.selection.active!;
    const key = side(model);
    model.selectElements(id, [], [], false, [key]);
    const target = model.transformTarget();
    expect(target).toMatchObject({ kind: 'elements', node: id });
    expect(target!.kind === 'elements' && target!.verts.sort()).toEqual([...edgeEnds(key)].sort());
    expect(model.moveSelection([0.1, 0, 0])).toBe(true);
    const [a] = edgeEnds(key);
    expect(model.activeMesh!.positions[a * 3]).not.toBe(0);
  });
  test('Couteau en Symétrie X : le trait refait de l’autre côté (segment et faces choisies compris) ; un trait qui est sa propre image, une fois', () => {
    const model = editor();
    model.addPrimitive('box');
    model.setMode('model');
    model.setElement('edge');
    model.setModelMirror(true);
    const before = model.activeMesh!;
    const top = Math.max(...before.faces.flatMap(face => face.verts.map(v => vertex(before, v)[1])));
    const xs = () => [...new Set(model.activeMesh!.faces.flatMap(face => face.verts).map(v => Math.round(vertex(model.activeMesh!, v)[0] * 1000) / 1000))].sort((p, q) => p - q);
    // x = 0.1, and its image x = −0.1: 8 new edges, 14 faces, closed, one step.
    expect(model.knife({ point: [0.1, 0, 0], normal: [1, 0, 0] })).toBe(true);
    expect(model.edges).toHaveLength(8);
    expect(model.activeMesh!.faces).toHaveLength(14);
    expect(xs()).toEqual([-0.2, -0.1, 0.1, 0.2]);
    expect(diagnose(model.activeMesh!).closed).toBe(true);
    expect(model.message).toContain('refait de l’autre côté');
    model.undo();
    expect(model.activeMesh).toEqual(before);
    // The drawn part (the top only) is mirrored with the plane.
    model.setElement('vertex');
    expect(model.knife({ point: [0.1, 0, 0], normal: [1, 0, 0] }, point => point[1] > top - 0.01 && point[0] > 0)).toBe(true);
    expect(model.selection.vertices).toHaveLength(4);
    expect(model.activeMesh!.faces).toHaveLength(8);
    model.undo();
    // x = 0 is its own image: cut once.
    model.setElement('edge');
    expect(model.knife({ point: [0, 0, 0], normal: [1, 0, 0] })).toBe(true);
    expect(model.activeMesh!.faces).toHaveLength(10);
    expect(model.message).toContain('rien de plus à couper');
    model.undo();
    // Face mode: the +X half of the lid chosen… the lid crosses the plane, so its image is itself.
    model.setElement('face');
    const lid = before.faces.find(face => face.verts.every(v => vertex(before, v)[1] > top - 1e-9))!;
    model.selectElements(model.selection.active!, [lid.id], []);
    expect(model.knife({ point: [0.1, 0, 0], normal: [1, 0, 0] }), model.message).toBe(true);
    expect(model.selection.faces).toHaveLength(3);
    expect(model.activeMesh!.faces).toHaveLength(8);
  });

  test('Couteau : une étape, les nouvelles arêtes choisies, les faces choisies seulement en mode Face, un trait qui ne traverse rien refusé', () => {
    const model = editor();
    model.addPrimitive('box');
    model.setMode('model');
    model.setElement('edge');
    const before = model.activeMesh!;
    const top = Math.max(...before.faces.flatMap(face => face.verts.map(v => vertex(before, v)[1])));
    expect(model.knife({ point: [0.1, 0, 0], normal: [1, 0, 0] })).toBe(true);
    expect(model.edges).toHaveLength(4);
    expect(model.activeMesh!.faces).toHaveLength(10);
    expect(diagnose(model.activeMesh!).closed).toBe(true);
    expect(model.message).toMatch(/Couteau : 4 arête/);
    model.undo();
    expect(model.activeMesh).toEqual(before);
    // The drawn line reaches the top only.
    model.setElement('vertex');
    expect(model.knife({ point: [0.1, 0, 0], normal: [1, 0, 0] }, point => point[1] > top - 0.01), model.message).toBe(true);
    expect(model.selection.vertices).toHaveLength(2);
    expect(model.activeMesh!.faces).toHaveLength(7);
    model.undo();
    // Face mode: the chosen face only; the result chooses its two pieces.
    model.setElement('face');
    const lid = before.faces.find(face => face.verts.every(v => vertex(before, v)[1] > top - 1e-9))!;
    model.selectElements(model.selection.active!, [lid.id], []);
    expect(model.knife({ point: [0, 0, 0], normal: [1, 0, 0] }), model.message).toBe(true);
    expect(model.selection.faces).toHaveLength(2);
    expect(model.activeMesh!.faces).toHaveLength(7);
    // Nothing crossed: refused, nothing changes.
    const now = model.asset;
    expect(model.knife({ point: [5, 0, 0], normal: [1, 0, 0] })).toBe(false);
    expect(model.asset).toBe(now);
    expect(model.message).toMatch(/ne traverse aucune des faces choisies/);
  });
  test('Couteau en ligne brisée : chaque trait à la suite, une étape ; un trait qui ne traverse rien passé ; aucun : refusé ; faces choisies et leurs morceaux', () => {
    const model = editor();
    model.addPrimitive('box');
    model.setMode('model');
    model.setElement('edge');
    const before = model.activeMesh!;
    const top = Math.max(...before.faces.flatMap(face => face.verts.map(v => vertex(before, v)[1])));
    const onTop = (point: readonly number[]) => point[1]! > top - 0.01;
    // An L on the lid: across X, then across Z — the second splits the first's edge in two.
    expect(model.knifePath([
      { plane: { point: [0.05, 0, 0], normal: [1, 0, 0] }, keep: onTop },
      { plane: { point: [0, 0, 0.05], normal: [0, 0, 1] }, keep: onTop },
    ]), model.message).toBe(true);
    expect(model.message).toMatch(/en 2 trait\(s\) sur 2/);
    expect(diagnose(model.activeMesh!).closed).toBe(true);
    expect(model.activeMesh!.faces.filter(face => face.verts.every(v => vertex(model.activeMesh!, v)[1] > top - 1e-9))).toHaveLength(4);
    // Every chosen edge exists in the result.
    const present = new Set(allEdges(model.activeMesh!));
    expect(model.edges.length).toBeGreaterThanOrEqual(3);
    expect(model.edges.every(key => present.has(key))).toBe(true);
    expect(model.undoLabel).toBe('Couteau');
    model.undo();
    expect(model.activeMesh).toEqual(before);
    // One segment crossing nothing is passed.
    expect(model.knifePath([
      { plane: { point: [5, 0, 0], normal: [1, 0, 0] } },
      { plane: { point: [0.05, 0, 0], normal: [1, 0, 0] } },
    ])).toBe(true);
    expect(model.message).toMatch(/4 arête\(s\) ajoutée\(s\) en 1 trait\(s\) sur 2/);
    model.undo();
    // None: refused, nothing written.
    const now = model.asset;
    expect(model.knifePath([{ plane: { point: [5, 0, 0], normal: [1, 0, 0] } }, { plane: { point: [0, 9, 0], normal: [0, 1, 0] } }])).toBe(false);
    expect(model.asset).toBe(now);
    // Face mode: the chosen lid only, cut in four; the selection is the lid and its pieces.
    model.setElement('face');
    const lid = before.faces.find(face => face.verts.every(v => vertex(before, v)[1] > top - 1e-9))!;
    model.selectElements(model.selection.active!, [lid.id], []);
    expect(model.knifePath([
      { plane: { point: [0, 0, 0], normal: [1, 0, 0] } },
      { plane: { point: [0, 0, 0], normal: [0, 0, 1] } },
    ]), model.message).toBe(true);
    expect(model.selection.faces).toHaveLength(4);
    expect(model.activeMesh!.faces).toHaveLength(9);
    expect(diagnose(model.activeMesh!).closed).toBe(true);
  });
  test('Inverser, Agrandir, Réduire : sur les points, arêtes ou faces du mode ; rien à agrandir sans choix ; inverser en Assemblage', () => {
    const model = editor();
    model.addPrimitive('box');
    model.setMode('model');
    model.setElement('face');
    const id = model.selection.active!;
    const first = model.activeMesh!.faces[0]!.id;
    model.growSelection();
    expect(model.message).toMatch(/Choisissez d’abord/);
    model.selectElements(id, [first], []);
    model.invertSelection();
    expect(model.selection.faces).toHaveLength(5);
    expect(model.selection.faces).not.toContain(first);
    model.selectElements(id, [first], []);
    // A face of a cube shares a corner with four others: five; shrunk, back to the first (the only
    // one sharing no corner with the unchosen opposite face).
    model.growSelection();
    expect(model.selection.faces).toHaveLength(5);
    model.growSelection(false);
    expect(model.selection.faces).toEqual([first]);
    model.setElement('edge');
    model.selectElements(id, [], [], false, [allEdges(model.activeMesh!)[0]!]);
    model.growSelection();
    expect(model.edges).toHaveLength(5);
    // Nothing changes in the document: choosing is not editing.
    expect(model.undoLabel).toBe('Ajouter Cube');
    // Assemblage: the other top elements.
    model.addPrimitive('cylinder');
    model.setMode('assemble');
    const cylinder = model.selection.nodes[0]!;
    model.invertSelection();
    expect(model.selection.nodes).toEqual([id]);
    expect(model.selection.nodes).not.toContain(cylinder);
  });
});
