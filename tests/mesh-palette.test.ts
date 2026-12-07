import { describe, expect, test } from 'vitest';
import { MeshEditorModel } from '../src/apps/mesh-editor/model';
import { allowedColors, levelPalette, signalOf, SIGNAL_SWATCHES } from '../src/content/mesh-palette';
import { industrialPalette } from '../src/content/mesh-asset';
import { colorDistance, colorRegion, replaceColor, snapColors } from '../src/geometry/operations';
import { plane } from '../src/geometry/primitives';
import type { Room } from '../src/content/room';

/** Palette du niveau and paint tools of the Meshs atelier (docs/53 § 7.5). */
type Entity = Room['entities'][number];
const entity = (id: string, color: string, extra: Partial<Entity> = {}): Entity => ({ id, label: id, position: [0, 0, 0], size: [1, 1, 1], color, solid: true, ...extra });

function editor() {
  let n = 0;
  let clock = 0;
  return new MeshEditorModel({ newId: () => `ast-${(++n).toString(16).padStart(16, '0')}`, now: () => '2026-12-06T00:00:00.000Z', clock: () => (clock += 100) });
}

describe('palette du niveau', () => {
  test('les couleurs de la salle, les plus utilisées d’abord, nuances proches réunies, signaux à part', () => {
    const room = {
      entities: [
        entity('a', '#556677'), entity('b', '#556677'), entity('c', '#556678'),
        entity('d', '#aa3300', { surface: { material: 'concrete', tint: '#203040' } }),
        // A green indicator: the signal colour « Validé », never a level swatch.
        entity('e', '#5df08f'),
      ],
    };
    const palette = levelPalette(room);
    expect(palette.level.map(item => item.color)).toEqual([0x556677, 0x203040, 0xaa3300]);
    expect(palette.level[0]!.uses).toBe(3);
    expect(palette.signals).toHaveLength(4);
    expect(palette.industrial).toHaveLength(industrialPalette.length);
    expect(allowedColors(palette)).not.toContain(0x5df08f);
  });

  test('au plus douze couleurs ; une salle vide n’en a aucune', () => {
    const entities = Array.from({ length: 30 }, (_, i) => entity(`e${i}`, `#${(i * 0x080808 + 0x101010).toString(16).padStart(6, '0')}`));
    expect(levelPalette({ entities }).level.length).toBeLessThanOrEqual(12);
    expect(levelPalette(undefined).level).toEqual([]);
  });

  test('une couleur proche d’un signal est lue comme ce signal', () => {
    expect(signalOf(0xff5e5e)?.label).toContain('Défaut');
    expect(signalOf(0x6c7a83)).toBeUndefined();
    expect(SIGNAL_SWATCHES.map(item => item.color)).toContain(0x7fe8ff);
    expect(colorDistance(0x000000, 0xffffff)).toBeGreaterThan(700);
  });
});

describe('outils de peinture', () => {
  test('Remplir suit les faces de même couleur reliées par une arête', () => {
    const grid = plane(1, 1, 3, 1);
    const [a, b, c] = grid.faces;
    const mesh = { ...grid, faces: [{ ...a!, color: 0xff0000 }, { ...b!, color: 0xff0000 }, { ...c!, color: 0x00ff00 }] };
    expect(colorRegion(mesh, a!.id, () => 0).sort()).toEqual([a!.id, b!.id].sort());
    expect(colorRegion(mesh, c!.id, () => 0)).toEqual([c!.id]);
  });

  test('Ramener à la palette : chaque couleur à la plus proche, celles gardées restent', () => {
    const grid = plane(1, 1, 2, 1);
    const mesh = { ...grid, faces: [{ ...grid.faces[0]!, color: 0xfe0101 }, { ...grid.faces[1]!, color: 0x5df08f }] };
    const result = snapColors(mesh, [0xff0000, 0x0000ff], () => 0, new Set([0x5df08f]));
    expect(result.changed).toBe(1);
    expect(result.mesh.faces.map(face => face.color)).toEqual([0xff0000, 0x5df08f]);
  });

  test('pinceau : une face, un point ou tout l’élément ; un trait = une étape ; repeindre la même couleur ne coûte rien', () => {
    const model = editor();
    model.addPrimitive('box');
    model.setMode('paint');
    const id = model.selection.active!;
    const [first, second] = model.activeMesh!.faces;
    model.color = 0x112233;
    const before = model.historyBytes;
    expect(model.brush(id, first!.id, undefined, 'stroke-1')).toBe(true);
    expect(model.brush(id, second!.id, undefined, 'stroke-1')).toBe(true);
    model.seal();
    const painted = model.activeMesh!.faces.filter(face => face.color === 0x112233);
    expect(painted).toHaveLength(2);
    // Painting the same face again: no new document.
    const asset = model.asset;
    model.brush(id, first!.id, undefined, 'stroke-2');
    expect(model.asset).toBe(asset);
    // One undo removes the whole stroke.
    model.undo();
    expect(model.activeMesh!.faces.filter(face => face.color === 0x112233)).toHaveLength(0);
    expect(model.historyBytes).toBeGreaterThanOrEqual(before);
    // A point: the corners round it.
    model.setElement('vertex');
    const v = first!.verts[0]!;
    model.brush(id, first!.id, v, 'stroke-3');
    const touched = model.activeMesh!.faces.filter(face => face.verts.includes(v));
    expect(touched.length).toBeGreaterThan(0);
    for (const face of touched) expect(face.corners![face.verts.indexOf(v)]).toBe(0x112233);
    // Pipette on that point takes the corner's colour.
    model.color = 0;
    model.pick(id, first!.id, v);
    expect(model.color).toBe(0x112233);
    // « Élément »: every face.
    model.setPaintObject(true);
    model.color = 0x445566;
    model.brush(id, first!.id, undefined, 'stroke-4');
    expect(model.activeMesh!.faces.every(face => face.color === 0x445566 && !face.corners)).toBe(true);
  });

  test('Symétrie X : le pinceau peint aussi l’image de l’autre côté de X = 0 — même élément ou autre, faces ou points ; un élément verrouillé reste ; Remplir aussi', () => {
    const model = editor();
    model.addPrimitive('box');
    model.setMode('paint');
    const id = model.selection.active!;
    const mesh = () => model.meshOf(id)!;
    const centreX = (face: { verts: readonly number[] }, of = mesh()) => face.verts.reduce((sum, v) => sum + of.positions[v * 3]!, 0) / face.verts.length;
    const right = mesh().faces.find(face => centreX(face) > 0.1)!;
    const left = mesh().faces.find(face => centreX(face) < -0.1)!;
    model.color = 0x223344;
    // Off: the face touched only.
    model.brush(id, right.id, undefined, 'a');
    model.seal();
    expect(mesh().faces.filter(face => face.color === 0x223344).map(face => face.id)).toEqual([right.id]);
    model.undo();
    // On: its mirror image too, in the same step.
    model.setPaintMirror(true);
    expect(model.brush(id, right.id, undefined, 'b')).toBe(true);
    model.seal();
    expect(mesh().faces.filter(face => face.color === 0x223344).map(face => face.id).sort()).toEqual([right.id, left.id].sort());
    model.undo();
    expect(mesh().faces.some(face => face.color === 0x223344)).toBe(false);
    // A face on the plane (top) is its own image: painted once.
    const top = mesh().faces.find(face => Math.abs(centreX(face)) < 1e-9 && face.verts.every(v => mesh().positions[v * 3 + 1]! > 0.1))!;
    model.brush(id, top.id, undefined, 'c');
    expect(mesh().faces.filter(face => face.color === 0x223344)).toHaveLength(1);
    model.undo();
    // Points: the corner and its image.
    model.setElement('vertex');
    const corner = right.verts[0]!;
    const p = [0, 1, 2].map(k => mesh().positions[corner * 3 + k]!);
    const image = [...new Set(mesh().faces.flatMap(face => face.verts))].find(v => Math.abs(mesh().positions[v * 3]! + p[0]!) < 1e-9 && Math.abs(mesh().positions[v * 3 + 1]! - p[1]!) < 1e-9 && Math.abs(mesh().positions[v * 3 + 2]! - p[2]!) < 1e-9)!;
    model.brush(id, right.id, corner, 'd');
    for (const v of [corner, image]) for (const face of mesh().faces.filter(item => item.verts.includes(v))) expect(face.corners![face.verts.indexOf(v)]).toBe(0x223344);
    model.undo();
    model.setElement('face');
    // Another element: a copy moved to x = 0.6, the box moved to x = −0.6 — painting one paints the other.
    model.setMode('assemble');
    model.select([id]);
    model.duplicate(false);
    const other = model.selection.active!;
    // « Dupliquer » offsets the copy by 0.1 in X and Z: brought to x = 0.6, z = 0.
    model.moveNodes([0.5, 0, -0.1]);
    model.select([id]);
    model.moveNodes([-0.6, 0, 0]);
    model.setMode('paint');
    const otherMesh = () => model.meshOf(other)!;
    // The box's left face (x = −0.8) mirrors the copy's right face (x = 0.8).
    model.brush(id, left.id, undefined, 'e');
    model.seal();
    expect(otherMesh().faces.filter(face => face.color === 0x223344).map(face => centreX(face, otherMesh()))).toEqual([0.2]);
    expect(model.undoLabel).toBe('Pinceau');
    model.undo();
    // Locked on the other side: this side is painted, no error.
    model.setLocked(other, true);
    expect(model.brush(id, left.id, undefined, 'f')).toBe(true);
    expect(mesh().faces.find(face => face.id === left.id)!.color).toBe(0x223344);
    expect(otherMesh().faces.some(face => face.color === 0x223344)).toBe(false);
    model.undo();
    model.setLocked(other, false);
    // « Remplir »: the region and its image (here: the whole box, and the whole copy).
    model.color = 0x556677;
    expect(model.fillAt(id, left.id)).toBe(true);
    expect(mesh().faces.every(face => face.color === 0x556677)).toBe(true);
    expect(otherMesh().faces.every(face => face.color === 0x556677)).toBe(true);
  });

  test('palette du niveau seulement : la couleur est ramenée à la plus proche ; un signal est accepté avec un avertissement', () => {
    const model = editor();
    model.setPalette(levelPalette({ entities: [entity('a', '#336699')] }));
    model.setPaletteOnly(true);
    model.setColor(0x3366a0);
    expect(model.color).toBe(0x336699);
    expect(model.message).toContain('ramenée');
    model.setColor(0xff5d5d);
    expect(model.color).toBe(0xff5d5d);
    expect(model.message).toContain('réservée aux témoins');
  });

  test('hors palette : compté, puis ramené en une étape', () => {
    const model = editor();
    model.addPrimitive('box');
    model.setPalette(levelPalette({ entities: [entity('a', '#336699')] }));
    model.color = 0x3366a0;
    model.paint('object');
    expect(model.offPalette()).toBe(6);
    expect(model.snapToPalette()).toBe(true);
    expect(model.offPalette()).toBe(0);
    expect(model.activeMesh!.faces.every(face => face.color === 0x336699)).toBe(true);
    model.undo();
    expect(model.offPalette()).toBe(6);
  });

  test('Remplacer : une couleur devient celle du pinceau partout (faces, coins, autres éléments), pas sur un élément verrouillé ; une étape', () => {
    const quad = plane(1, 1, 2, 1, 0xff0000);
    // A face of the material's colour (no own colour) counts with the material's.
    const mixed = { ...quad, faces: [{ ...quad.faces[0]!, corners: [0xff0000, 0x00ff00, 0x00ff00, 0xff0000] }, { ...quad.faces[1]!, color: undefined }] };
    const result = replaceColor(mixed, 0xff0000, 0x0000ff, () => 0xff0000);
    expect(result.changed).toBe(2);
    expect(result.mesh.faces[0]!.color).toBe(0x0000ff);
    expect(result.mesh.faces[0]!.corners).toEqual([0x0000ff, 0x00ff00, 0x00ff00, 0x0000ff]);
    expect(result.mesh.faces[1]!.color).toBe(0x0000ff);
    expect(replaceColor(mixed, 0x123456, 0x0000ff, () => 0xff0000).mesh).toBe(mixed);

    const model = editor();
    model.color = 0xaa0000;
    model.addPrimitive('box');
    const box = model.selection.active!;
    model.addPrimitive('cylinder');
    const cylinder = model.selection.active!;
    model.addPrimitive('cone');
    const cone = model.selection.active!;
    model.setLocked(cone, true);
    model.select([box]);
    model.setMode('paint');
    // Nothing chosen: refused with how to do it.
    expect(model.replaceColor()).toBe(false);
    expect(model.message).toMatch(/choisissez une face/);
    model.selectElements(box, [model.activeMesh!.faces[0]!.id], []);
    model.color = 0x00aa00;
    expect(model.replaceColor()).toBe(true);
    const colors = (id: string) => new Set(model.meshOf(id)!.faces.map(face => face.color));
    expect(colors(box)).toEqual(new Set([0x00aa00]));
    expect(colors(cylinder)).toEqual(new Set([0x00aa00]));
    expect(colors(cone)).toEqual(new Set([0xaa0000]));
    expect(model.message).toMatch(/1 élément\(s\) verrouillé/);
    expect(model.undoLabel).toBe('Remplacer une couleur');
    // Same colour as the brush: refused, nothing written.
    expect(model.replaceColor()).toBe(false);
    model.undo();
    expect(colors(cylinder)).toEqual(new Set([0xaa0000]));
  });

  test('Remplir dans le modèle : la région, une étape', () => {
    const model = editor();
    model.addPrimitive('box');
    const id = model.selection.active!;
    model.color = 0x00ff00;
    model.fillAt(id, model.activeMesh!.faces[0]!.id);
    // The box is one colour: the fill reaches every face.
    expect(model.activeMesh!.faces.every(face => face.color === 0x00ff00)).toBe(true);
  });
});

describe('pinceau à rayon', () => {
  test('les faces dont le centre, ou les points, sont dans le rayon — mesuré dans l’asset, étirement compris ; un trait = une étape', async () => {
    const { newMeshAsset } = await import('../src/content/mesh-asset');
    const { addMeshNode, updateNode } = await import('../src/content/mesh-asset-edit');
    // A floor of 10 × 10 faces of 10 cm, centred on the origin.
    const made = addMeshNode(newMeshAsset('ast-00000000000000d1', 'Sol', '2026-12-06T00:00:00.000Z'), plane(1, 1, 10, 10), 'Sol');
    const model = editor();
    model.open(made.asset);
    const id = made.id;
    model.select([id]);
    model.setMode('paint');
    const centre = model.activeMesh!.faces.find(face => face.verts.some(v => model.activeMesh!.positions[v * 3] === 0 && model.activeMesh!.positions[v * 3 + 2] === 0))!;
    model.color = 0x334455;
    const painted = () => model.activeMesh!.faces.filter(face => face.color === 0x334455).length;
    // No radius: the face touched only.
    model.brush(id, centre.id, undefined, 'a', [0, 0, 0]);
    expect(painted()).toBe(1);
    model.undo();
    // 17 cm: the 4 faces round the point and the 8 next to them (centres at 7 and 16 cm).
    model.setBrushRadius(0.17);
    expect(model.brush(id, centre.id, undefined, 'b', [0, 0, 0])).toBe(true);
    model.seal();
    expect(painted()).toBe(12);
    expect(model.undoLabel).toBe('Pinceau');
    model.undo();
    expect(painted()).toBe(0);
    // Stretched twice along X: in the asset the faces are 20 cm wide; the brush stays round.
    model.open(updateNode(made.asset, id, { scale: [2, 1, 1] }));
    model.select([id]);
    model.setMode('paint');
    model.brush(id, centre.id, undefined, 'c', [0, 0, 0]);
    expect(painted()).toBe(4);
    // Points: every point within the radius — 25 cm here: on x = 0, z from −0.2 to 0.2 (5); on x = ±0.2, z from −0.1 to 0.1 (2 × 3).
    model.setElement('vertex');
    model.color = 0x998877;
    const v = centre.verts.find(index => model.activeMesh!.positions[index * 3] === 0 && model.activeMesh!.positions[index * 3 + 2] === 0)!;
    model.setBrushRadius(0.25);
    model.brush(id, centre.id, v, 'd', [0, 0, 0]);
    const reached = new Set<number>();
    for (const face of model.activeMesh!.faces) face.verts.forEach((index, k) => { if (face.corners?.[k] === 0x998877) reached.add(index); });
    expect(reached.size).toBe(11);
    // The radius is bounded: 0 to 1 m.
    model.setBrushRadius(5);
    expect(model.brushRadius).toBe(1);
    model.setBrushRadius(-1);
    expect(model.brushRadius).toBe(0);
  });
});
