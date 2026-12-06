import { describe, expect, test } from 'vitest';
import { MeshEditorModel } from '../src/apps/mesh-editor/model';
import { allowedColors, levelPalette, signalOf, SIGNAL_SWATCHES } from '../src/content/mesh-palette';
import { industrialPalette } from '../src/content/mesh-asset';
import { colorDistance, colorRegion, snapColors } from '../src/geometry/operations';
import { plane } from '../src/geometry/primitives';
import type { Room } from '../src/content/room';

/** Palette du niveau and paint tools of the Meshs atelier (docs/49 § 7.5). */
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
