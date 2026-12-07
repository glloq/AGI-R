import { describe, expect, test } from 'vitest';
import { checkMeshAsset, meshAssetSchema, newMeshAsset, type MeshAsset } from '../src/content/mesh-asset';
import { addMeshNode, editMesh } from '../src/content/mesh-asset-edit';
import type { EditableMesh, MeshFace } from '../src/geometry/mesh';
import { paintFaces } from '../src/geometry/operations';
import { icosphere, plane } from '../src/geometry/primitives';

/**
 * The editor's incremental check (docs/53 § 13): what the full schema refuses, it refuses, with the
 * same message — even when the broken document reuses meshes and faces already found valid.
 */
const base = () => {
  const one = addMeshNode(newMeshAsset('ast-00000000000000c1', 'Banc', '2026-12-06T00:00:00.000Z'), plane(1, 1, 4, 4), 'Sol');
  const two = addMeshNode(one.asset, icosphere(0.5), 'Bloc');
  return { asset: two.asset, floor: one.id, block: two.id };
};
const meshOfNode = (asset: MeshAsset, id: string) => asset.nodes.find(node => node.id === id)!.mesh!;
const withMesh = (asset: MeshAsset, id: string, mesh: EditableMesh): MeshAsset => ({ ...asset, nodes: asset.nodes.map(node => (node.id === id ? { ...node, mesh } : node)) });
const withFace = (mesh: EditableMesh, index: number, face: MeshFace): EditableMesh => ({ ...mesh, faces: mesh.faces.map((item, i) => (i === index ? face : item)) });

function expectSameVerdict(asset: MeshAsset) {
  const full = meshAssetSchema.safeParse(asset);
  let message: string | undefined;
  try { checkMeshAsset(asset); } catch (error) { message = (error as Error).message; }
  expect(message === undefined).toBe(full.success);
  if (!full.success) expect(message).toBe(full.error.message);
}

describe('vérification incrémentale de l’asset', () => {
  test('un document valide passe, sans copie ni valeurs par défaut ajoutées', () => {
    const { asset } = base();
    const frozen = JSON.stringify(asset);
    expect(() => checkMeshAsset(asset)).not.toThrow();
    // Twice: the second time from the memory of valid pieces.
    expect(() => checkMeshAsset(asset)).not.toThrow();
    expect(JSON.stringify(asset)).toBe(frozen);
  });

  test('chaque règle cassée est refusée comme par le schéma complet, pièces déjà validées réutilisées', () => {
    const { asset, floor, block } = base();
    checkMeshAsset(asset);
    const mesh = meshOfNode(asset, floor);
    const face = mesh.faces[0]!;
    const broken: MeshAsset[] = [
      // Face rules (a new face object).
      withMesh(asset, floor, withFace(mesh, 0, { ...face, verts: [0, 1] })),
      withMesh(asset, floor, withFace(mesh, 0, { ...face, color: 0x1000000 })),
      withMesh(asset, floor, withFace(mesh, 0, { ...face, corners: [1, 2] })),
      withMesh(asset, floor, withFace(mesh, 0, { ...face, uvs: [0, 0] })),
      withMesh(asset, floor, withFace(mesh, 0, { ...face, material: 1.5 })),
      withMesh(asset, floor, withFace(mesh, 0, { ...face, extra: 1 } as MeshFace)),
      // Mesh rules with faces already valid (same face objects, other mesh).
      withMesh(asset, floor, { ...mesh, positions: mesh.positions.slice(0, 6) }),
      withMesh(asset, floor, { ...mesh, positions: [...mesh.positions.slice(0, -1)] }),
      withMesh(asset, floor, { ...mesh, positions: mesh.positions.map((v, i) => (i ? v : 500)) }),
      withMesh(asset, floor, { ...mesh, positions: mesh.positions.map((v, i) => (i ? v : Number.NaN)) }),
      withMesh(asset, floor, { ...mesh, faces: [...mesh.faces, face] }),
      withMesh(asset, floor, { ...mesh, nextFace: 1 }),
      withMesh(asset, floor, { ...mesh, extra: 1 } as EditableMesh),
      // Asset rules with meshes already valid.
      { ...asset, materials: [] },
      { ...asset, nodes: [...asset.nodes, asset.nodes[0]!] },
      { ...asset, nodes: asset.nodes.map(node => (node.id === block ? { ...node, parent: floor } : node)) },
      { ...asset, nodes: asset.nodes.map(node => (node.id === block ? { ...node, link: floor } : node)) },
      { ...asset, nodes: asset.nodes.map(node => (node.id === block ? { ...node, kind: 'group' as const } : node)) },
      { ...asset, config: { ...asset.config, parts: [{ id: 'porte', node: 'n-absent', kind: 'turn', axis: 'y', travel: 90, input: 'in', seconds: 0.4 }] } },
      { ...asset, label: '' },
      { ...asset, extra: 1 } as MeshAsset,
      withMesh(asset, floor, withFace(mesh, 0, { ...face, material: 3 })),
    ];
    for (const document of broken) {
      expect(meshAssetSchema.safeParse(document).success).toBe(false);
      expectSameVerdict(document);
    }
  });

  test('une touche de pinceau : seules les faces peintes sont neuves ; le résultat reste juste', () => {
    const { asset, floor } = base();
    checkMeshAsset(asset);
    const painted = editMesh(asset, floor, current => paintFaces(current, [current.faces[3]!.id], 0x334455));
    expectSameVerdict(painted);
    const before = meshOfNode(asset, floor).faces;
    const after = meshOfNode(painted, floor).faces;
    expect(after.filter((item, i) => item !== before[i])).toHaveLength(1);
    // The painted face's colour out of range: refused, on the face concerned.
    const bad = withMesh(painted, floor, withFace(meshOfNode(painted, floor), 3, { ...after[3]!, color: -1 }));
    expectSameVerdict(bad);
    expect(() => editMesh(asset, floor, current => paintFaces(current, [current.faces[3]!.id], -1))).toThrow();
  });
});
