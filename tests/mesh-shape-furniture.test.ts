import { expect, it } from 'vitest';
import { MeshEditorModel } from '../src/apps/mesh-editor/model';

const colours = (model: MeshEditorModel) => new Set(model.asset.nodes[0]!.mesh!.faces.map(face => face.color));

it('Meshs : « Style » d’un meuble réglable change ses couleurs ; un cube garde la couleur courante (INSPECTEUR-12)', () => {
  const model = new MeshEditorModel({ now: () => new Date(0).toISOString(), newId: () => 'ast-00000000000000d1' });
  model.addPrimitive('shelving', { style: 0 });
  const grey = colours(model);
  model.reshape(model.selection.active!, 'shelving', { style: 2 }, 'shape-window:1');
  expect(colours(model)).not.toEqual(grey);

  const cube = new MeshEditorModel({ now: () => new Date(0).toISOString(), newId: () => 'ast-00000000000000d2' });
  cube.addPrimitive('box');
  expect([...colours(cube)]).toEqual([cube.color]);
});
