import { describe, expect, test } from 'vitest';
import { MeshEditorModel } from '../src/apps/mesh-editor/model';
import { bounds } from '../src/geometry/mesh';
import { nodesBounds } from '../src/content/mesh-asset-edit';
import { triangleCount } from '../src/geometry/triangulate';
import { editableFromKit } from '../src/rendering/mesh-asset/kit-source';
import { kitGameSetup } from '../src/content/pieces';

/** The atelier's state and commands, without DOM nor WebGL (docs/53 § 6–9). */
function editor() {
  let n = 0;
  let clock = 0;
  return new MeshEditorModel({ newId: () => `ast-${(++n).toString(16).padStart(16, '0')}`, now: () => '2026-12-06T00:00:00.000Z', clock: () => (clock += 100) });
}
const top = (model: MeshEditorModel) => model.activeMesh!.faces.find(face => face.verts.every(v => model.activeMesh!.positions[v * 3 + 1]! > 0.19))!.id;

describe('atelier Meshs : modèle d’édition', () => {
  test('une primitive ajoutée est posée au sol et choisie ; annuler la retire, rétablir la remet', () => {
    const model = editor();
    expect(model.addPrimitive('box')).toBe(true);
    const node = model.active!;
    expect(node.position[1]).toBeCloseTo(0.2, 6);
    expect(model.selection.nodes).toEqual([node.id]);
    expect(model.dirty).toBe(true);
    model.undo();
    expect(model.asset.nodes).toHaveLength(0);
    expect(model.selection.nodes).toEqual([]);
    model.redo();
    expect(model.asset.nodes).toHaveLength(1);
  });

  test('Modélisation : faces choisies, extrusion, inset, suppression — chaque commande est une étape', () => {
    const model = editor();
    model.addPrimitive('box');
    model.setMode('model');
    const id = model.selection.active!;
    model.selectElements(id, [top(model)], []);
    expect(model.extrude(0.1)).toBe(true);
    expect(triangleCount(model.activeMesh!)).toBe(20);
    const box = bounds(model.activeMesh!)!;
    expect(box.max[1]).toBeCloseTo(0.3, 6);
    expect(model.inset(0.05)).toBe(true);
    expect(model.activeMesh!.faces).toHaveLength(14);
    model.undo();
    model.undo();
    expect(triangleCount(model.activeMesh!)).toBe(12);
  });

  test('Séparer (P) : des points choisis séparent les faces qu’ils ferment ; tout choisir est refusé ; le pivot se place sur la sélection', () => {
    const model = editor();
    model.addPrimitive('box');
    model.setMode('model');
    const id = model.selection.active!;
    model.setElement('vertex');
    const mesh = model.activeMesh!;
    const face = mesh.faces.find(item => item.id === top(model))!;
    model.selectElements(id, [], [...face.verts]);
    const made = model.separate();
    expect(made).toBeDefined();
    expect(model.asset.nodes).toHaveLength(2);
    expect(model.selection.active).toBe(made);
    expect(model.activeMesh!.faces).toHaveLength(1);
    // The whole element chosen: nothing to cut off.
    model.selectAll();
    expect(model.separate()).toBeUndefined();
    expect(model.asset.nodes).toHaveLength(2);
    // Its reference point at the centre of what is chosen, the element not moved.
    model.setElement('face');
    const before = nodesBounds(model.asset, [made!])!;
    expect(model.placePivot(made, 'selection')).toBe(true);
    expect(model.pivotCenter()![1]).toBeCloseTo(0.4, 6);
    expect(nodesBounds(model.asset, [made!])!.min[1]).toBeCloseTo(before.min[1], 6);
  });

  test('Maj + D : la face choisie est copiée dans le même mesh, choisie, et suit le déplacement en une seule étape', () => {
    const model = editor();
    model.addPrimitive('box');
    model.setMode('model');
    const id = model.selection.active!;
    model.selectElements(id, [top(model)], []);
    expect(model.duplicateHere('dup-1')).toBe(true);
    expect(model.activeMesh!.faces).toHaveLength(7);
    const copy = model.selection.faces;
    expect(copy).toHaveLength(1);
    expect(copy[0]).not.toBe(top(model));
    expect(model.moveSelection([0, 0.5, 0], 'dup-1')).toBe(true);
    model.seal();
    const moved = model.activeMesh!.faces.find(face => face.id === copy[0])!;
    for (const v of moved.verts) expect(model.activeMesh!.positions[v * 3 + 1]).toBeCloseTo(0.7, 6);
    // The original is still there, and one « Annuler » removes copy and move together.
    expect(bounds(model.activeMesh!)!.max[1]).toBeCloseTo(0.7, 6);
    model.undo();
    expect(model.activeMesh!.faces).toHaveLength(6);
  });

  test('Ctrl + C / Ctrl + V : des faces collées dans un autre onglet gardent leur place et leur matériau ; des éléments aussi', () => {
    const source = editor();
    source.addPrimitive('box');
    source.moveNodes([1, 0, 0]);
    source.setMode('model');
    const id = source.selection.active!;
    source.selectElements(id, [top(source)], []);
    expect(source.copy()).toBe(true);
    // Another tab: another model of the page, another asset.
    const target = editor();
    target.addPrimitive('box');
    target.setMode('model');
    expect(target.canPaste).toBe(true);
    expect(target.paste()).toBe(true);
    expect(target.asset.nodes).toHaveLength(1);
    expect(target.activeMesh!.faces).toHaveLength(7);
    const pasted = target.activeMesh!.faces.find(face => face.id === target.selection.faces[0])!;
    const xs = pasted.verts.map(v => target.activeMesh!.positions[v * 3]!);
    expect(Math.min(...xs)).toBeGreaterThan(0.7);
    expect(target.asset.materials).toHaveLength(1);
    // Elements: copied in Assemblage, pasted as new elements at the same place.
    source.setMode('assemble');
    source.select([id]);
    expect(source.copy()).toBe(true);
    target.setMode('assemble');
    expect(target.paste()).toBe(true);
    expect(target.asset.nodes).toHaveLength(2);
    expect(nodesBounds(target.asset, [target.selection.active!])!.min[0]).toBeCloseTo(nodesBounds(source.asset, [id])!.min[0], 6);
  });

  test('un glissement (même clé) ne fait qu’une étape d’annulation', () => {
    const model = editor();
    model.addPrimitive('box');
    for (let i = 0; i < 10; i++) model.moveNodes([0.01, 0, 0], 'drag-1');
    model.seal();
    expect(model.active!.position[0]).toBeCloseTo(0.1, 6);
    model.undo();
    expect(model.active!.position[0]).toBe(0);
    expect(model.asset.nodes).toHaveLength(1);
  });

  test('une commande impossible est refusée avec un message, le document ne change pas', () => {
    const model = editor();
    model.setMode('model');
    const before = model.asset;
    expect(model.extrude(0.1)).toBe(false);
    expect(model.message).toMatch(/Choisissez/);
    expect(model.asset).toBe(before);
    expect(model.merge()).toBe(false);
  });

  test('faces protégées : aucune opération ne les retire', () => {
    const model = editor();
    model.addPrimitive('box');
    const id = model.selection.active!;
    const face = top(model);
    model.selectElements(id, [face], []);
    expect(model.protect(true)).toBe(true);
    expect(model.active!.protectedFaces).toEqual([face]);
    expect(model.deleteElements()).toBe(false);
    expect(model.message).toMatch(/protégée/);
    expect(model.activeMesh!.faces.some(item => item.id === face)).toBe(true);
  });

  test('copie liée : elle suit l’original ; la modifier la rend indépendante', () => {
    const model = editor();
    model.addPrimitive('box');
    const original = model.selection.active!;
    model.duplicate(true);
    const copy = model.selection.active!;
    expect(model.node(copy)!.link).toBe(original);
    model.setMode('model');
    model.selectElements(copy, [top(model)], []);
    model.extrude(0.1);
    expect(model.node(copy)!.link).toBeUndefined();
    expect(model.message).toMatch(/indépendante/);
    expect(model.meshOf(original)!.faces).toHaveLength(6);
  });

  test('grouper, aligner, poser au sol, fusionner', () => {
    const model = editor();
    model.addPrimitive('box');
    const a = model.selection.active!;
    model.addPrimitive('cylinder', {}, [1, 0.5, 0]);
    const b = model.selection.active!;
    model.select([b, a]);
    expect(model.align(0, 'center')).toBe(true);
    expect(model.node(b)!.position[0]).toBeCloseTo(0, 6);
    model.select([b]);
    model.transform(b, { position: [0, 2, 0] });
    model.dropToGround();
    expect(nodesBounds(model.asset, [b])!.min[1]).toBeCloseTo(0, 6);
    model.select([a, b]);
    expect(model.group()).toBe(true);
    const group = model.selection.active!;
    expect(model.node(group)!.kind).toBe('group');
    model.ungroup();
    model.select([a, b]);
    expect(model.merge()).toBe(true);
    expect(model.asset.nodes).toHaveLength(1);
  });

  test('kit AGI-R : le voyant reçoit un matériau lumineux ajouté une fois', () => {
    const model = editor();
    const kit = editableFromKit('signal-lamp');
    expect(kit.indicator).toBe(true);
    model.addKit(kit.mesh, kit.label, kit.indicator);
    model.addKit(kit.mesh, kit.label, kit.indicator);
    expect(model.asset.materials.filter(material => material.emissive !== undefined)).toHaveLength(1);
    expect(model.summary().materials).toBe(2);
  });

  test('kit AGI-R seul : En jeu reprend la solidité, le rôle et les boîtes du kit (ASSETS-1)', () => {
    const model = editor();
    const kit = editableFromKit('table');
    model.addKit(kit.mesh, kit.label, kit.indicator, kitGameSetup('table'));
    expect(model.asset.config.solid).toBe(true);
    expect(model.asset.nodes.filter(node => node.collider)).toHaveLength(5);
    const report = model.colliders();
    expect(report.boxes).toHaveLength(5);
    expect(report.outside).toBe(0);
    // Added to an asset that already holds something, it is a piece: En jeu does not change.
    const rug = editableFromKit('rug');
    model.addKit(rug.mesh, rug.label, rug.indicator, kitGameSetup('rug'));
    expect(model.asset.config.solid).toBe(true);
    const flat = editor();
    flat.addKit(rug.mesh, rug.label, rug.indicator, kitGameSetup('rug'));
    expect(flat.asset.config.solid).toBe(false);
    const lever = editor();
    const made = editableFromKit('lever');
    lever.addKit(made.mesh, made.label, made.indicator, kitGameSetup('lever'));
    expect(lever.asset.config.role).toBe('lever');
  });

  test('Peinture et matériaux : peindre, pipette, même couleur, matériau partagé', () => {
    const model = editor();
    model.addPrimitive('box');
    model.setMode('paint');
    const id = model.selection.active!;
    model.selectElements(id, [top(model)], []);
    model.color = 0xc0392b;
    expect(model.paint()).toBe(true);
    model.color = 0;
    model.pick(id, top(model));
    expect(model.color).toBe(0xc0392b);
    model.selectSameColor(top(model));
    expect(model.selection.faces).toEqual([top(model)]);
    model.addMaterial({ label: 'Copie', color: 0x8fa3ad, roughness: 0.7, metalness: 0.1 });
    expect(model.asset.materials).toHaveLength(2);
    expect(model.shareMaterials()).toBe(true);
    expect(model.asset.materials).toHaveLength(1);
  });

  test('UV : projection boîte sur tout l’élément', () => {
    const model = editor();
    model.addPrimitive('box');
    expect(model.uvMissing()).toBe(6);
    model.project('box');
    expect(model.uvMissing()).toBe(0);
    model.clearUv();
    expect(model.uvMissing()).toBe(6);
  });

  test('Configuration et enregistrement : l’état « modifié » suit l’enregistrement, l’historique reste', () => {
    const model = editor();
    model.addPrimitive('box');
    model.configure({ family: 'button', config: { role: 'switch', solid: false } });
    expect(model.asset.config).toMatchObject({ role: 'switch', solid: false });
    expect(model.dirty).toBe(true);
    model.markSaved({ ...model.asset, revision: 2 });
    expect(model.dirty).toBe(false);
    expect(model.asset.revision).toBe(2);
    expect(model.canUndo).toBe(true);
    model.rename(model.selection.active!, 'Bouton');
    expect(model.dirty).toBe(true);
  });

  test('l’historique reste borné en mémoire', () => {
    const model = editor();
    model.addPrimitive('sphere', { r: 0.2, n: 24, rings: 12 });
    model.setMode('model');
    for (let i = 0; i < 200; i++) model.transform(model.selection.active!, { position: [i / 100, 0.2, 0] });
    expect(model.historyBytes).toBeLessThan(32 * 1024 * 1024);
  });
});
