import { describe, expect, test } from 'vitest';
import { MeshEditorModel } from '../src/apps/mesh-editor/model';
import { pictureNeeds } from '../src/content/mesh-asset-pictures';
import { edgeFaces, vertex, type EditableMesh } from '../src/geometry/mesh';
import { setMaterial } from '../src/geometry/operations';
import { buildPrimitive, primitives, type PrimitiveId } from '../src/geometry/primitives';
import { changeSeams, fillPieces, openEdges, packPieces, turnPieces, unwrapFaces, uvBox, uvPieces, uvStretch } from '../src/geometry/unwrap';

/** Coutures et dépliage (docs/181). */
const ids = (mesh: EditableMesh) => mesh.faces.map(face => face.id);
const unwrap = (mesh: EditableMesh) => unwrapFaces(mesh, ids(mesh));
const flatArea = (uvs: readonly number[]) => {
  let sum = 0;
  for (let i = 0; i < uvs.length; i += 2) {
    const j = (i + 2) % uvs.length;
    sum += uvs[i]! * uvs[j + 1]! - uvs[j]! * uvs[i + 1]!;
  }
  return sum / 2;
};
const sideOf = (mesh: EditableMesh) => mesh.faces.filter(face => face.verts.length === 4).map(face => face.id);

describe('unwrapFaces', () => {
  test.each(Object.keys(primitives) as PrimitiveId[])('%s : tout est déplié, à l’endroit, dans l’image, presque sans étirement', id => {
    const mesh = unwrap(buildPrimitive(id));
    expect(mesh.faces.every(face => face.uvs?.length === face.verts.length * 2)).toBe(true);
    // Counter-clockwise like the face seen from outside: an image never reads backwards.
    expect(Math.min(...mesh.faces.map(face => flatArea(face.uvs!)))).toBeGreaterThan(-1e-6);
    const box = uvBox(mesh, ids(mesh))!;
    expect(Math.min(box.u0, box.v0)).toBeGreaterThan(-1e-5);
    expect(Math.max(box.u1, box.v1)).toBeLessThan(1 + 1e-5);
    expect(uvStretch(mesh, ids(mesh))).toBeLessThan(12);
  });

  test('les morceaux ne se touchent pas et gardent la même échelle', () => {
    const mesh = unwrap(buildPrimitive('box', { w: 0.6, h: 0.3, d: 0.2 }));
    const boxes = uvPieces(mesh).map(piece => uvBox(mesh, piece)!);
    expect(boxes).toHaveLength(6);
    boxes.forEach((a, i) => boxes.slice(i + 1).forEach(b => expect(a.u1 < b.u0 || b.u1 < a.u0 || a.v1 < b.v0 || b.v1 < a.v0).toBe(true)));
    const areas = boxes.map(box => (box.u1 - box.u0) * (box.v1 - box.v0)).sort((a, b) => a - b);
    // 0.06, 0.12 and 0.18 m², twice each.
    expect(areas[2]! / areas[0]!).toBeCloseTo(2, 2);
    expect(areas[4]! / areas[0]!).toBeCloseTo(3, 2);
  });

  test('un cylindre : le tour en une bande droite, ouverte à l’arrière, et deux disques', () => {
    const mesh = unwrap(buildPrimitive('cylinder'));
    expect(uvPieces(mesh).map(piece => piece.length).sort((a, b) => a - b)).toEqual([1, 1, 12]);
    const side = sideOf(mesh);
    const box = uvBox(mesh, side)!;
    // Perimeter of the 12-sided outline over the height.
    expect((box.u1 - box.u0) / (box.v1 - box.v0)).toBeCloseTo(12 * 2 * 0.2 * Math.sin(Math.PI / 12) / 0.4, 3);
    const seam = [...openEdges(mesh)].filter(key => (edgeFaces(mesh).get(key) ?? []).every(face => side.includes(mesh.faces[face]!.id)));
    expect(seam).toHaveLength(1);
    const z = (key: number) => vertex(mesh, Math.floor(key / 67108864))[2];
    expect(z(seam[0]!)).toBeCloseTo(Math.min(...Array.from({ length: mesh.positions.length / 3 }, (_, v) => vertex(mesh, v)[2])), 5);
  });

  test('un cône s’ouvre le long d’une arête, le haut de l’objet reste en haut de l’image', () => {
    const cone = unwrap(buildPrimitive('cone'));
    expect(uvPieces(cone)).toHaveLength(2);
    expect(uvStretch(cone, ids(cone))).toBe(0);
    const box = unwrap(buildPrimitive('box'));
    for (const face of box.faces) {
      const heights = face.verts.map(v => vertex(box, v)[1]);
      if (Math.max(...heights) - Math.min(...heights) < 0.1) continue;
      const middle = (Math.max(...heights) + Math.min(...heights)) / 2;
      const top = face.verts.flatMap((p, i) => (vertex(box, p)[1] > middle ? [face.uvs![i * 2 + 1]!] : []));
      const low = face.verts.flatMap((p, i) => (vertex(box, p)[1] < middle ? [face.uvs![i * 2 + 1]!] : []));
      expect(Math.min(...top)).toBeGreaterThan(Math.max(...low));
    }
  });

  test('l’image d’une zone n’est pas déformée quand elle n’est pas carrée', () => {
    const mesh = buildPrimitive('box');
    const wide = unwrapFaces(mesh, ids(mesh), undefined, () => 2);
    expect(uvStretch(wide, ids(wide), () => 2)).toBe(0);
    expect(uvStretch(wide, ids(wide))).toBeGreaterThan(90);
    expect(uvBox(wide, ids(wide))!.u1).toBeLessThanOrEqual(1.00001);
  });

  test('même mesh, même résultat ; un mesh de 768 faces reste vif', () => {
    const mesh = buildPrimitive('sphere', { r: 0.2, n: 32, rings: 24 });
    const start = performance.now();
    const made = unwrap(mesh);
    expect(performance.now() - start).toBeLessThan(8000);
    expect(unwrap(buildPrimitive('cylinder'))).toEqual(unwrap(buildPrimitive('cylinder')));
    expect(uvPieces(made).length).toBeLessThan(12);
  });

  test('chaque zone a sa propre image', () => {
    const mesh = buildPrimitive('cylinder');
    const zoned = unwrap(setMaterial(mesh, sideOf(mesh), 1));
    const side = uvBox(zoned, sideOf(zoned))!;
    expect(side.u1 - side.u0).toBeCloseTo(1, 4);
    expect(uvBox(zoned, ids(zoned).filter(id => !sideOf(zoned).includes(id)))!.v1).toBeGreaterThan(0.7);
  });
});

describe('coutures', () => {
  test('recoller les arêtes d’un cube une à une donne une croix, sans étirement', () => {
    let mesh = unwrap(buildPrimitive('box'));
    for (const key of [...openEdges(mesh)]) mesh = changeSeams(mesh, [key], false);
    expect(uvPieces(mesh)).toHaveLength(1);
    expect(openEdges(mesh).size).toBe(7);
    expect(uvStretch(mesh, ids(mesh))).toBe(0);
  });

  test('couper arête par arête : une fente seule attend la suivante, puis le morceau se détache', () => {
    let mesh = unwrap(buildPrimitive('plane', { w: 1, d: 1, cx: 4, cz: 2 }));
    expect(uvPieces(mesh)).toHaveLength(1);
    // The two edges of the line x = 0.
    const line = [...edgeFaces(mesh)].filter(([key, pair]) => pair.length === 2 && [Math.floor(key / 67108864), key % 67108864].every(v => Math.abs(vertex(mesh, v)[0]) < 1e-9)).map(([key]) => key);
    expect(line).toHaveLength(2);
    mesh = changeSeams(mesh, [line[0]!], true);
    expect(uvPieces(mesh)).toHaveLength(1);
    mesh = changeSeams(mesh, [line[1]!], true);
    expect(uvPieces(mesh)).toHaveLength(2);
    expect(uvPieces(changeSeams(mesh, line, false))).toHaveLength(1);
  });

  test('les autres morceaux gardent leur dépliage', () => {
    const mesh = unwrap(buildPrimitive('box'));
    const key = [...openEdges(mesh)][0]!;
    const joined = changeSeams(mesh, [key], false);
    expect(uvPieces(joined)).toHaveLength(5);
    expect(uvPieces(joined).filter(piece => piece.length === 1)).toHaveLength(4);
  });
});

describe('ranger, tourner, remplir', () => {
  test('« Toute l’image » : chaque morceau la montre entière ; « Ranger » les remet côte à côte', () => {
    const full = fillPieces(unwrap(buildPrimitive('box')), [0, 1, 2, 3, 4, 5]);
    for (const face of full.faces) expect(uvBox(full, [face.id])).toEqual({ u0: 0, v0: 0, u1: 1, v1: 1 });
    const packed = packPieces(full, ids(full));
    expect(uvPieces(packed)).toHaveLength(6);
  });

  test('quatre quarts de tour, ou deux miroirs, ramènent au départ', () => {
    const mesh = unwrap(buildPrimitive('cylinder'));
    const close = (made: EditableMesh) => made.faces.forEach((face, i) => face.uvs!.forEach((value, k) => expect(value).toBeCloseTo(mesh.faces[i]!.uvs![k]!, 4)));
    let turned = mesh;
    for (let i = 0; i < 4; i++) turned = turnPieces(turned, ids(mesh), 'turn', () => 1.5);
    close(turned);
    close(turnPieces(turnPieces(mesh, ids(mesh), 'mirror'), ids(mesh), 'mirror'));
  });
});

describe('dans l’atelier', () => {
  const start = (id: PrimitiveId = 'box') => {
    const model = new MeshEditorModel({ newId: () => 'ast-00000000000000a1', now: () => '2026-12-24T00:00:00.000Z' });
    model.addPrimitive(id);
    model.setMode('paint');
    return model;
  };

  test('l’option ouverte choisit des arêtes ; fermée ou quittée, plus aucune', () => {
    const model = start();
    model.setUvOpen(true);
    expect(model.element).toBe('edge');
    expect(model.shownSeams()?.size).toBe(0);
    expect(model.cutSeams(true)).toBe(false);
    expect(model.unwrap()).toBe(true);
    expect(model.message).toBe('Déplié : 6 morceaux, étirement 0 %.');
    expect(model.shownSeams()?.size).toBe(12);
    model.selectElements(model.selection.active!, [], [], false, [[...model.shownSeams()!][0]!]);
    expect(model.cutSeams(false)).toBe(true);
    expect(model.uvSummary()?.pieces).toBe(5);
    model.undo();
    expect(model.uvSummary()?.pieces).toBe(6);
    model.setMode('model');
    expect(model.uvOpen).toBe(false);
    model.setMode('paint');
    model.setUvOpen(true);
    model.setUvOpen(false);
    expect(model.element).toBe('face');
    expect(model.shownSeams()).toBeUndefined();
  });

  test('recoller ce qui ne tient pas à plat le dit', () => {
    const model = start();
    model.setUvOpen(true);
    model.unwrap();
    model.selectElements(model.selection.active!, [], [], false, [...model.shownSeams()!]);
    model.cutSeams(false);
    expect(model.message).toContain('7 arêtes restent ouvertes');
  });

  test('un glisser dans « Dépliage » est une seule étape, et ne bouge que le morceau', () => {
    const model = start();
    model.unwrap();
    const before = model.activeMesh!;
    for (let i = 0; i < 5; i++) model.dragUv([0], { du: 0.01 }, 'drag');
    model.seal();
    expect(uvBox(model.activeMesh!, [0])!.u0).toBeCloseTo(uvBox(before, [0])!.u0 + 0.05, 5);
    expect(uvBox(model.activeMesh!, [1])).toEqual(uvBox(before, [1]));
    model.undo();
    expect(uvBox(model.activeMesh!, [0])).toEqual(uvBox(before, [0]));
  });

  test('une image sur une zone sans UV est posée tout de suite ; des UV déjà là ne changent pas', () => {
    const model = start();
    model.setPicture(0, { kind: 'text', text: 'Fragile', ink: 0 });
    const mesh = model.activeMesh!;
    for (const face of mesh.faces) expect(uvBox(mesh, [face.id])).toEqual({ u0: 0, v0: 0, u1: 1, v1: 1 });
    // 0.4 m at 256 px per metre.
    expect([...pictureNeeds(model.asset).values()][0]!.width).toBe(102);
    model.setPicture(0, undefined);
    model.setPicture(0, { kind: 'text', text: 'Autre', ink: 0 });
    expect(model.activeMesh).toBe(mesh);
  });
});
