import { describe, expect, test } from 'vitest';
import { MeshEditorModel } from '../src/apps/mesh-editor/model';
import { meshAssetSchema, meshOf } from '../src/content/mesh-asset';
import { booleanNodes } from '../src/content/mesh-asset-edit';
import { diagnose, signedVolume } from '../src/geometry/diagnostics';

/** Booleans in the Meshs atelier (docs/53 § 7.3 septies): two meshes, one step, the tool removed or kept. */
function editor() {
  let n = 0;
  let clock = 0;
  return new MeshEditorModel({ newId: () => `ast-${(++n).toString(16).padStart(16, '0')}`, now: () => '2026-12-07T00:00:00.000Z', clock: () => (clock += 100) });
}

function twoBoxes() {
  const model = editor();
  model.addPrimitive('box', { w: 1, h: 1, d: 1 }, [0, 0, 0]);
  const plate = model.selection.active!;
  model.addPrimitive('box', { w: 0.4, h: 2, d: 0.4 }, [0.2, 0, 0]);
  const drill = model.selection.active!;
  // The plate active (chosen last): it is kept; the drill is the tool.
  model.select([drill, plate]);
  return { model, plate, drill };
}
const meshVolume = (model: MeshEditorModel, id: string) => signedVolume(meshOf(model.asset, model.asset.nodes.find(node => node.id === id)!)!);

describe('booléens dans l’atelier', () => {
  test('Différence : l’actif est creusé par l’outil (placé ailleurs, à une autre hauteur), une étape ; l’outil retiré', () => {
    const { model, plate, drill } = twoBoxes();
    const before = meshVolume(model, plate);
    expect(model.boolean('difference')).toBe(true);
    expect(model.asset.nodes.map(node => node.id)).toEqual([plate]);
    expect(model.selection.nodes).toEqual([plate]);
    const mesh = meshOf(model.asset, model.asset.nodes[0]!)!;
    expect(diagnose(mesh).closed).toBe(true);
    // The drill is 0.4 × 0.4 and taller than the plate: a hole through, in the plate's own space.
    expect(meshVolume(model, plate)).toBeCloseTo(before - 0.4 * 0.4 * 1, 6);
    expect(model.message).toContain('Différence');
    expect(model.message).toContain('retiré');
    expect(meshAssetSchema.safeParse(model.asset).success).toBe(true);
    model.undo();
    expect(model.asset.nodes.map(node => node.id).sort()).toEqual([plate, drill].sort());
    expect(meshVolume(model, plate)).toBeCloseTo(before, 9);
  });

  test('Union et Intersection ; « Garder l’outil » le laisse en place', () => {
    const { model, plate, drill } = twoBoxes();
    model.setKeepBooleanTool(true);
    expect(model.boolean('intersection')).toBe(true);
    expect(model.asset.nodes).toHaveLength(2);
    expect(meshVolume(model, plate)).toBeCloseTo(0.4 * 0.4 * 1, 6);
    expect(model.message).toContain('gardé');
    model.undo();
    model.setKeepBooleanTool(false);
    model.select([drill, plate]);
    expect(model.boolean('union')).toBe(true);
    expect(meshVolume(model, plate)).toBeCloseTo(1 + 0.4 * 0.4 * 1, 6);
    expect(diagnose(meshOf(model.asset, model.asset.nodes[0]!)!).closed).toBe(true);
  });

  test('refus expliqués, rien d’écrit : un seul ou trois éléments, un mesh ouvert, verrouillé, protégé', () => {
    const { model, plate, drill } = twoBoxes();
    const asset = model.asset;
    model.select([plate]);
    expect(model.boolean('union')).toBe(false);
    expect(model.message).toContain('au moins 2');
    model.addPrimitive('plane', { w: 1, d: 1 }, [0, 0, 0]);
    const plane = model.selection.active!;
    model.select([plane, plate, drill]);
    expect(model.boolean('union')).toBe(false);
    expect(model.message).toContain('deux meshes exactement');
    model.select([plate, plane]);
    expect(model.boolean('difference')).toBe(false);
    expect(model.message).toContain('n’est pas fermé');
    model.select([drill, plate]);
    model.setMode('model');
    model.setElement('face');
    model.selectElements(plate, [meshOf(model.asset, model.asset.nodes[0]!)!.faces[0]!.id], []);
    model.protect(true);
    model.setMode('assemble');
    model.select([drill, plate]);
    expect(model.boolean('difference')).toBe(false);
    expect(model.message).toContain('faces protégées');
    expect(model.asset.nodes.length).toBe(asset.nodes.length + 1);
  });

  test('rien ne reste : refusé avec un message, l’historique intact', () => {
    const model = editor();
    model.addPrimitive('box', { w: 0.2, h: 0.2, d: 0.2 }, [0, 0, 0]);
    const small = model.selection.active!;
    model.addPrimitive('box', { w: 2, h: 2, d: 2 }, [0, -0.5, 0]);
    const big = model.selection.active!;
    model.select([big, small]);
    expect(model.boolean('difference')).toBe(false);
    expect(model.message).toContain('Il ne reste rien');
    expect(model.asset.nodes).toHaveLength(2);
  });

  test('un résultat qui ne serait pas fermé est refusé : l’asset n’est pas écrit', () => {
    const { model, plate, drill } = twoBoxes();
    // Inputs closed (6 faces each), the result judged open: the check runs on the result too.
    const judge = (mesh: { faces: readonly unknown[] }) => mesh.faces.length <= 6;
    expect(() => booleanNodes(model.asset, plate, drill, 'difference', false, judge)).toThrow('ne serait pas un volume fermé');
    expect(booleanNodes(model.asset, plate, drill, 'difference', false, mesh => diagnose(mesh).closed).faces).toBeGreaterThan(6);
  });
});
