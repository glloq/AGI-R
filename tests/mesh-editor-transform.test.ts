import { describe, expect, test } from 'vitest';
import { MeshEditorModel } from '../src/apps/mesh-editor/model';
import { nodesBounds, rotateNodes, scaleNodes } from '../src/content/mesh-asset-edit';
import { worldMatrix } from '../src/content/mesh-asset';
import { transformPoint } from '../src/geometry/matrix';
import { bounds } from '../src/geometry/mesh';

/**
 * Transform tools of the Meshs view (docs/49 § 5.3): the gizmo's arrows, rings and handles act in
 * world space, on elements (Assemblage) or on the chosen faces / vertices (Modélisation).
 */
function editor() {
  let n = 0;
  let clock = 0;
  return new MeshEditorModel({ newId: () => `ast-${(++n).toString(16).padStart(16, '0')}`, now: () => '2026-12-06T00:00:00.000Z', clock: () => (clock += 100) });
}
/** Extent along X of the vertices of one face. */
const widthOf = (model: MeshEditorModel, face: number) => {
  const mesh = model.activeMesh!;
  const xs = mesh.faces.find(item => item.id === face)!.verts.map(v => mesh.positions[v * 3]!);
  return Math.max(...xs) - Math.min(...xs);
};
const close = (actual: readonly number[], expected: readonly number[], digits = 5) => actual.forEach((value, k) => expect(value).toBeCloseTo(expected[k]!, digits));

describe('outils de transformation de la vue Meshs', () => {
  test('le centre du gizmo est celui de la sélection ; déplacer un élément suit le vecteur du monde', () => {
    const model = editor();
    model.addPrimitive('box', { w: 0.4, h: 0.4, d: 0.4 });
    close(model.transformCenter()!, [0, 0.2, 0]);
    expect(model.moveSelection([0.5, 0, -0.25], 'drag')).toBe(true);
    close(model.transformCenter()!, [0.5, 0.2, -0.25]);
    // One drag (same key) makes one step of the history.
    model.moveSelection([0.1, 0, 0], 'drag');
    model.seal();
    model.undo();
    close(model.transformCenter()!, [0, 0.2, 0]);
  });

  test('tourner autour d’un pivot du monde : l’élément décentré tourne autour du pivot, exact', () => {
    const model = editor();
    model.addPrimitive('box', { w: 0.2, h: 0.2, d: 0.2 }, [1, 0, 0]);
    expect(model.rotateSelection(1, 90, [0, 0, 0])).toBe(true);
    const node = model.active!;
    close(node.position, [0, 0.1, -1]);
    close(node.rotation, [0, 90, 0], 4);
    // Four quarter turns bring it back.
    for (let i = 0; i < 3; i++) model.rotateSelection(1, 90, [0, 0, 0]);
    close(model.active!.position, [1, 0.1, 0]);
  });

  test('un enfant d’un groupe tourné suit le monde : déplacement et rotation exprimés dans l’espace du parent', () => {
    const model = editor();
    model.addPrimitive('box', { w: 0.2, h: 0.2, d: 0.2 });
    const child = model.selection.active!;
    model.group();
    const group = model.selection.active!;
    model.select([group]);
    model.rotateSelection(1, 90, [0, 0, 0]);
    model.select([child]);
    const before = transformPoint(worldMatrix(model.asset, child), [0, 0, 0]);
    model.moveSelection([0.3, 0, 0]);
    const after = transformPoint(worldMatrix(model.asset, child), [0, 0, 0]);
    close([after[0] - before[0], after[1] - before[1], after[2] - before[2]], [0.3, 0, 0]);
    const pure = rotateNodes(model.asset, [child], 0, 90, after);
    close(transformPoint(worldMatrix(pure, child), [0, 0, 0]), after);
  });

  test('échelle autour du centre : la taille du monde change sur l’axe tiré, même pour un élément tourné d’un quart de tour', () => {
    const model = editor();
    model.addPrimitive('box', { w: 0.6, h: 0.2, d: 0.2 });
    const id = model.selection.active!;
    model.rotateSelection(1, 90);
    // Turned: its 0.6 m now lies along Z.
    let box = nodesBounds(model.asset, [id])!;
    expect(box.max[2] - box.min[2]).toBeCloseTo(0.6, 5);
    const centre = model.transformCenter()!;
    expect(model.scaleSelection([1, 1, 0.5])).toBe(true);
    box = nodesBounds(model.asset, [id])!;
    expect(box.max[2] - box.min[2]).toBeCloseTo(0.3, 5);
    expect(box.max[0] - box.min[0]).toBeCloseTo(0.2, 5);
    close(model.transformCenter()!, centre);
    // Factors must stay positive.
    expect(model.scaleSelection([1, 0, 1])).toBe(false);
    const pure = scaleNodes(model.asset, [id], [2, 2, 2], [0, 0, 0]);
    close(pure.nodes[0]!.position, model.active!.position.map(value => value * 2));
  });

  test('Modélisation : les faces choisies bougent, tournent et changent d’échelle ; un élément verrouillé ne bouge pas', () => {
    const model = editor();
    model.addPrimitive('box', { w: 0.4, h: 0.4, d: 0.4 });
    const id = model.selection.active!;
    model.setMode('model');
    const mesh = model.activeMesh!;
    const topFace = mesh.faces.find(face => face.verts.every(v => mesh.positions[v * 3 + 1]! > 0.19))!.id;
    model.selectElements(id, [topFace], []);
    close(model.transformCenter()!, [0, 0.4, 0]);
    model.moveSelection([0, 0.1, 0]);
    expect(bounds(model.activeMesh!)!.max[1]).toBeCloseTo(0.3, 5);
    model.scaleSelection([0.5, 1, 0.5]);
    expect(widthOf(model, topFace)).toBeCloseTo(0.2, 5);
    model.rotateSelection(1, 45);
    expect(widthOf(model, topFace)).toBeCloseTo(0.2 * Math.SQRT2, 4);
    // Locked: the tools have nothing to act on.
    model.setMode('assemble');
    model.select([id]);
    model.setLocked(id, true);
    expect(model.transformTarget()).toBeUndefined();
    expect(model.moveSelection([1, 0, 0])).toBe(false);
  });

  test('une commande garde l’identité de ce qu’elle ne change pas (historique partagé, tampons GPU gardés)', () => {
    const model = editor();
    model.addPrimitive('box');
    const first = model.selection.active!;
    model.addPrimitive('cylinder', {}, [1, 0, 0]);
    const second = model.selection.active!;
    const meshes = model.asset.nodes.map(node => node.mesh);
    const materials = model.asset.materials;
    model.moveSelection([0.1, 0, 0]);
    expect(model.asset.nodes.find(node => node.id === first)).toBe(model.asset.nodes.find(node => node.id === first));
    expect(model.asset.nodes.map(node => node.mesh)).toEqual(meshes);
    model.asset.nodes.forEach((node, k) => expect(node.mesh).toBe(meshes[k]));
    expect(model.asset.materials).toBe(materials);
    model.configure({ label: 'Renommé' });
    model.asset.nodes.forEach((node, k) => expect(node.mesh).toBe(meshes[k]));
    expect(second).toBeDefined();
  });
});
