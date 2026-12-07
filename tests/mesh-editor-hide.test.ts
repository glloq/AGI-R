import { describe, expect, test } from 'vitest';
import { MeshEditorModel } from '../src/apps/mesh-editor/model';
import { meshOf } from '../src/content/mesh-asset';
import { shownMesh } from '../src/geometry/mesh';

/** « Cacher » des faces dans la vue de Meshs (docs/53 § 5.4 bis): view only, never in the asset. */
function editor() {
  let n = 0;
  let clock = 0;
  return new MeshEditorModel({ newId: () => `ast-${(++n).toString(16).padStart(16, '0')}`, now: () => '2026-12-07T00:00:00.000Z', clock: () => (clock += 100) });
}

function cube() {
  const model = editor();
  model.addPrimitive('box', { w: 1, h: 1, d: 1 });
  const id = model.selection.active!;
  model.setMode('model');
  model.setElement('face');
  const mesh = () => meshOf(model.asset, model.asset.nodes.find(node => node.id === id)!)!;
  return { model, id, mesh };
}

describe('faces cachées dans la vue', () => {
  test('cacher : l’asset et l’historique ne changent pas ; « Tout », « Inverser », « Lié » ne les prennent plus ; tout montrer', () => {
    const { model, id, mesh } = cube();
    const [first, second] = mesh().faces.map(face => face.id);
    model.selectElements(id, [first!, second!], []);
    const asset = model.asset;
    expect(model.hideFaces()).toBe(true);
    // Nothing written: the same document, so no step in the history.
    expect(model.asset).toBe(asset);
    expect(model.hiddenCount()).toBe(2);
    expect(model.selection.faces).toEqual([]);
    expect(model.message).toContain('2 face(s) cachée(s)');
    model.selectAll();
    expect(model.selection.faces).toHaveLength(4);
    expect(model.selection.faces).not.toContain(first);
    model.invertSelection();
    expect(model.selection.faces).toEqual([]);
    model.selectElements(id, [mesh().faces[3]!.id], []);
    model.selectLinked();
    expect(model.selection.faces).toHaveLength(4);
    // Shown again: everything is chosen by « Tout » again.
    expect(model.revealFaces()).toBe(true);
    expect(model.message).toContain('2 face(s) de nouveau');
    expect(model.hiddenCount()).toBe(0);
    model.selectAll();
    expect(model.selection.faces).toHaveLength(6);
    expect(model.revealFaces()).toBe(false);
    expect(model.message).toBe('Aucune face cachée.');
  });

  test('points ou arêtes choisis : les faces qu’ils ferment ; refus sans choix ou en Assemblage', () => {
    const { model, id, mesh } = cube();
    expect(model.hideFaces()).toBe(false);
    expect(model.message).toContain('choisissez d’abord');
    model.setElement('vertex');
    const ys = mesh().positions.filter((_, i) => i % 3 === 1);
    const high = Math.max(...ys);
    const top = mesh().faces.find(face => face.verts.every(v => mesh().positions[v * 3 + 1] === high))!;
    model.selectElements(id, [], [...top.verts]);
    expect(model.hideFaces()).toBe(true);
    expect(model.hiddenFaces.get(id)).toEqual(new Set([top.id]));
    model.setMode('assemble');
    expect(model.hideFaces()).toBe(false);
  });

  test('après une modification : les faces disparues ne comptent plus ; la vue rend le mesh sans elles', () => {
    const { model, id, mesh } = cube();
    const hidden = mesh().faces.slice(0, 2).map(face => face.id);
    model.selectElements(id, hidden, []);
    model.hideFaces();
    expect(shownMesh(mesh(), model.hiddenFaces.get(id)).faces).toHaveLength(4);
    // One hidden face deleted (picked by id, as a command would): it is no longer counted.
    model.selectElements(id, [hidden[0]!], []);
    model.deleteElements();
    expect(model.hiddenCount()).toBe(1);
    // Undone: it is there again, still hidden (the view keeps its choice).
    model.undo();
    expect(model.hiddenCount()).toBe(2);
    expect(model.revealFaces(true)).toBe(true);
    expect(model.hiddenFaces.size).toBe(0);
  });

  test('« Remplir » laisse les faces cachées telles qu’elles sont', () => {
    const { model, id, mesh } = cube();
    const hidden = mesh().faces[0]!.id;
    model.selectElements(id, [hidden], []);
    model.hideFaces();
    model.setMode('paint');
    model.setColor(0x123456);
    expect(model.fillAt(id, mesh().faces[1]!.id)).toBe(true);
    expect(model.message).toContain('5 face(s)');
    expect(mesh().faces.find(face => face.id === hidden)!.color).not.toBe(0x123456);
  });
});

