import { describe, expect, test } from 'vitest';
import { MeshEditorModel } from '../src/apps/mesh-editor/model';
import { applyPiece, pieceAsset } from '../src/apps/mesh-editor/piece-tab';
import { levelObjects } from '../src/apps/mesh-editor/welcome';
import { meshOf } from '../src/content/mesh-asset';
import type { Entity } from '../src/content/room';

/** Une pièce d'assemblage modifiée dans son onglet (docs/59 § 4.3), objets du niveau de l'accueil (§ 4.1). */
function editor() {
  let n = 0;
  return new MeshEditorModel({ newId: () => `ast-${(++n).toString(16).padStart(16, '0')}`, now: () => '2026-12-08T00:00:00.000Z' });
}

describe('pièce d’assemblage dans un onglet', () => {
  test('la pièce seule, à l’origine, avec les matériaux de l’assemblage ; sa forme revient dans le nœud', () => {
    const model = editor();
    model.addPrimitive('box');
    model.addPrimitive('cylinder');
    const cylinder = model.selection.active!;
    model.moveNodes([1, 0, 0]);
    const assembly = model.asset;
    const piece = pieceAsset(assembly, cylinder, 'ast-00000000000000ff', '2026-12-08T00:00:00.000Z');
    if (typeof piece === 'string') throw new Error(piece);
    expect(piece.nodes).toHaveLength(1);
    expect(piece.nodes[0]!.position).toEqual([0, 0, 0]);
    expect(piece.materials).toEqual(assembly.materials);
    // Edited in its tab: a face extruded.
    const tab = editor();
    tab.open(piece);
    tab.select([cylinder]);
    tab.setMode('model');
    tab.selectElements(cylinder, [meshOf(piece, piece.nodes[0]!)!.faces[0]!.id], []);
    tab.extrude(0.1);
    const back = applyPiece(assembly, cylinder, tab.asset);
    if (typeof back === 'string') throw new Error(back);
    const node = back.nodes.find(item => item.id === cylinder)!;
    expect(node.position[0]).toBeCloseTo(assembly.nodes.find(item => item.id === cylinder)!.position[0]);
    expect(meshOf(back, node)!.faces.length).toBeGreaterThan(meshOf(assembly, assembly.nodes.find(item => item.id === cylinder)!)!.faces.length);
  });

  test('refus : nœud disparu, pièce devenue plusieurs meshes, groupe', () => {
    const model = editor();
    model.addPrimitive('box');
    const box = model.selection.active!;
    model.addPrimitive('cone');
    const piece = pieceAsset(model.asset, box, 'ast-00000000000000ff', '2026-12-08T00:00:00.000Z');
    if (typeof piece === 'string') throw new Error(piece);
    expect(applyPiece({ ...model.asset, nodes: model.asset.nodes.filter(node => node.id !== box) }, box, piece)).toMatch(/plus dans/);
    const two = editor();
    two.open(piece);
    two.addPrimitive('box');
    expect(applyPiece(model.asset, box, two.asset)).toMatch(/un seul mesh/);
    model.select(model.asset.nodes.map(node => node.id));
    model.group();
    const group = model.asset.nodes.find(node => node.kind === 'group')!;
    expect(pieceAsset(model.asset, group.id, 'ast-00000000000000fe', '2026-12-08T00:00:00.000Z')).toMatch(/Seul un mesh/);
  });

  test('accueil : les objets dont l’aspect est un modèle, pas les murs ni les décalques', () => {
    const entities = [
      { id: 'a', label: 'Caisse', mechanism: { type: 'push-block' } },
      { id: 'b', label: 'Mur', structure: { kind: 'wall' } },
      { id: 'c', label: 'Bloc' },
      { id: 'd', label: 'Affiche', mechanism: { type: 'decal' } },
    ] as unknown as Entity[];
    expect(levelObjects({ entities }).map(entity => entity.id)).toEqual(['a']);
  });
});

describe('Apparence : zones', () => {
  test('les faces choisies deviennent une zone, lumineuse ou non, en une étape', () => {
    const model = editor();
    model.addPrimitive('box');
    const id = model.selection.active!;
    model.setMode('paint');
    const faces = meshOf(model.asset, model.asset.nodes[0]!)!.faces.map(face => face.id);
    model.selectElements(id, faces.slice(0, 2), []);
    model.color = 0x5ee07a;
    expect(model.newZone(true)).toBe(true);
    expect(model.asset.materials).toHaveLength(2);
    expect(model.asset.materials[1]!.emissive).toBe(0x5ee07a);
    const mesh = meshOf(model.asset, model.asset.nodes[0]!)!;
    expect(mesh.faces.filter(face => face.material === 1).map(face => face.id)).toEqual(faces.slice(0, 2));
    model.undo();
    expect(model.asset.materials).toHaveLength(1);
    model.select([]);
    expect(model.newZone()).toBe(false);
  });
});
