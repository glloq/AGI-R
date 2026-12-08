import { describe, expect, test } from 'vitest';
import { MeshEditorModel, PARKED_STEPS } from '../src/apps/mesh-editor/model';
import { MESH_TAB_LIMIT, MeshTabs } from '../src/apps/mesh-editor/tabs';
import { assetKind } from '../src/apps/mesh-editor/kind';

/** Onglets de l'atelier Meshs (docs/59 § 3): several assets, one edited, histories kept per tab. */
function editor() {
  let n = 0;
  let clock = 0;
  return new MeshEditorModel({ newId: () => `ast-${(++n).toString(16).padStart(16, '0')}`, now: () => '2026-12-08T00:00:00.000Z', clock: () => (clock += 1000) });
}

describe('onglets', () => {
  test('le premier asset prend l’onglet vide ; un second ouvre un onglet ; chacun garde son document, son historique et sa sélection', () => {
    const model = editor();
    const tabs = new MeshTabs(model);
    tabs.add(() => model.create('A'));
    expect(tabs.size).toBe(1);
    model.addPrimitive('box');
    const a = model.asset;
    const chosen = model.selection.active;
    const first = tabs.active;
    tabs.add(() => model.create('B'));
    expect(tabs.size).toBe(2);
    expect(model.asset.label).toBe('B');
    expect(model.canUndo).toBe(false);
    model.addPrimitive('cylinder');
    model.setMode('paint');
    tabs.activate(first);
    expect(model.asset).toBe(a);
    expect(model.selection.active).toBe(chosen);
    expect(model.mode).toBe('assemble');
    expect(model.canUndo).toBe(true);
    model.undo();
    expect(model.asset.nodes).toHaveLength(0);
    const second = tabs.tabs.find(tab => !tab.active)!;
    expect(second.asset.label).toBe('B');
    expect(second.dirty).toBe(true);
    tabs.activate(second.key);
    expect(model.mode).toBe('paint');
    expect(model.asset.nodes).toHaveLength(1);
  });

  test('un onglet mis de côté ne garde que les derniers pas d’annulation', () => {
    const model = editor();
    const tabs = new MeshTabs(model);
    model.addPrimitive('box');
    for (let i = 0; i < PARKED_STEPS + 15; i++) model.moveNodes([0.01, 0, 0]);
    const first = tabs.active;
    tabs.add(() => model.create('B'));
    tabs.activate(first);
    let undone = 0;
    while (model.canUndo) { model.undo(); undone++; }
    expect(undone).toBe(PARKED_STEPS);
  });

  test(`au plus ${MESH_TAB_LIMIT} onglets : le plus ancien non modifié se ferme ; tous modifiés, rien ne s’ouvre`, () => {
    const model = editor();
    const tabs = new MeshTabs(model);
    model.addPrimitive('box');
    model.markSaved(model.asset);
    const oldest = model.asset.id;
    for (let i = 1; i < MESH_TAB_LIMIT; i++) {
      tabs.add(() => model.create(`T${i}`));
      model.addPrimitive('box');
    }
    expect(tabs.full).toBe(true);
    const opened = tabs.add(() => model.create('Encore'));
    expect(opened?.closed?.id).toBe(oldest);
    expect(tabs.size).toBe(MESH_TAB_LIMIT);
    model.addPrimitive('box');
    expect(tabs.add(() => model.create('Refusé'))).toBeUndefined();
    expect(model.asset.label).toBe('Encore');
  });

  test('un asset déjà ouvert est retrouvé ; fermer l’onglet actif passe au voisin ; fermer le dernier laisse un asset vide', () => {
    const model = editor();
    const tabs = new MeshTabs(model);
    model.addPrimitive('box');
    const a = model.asset.id;
    tabs.add(() => model.create('B'));
    model.addPrimitive('box');
    expect(tabs.holding(a)).toBeDefined();
    tabs.close(tabs.active, () => model.create());
    expect(model.asset.id).toBe(a);
    expect(tabs.size).toBe(1);
    tabs.close(tabs.active, () => model.create('Vide'));
    expect(tabs.size).toBe(1);
    expect(model.asset.label).toBe('Vide');
    expect(model.canUndo).toBe(false);
  });

  test('type de l’asset : vide, pièce, assemblage, mécanisme', () => {
    const model = editor();
    expect(assetKind(model.asset)).toBe('empty');
    model.addPrimitive('box');
    expect(assetKind(model.asset)).toBe('piece');
    model.addPrimitive('cylinder');
    expect(assetKind(model.asset)).toBe('assembly');
  });
});
