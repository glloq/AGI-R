// The displays of the Meshs view change what is drawn, never what the asset is: « Jeu » gives every
// element, its own geometry or a referenced asset, its materials back as they were made.
import { expect, it, vi } from 'vitest';
import { LineSegments, type Material, type Mesh } from 'three';
import { buildPrimitive } from '../src/geometry/primitives';
import { newMeshAsset, type AssetNode, type MeshAsset } from '../src/content/mesh-asset';
import { AssetViewportScene, type SelectionView } from '../src/rendering/mesh-asset/viewport-scene';

vi.stubGlobal('document', { createElement: () => ({ getContext: () => ({ fillRect() { /* nothing drawn here */ } }) }) });

const none: SelectionView = { nodes: new Set(), faces: new Set(), vertices: new Set(), showVertices: false, showEdges: false };
const PIECE = 'ast-0000000000000001';
const place = { position: [0, 0, 0], rotation: [0, 0, 0], scale: [1, 1, 1] } as const;
const withNode = (id: string, node: object): MeshAsset => ({ ...newMeshAsset(id, id, '2026-12-22T00:00:00.000Z'), nodes: [{ id: 'n', label: 'n', kind: 'mesh', ...place, ...node } as unknown as AssetNode] });
const piece = withNode(PIECE, { mesh: buildPrimitive('box', { w: 1, h: 1, d: 1 }) });

it.each([['un mesh', piece], ['un asset posé en référence', withNode('ast-0000000000000002', { asset: { id: PIECE } })]])('affichages de la vue Meshs : %s revient à ses matières', (_, asset) => {
  const view = new AssetViewportScene();
  view.sync(asset, none, id => (id === PIECE ? piece : undefined));
  const root = view.scene.children.flatMap(child => child.children).find(child => child.userData.node === 'n') as Mesh;
  const first = () => (Array.isArray(root.material) ? root.material[0] : root.material) as Material;
  const edges = () => root.children.find(child => child instanceof LineSegments);
  const look = () => [first().type, first().transparent, first().opacity, first().depthWrite, !!root.geometry.getAttribute('uv')];
  const game = look();
  expect(game).toEqual(['MeshStandardMaterial', false, 1, true, false]);

  view.setDisplay('wire');
  expect(first().opacity).toBeLessThan(0.2);
  expect(edges()?.visible).toBe(true);
  // The twelve edges of the box, not the diagonals of its triangles.
  expect((edges() as LineSegments).geometry.getAttribute('position').count).toBe(24);

  // No UVs yet: the squares lie on ones the view makes up, gone with the display.
  view.setDisplay('checker');
  expect(look()).toEqual(['MeshLambertMaterial', false, 1, true, true]);
  expect(edges()?.visible).toBe(false);

  view.setDisplay('normals');
  expect(look()).toEqual(['MeshNormalMaterial', false, 1, true, false]);
  view.setXray(true);
  expect(first().transparent).toBe(true);
  view.setXray(false);

  view.setDisplay('solid');
  expect(look()).toEqual(game);
  view.dispose();
});
