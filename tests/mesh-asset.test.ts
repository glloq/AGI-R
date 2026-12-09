import { Euler, Matrix4, Quaternion, Vector3 } from 'three';
import { describe, expect, test } from 'vitest';
import { History } from '../src/core/history';
import {
  budgetAdvice, dependencyCycle, dependents, flattenAsset, meshAssetSchema, migrateMeshAsset, newMeshAsset, summarize, worldMatrix, type MeshAsset,
} from '../src/content/mesh-asset';
import {
  addMaterial, addMeshNode, applyTransform, arrayCircular, arrayLinear, copyAsset, dropToGround, duplicateNodes, editMesh, groupNodes, makeIndependent,
  mergeNodes, mirrorNode, nodesBounds, originToBase, removeMaterial, removeNodes, reparent, separateFaces, setProtected, shareMaterials, ungroup, updateNode,
} from '../src/content/mesh-asset-edit';
import { compose, decompose, invert, multiply, transformPoint } from '../src/geometry/matrix';
import { diagnose, signedVolume } from '../src/geometry/diagnostics';
import { deleteFaces, extrudeFaces } from '../src/geometry/operations';
import { buildPrimitive } from '../src/geometry/primitives';
import type { Vec3 } from '../src/geometry/mesh';

const NOW = '2026-12-06T00:00:00.000Z';
const empty = () => newMeshAsset('ast-0000000000000001', 'Armoire', NOW);
const cube = (size = 1) => buildPrimitive('box', { w: size, h: size, d: size });

function withCube(asset = empty(), position: Vec3 = [0, 0, 0]) {
  return addMeshNode(asset, cube(), 'Corps', { position });
}

describe('matrices', () => {
  test('composition et décomposition identiques à three.js (Euler XYZ, degrés)', () => {
    const position: Vec3 = [0.3, -1.2, 2];
    const rotation: Vec3 = [25, -40, 110];
    const scale: Vec3 = [1.5, 0.5, 2];
    const ours = compose(position, rotation, scale);
    const three = new Matrix4().compose(new Vector3(...position), new Quaternion().setFromEuler(new Euler(...(rotation.map(value => (value * Math.PI) / 180) as Vec3), 'XYZ')), new Vector3(...scale));
    ours.forEach((value, i) => expect(value).toBeCloseTo(three.elements[i]!, 9));
    const back = decompose(ours);
    back.position.forEach((value, i) => expect(value).toBeCloseTo(position[i]!, 6));
    back.rotation.forEach((value, i) => expect(value).toBeCloseTo(rotation[i]!, 4));
    back.scale.forEach((value, i) => expect(value).toBeCloseTo(scale[i]!, 6));
    const identity = multiply(ours, invert(ours));
    identity.forEach((value, i) => expect(value).toBeCloseTo([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1][i]!, 9));
    expect(transformPoint(compose([1, 2, 3], [0, 0, 0], [1, 1, 1]), [0, 0, 0])).toEqual([1, 2, 3]);
  });
});

describe('document d’asset', () => {
  test('un asset vide est valide, versionné, migrable ; un format inconnu est refusé', () => {
    const asset = empty();
    expect(asset).toMatchObject({ format: 'agi-r-mesh-asset', version: 7, revision: 1, status: 'draft', family: 'decor' });
    expect(migrateMeshAsset(JSON.parse(JSON.stringify(asset)))).toEqual(asset);
    // Version 2 (before collision boxes): read and migrated, with none.
    expect(migrateMeshAsset({ ...JSON.parse(JSON.stringify(asset)), version: 2 })).toEqual(asset);
    expect(migrateMeshAsset({ ...JSON.parse(JSON.stringify(asset)), version: 3 })).toEqual(asset);
    expect(migrateMeshAsset({ ...JSON.parse(JSON.stringify(asset)), version: 4 })).toEqual(asset);
    // Version 1 (before moving parts): read and migrated, with no part.
    const { config, ...rest } = JSON.parse(JSON.stringify(asset));
    const old = { ...rest, version: 1, config: { role: config.role, solid: config.solid, axis: config.axis } };
    expect(config.clips).toEqual([]);
    expect(migrateMeshAsset(old)).toEqual(asset);
    expect(() => migrateMeshAsset({ format: 'agi-r-room' })).toThrow(/asset de l’atelier Meshs/);
    expect(() => migrateMeshAsset({ ...asset, version: 99 })).toThrow(/mettez AGI-R à jour/);
  });

  test('la validation refuse sommets absents, matériaux absents, parents inconnus et hiérarchies circulaires', () => {
    const { asset } = withCube();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const bad = (change: (copy: any) => unknown) => {
      const copy = JSON.parse(JSON.stringify(asset));
      change(copy);
      return meshAssetSchema.safeParse(copy).success;
    };
    expect(bad(() => undefined)).toBe(true);
    expect(bad(copy => { copy.nodes[0].mesh.faces[0].verts[0] = 99; })).toBe(false);
    expect(bad(copy => { copy.nodes[0].mesh.faces[0].material = 3; })).toBe(false);
    expect(bad(copy => { copy.nodes[0].parent = 'n9'; })).toBe(false);
    expect(bad(copy => { copy.nodes[0].mesh.faces[1].id = copy.nodes[0].mesh.faces[0].id; })).toBe(false);
    expect(bad(copy => {
      copy.nodes = [{ id: 'n1', label: 'A', kind: 'group', parent: 'n2' }, { id: 'n2', label: 'B', kind: 'group', parent: 'n1' }];
    })).toBe(false);
  });

  test('résumé : taille, centre, triangles ; conseils de budget selon la famille', () => {
    const { asset } = withCube(empty(), [0, 0.5, 0]);
    const summary = summarize(asset);
    expect(summary).toMatchObject({ triangles: 12, meshes: 1, materials: 1, size: [1, 1, 1] });
    expect(summary.center[1]).toBeCloseTo(0.5, 9);
    expect(budgetAdvice({ family: 'decor' }, 12).level).toBe('ok');
    expect(budgetAdvice({ family: 'decor' }, 200).level).toBe('over');
    expect(budgetAdvice({ family: 'robot' }, 9000).level).toBe('refused');
  });
});

describe('commandes d’édition', () => {
  test('dupliquer, dupliquer lié, rendre indépendant (copie à l’écriture)', () => {
    const { asset, id } = withCube();
    const { asset: linked, ids } = duplicateNodes(asset, [id], true, [2, 0, 0]);
    const copy = linked.nodes.find(node => node.id === ids[0])!;
    expect(copy.link).toBe(id);
    expect(copy.position).toEqual([2, 0, 0]);
    // Editing the source changes the instance too; editing the instance makes it independent.
    const top = cube().faces[4]!.id;
    const edited = editMesh(linked, id, mesh => extrudeFaces(mesh, [top], 0.5));
    expect(flattenAsset(edited).meshes.every(item => item.mesh.faces.length === 10)).toBe(true);
    const alone = editMesh(edited, ids[0]!, mesh => deleteFaces(mesh, [top]));
    expect(alone.nodes.find(node => node.id === ids[0])!.link).toBeUndefined();
    expect(alone.nodes.find(node => node.id === id)!.mesh!.faces).toHaveLength(10);
    expect(makeIndependent(linked, ids[0]!).nodes.find(node => node.id === ids[0])!.mesh).toBeDefined();
    // Removing the source keeps the instance's shape.
    const kept = removeNodes(linked, [id]);
    expect(kept.nodes).toHaveLength(1);
    expect(kept.nodes[0]!.mesh!.faces).toHaveLength(6);
  });

  test('grouper et dégrouper gardent la place de chaque élément dans le monde', () => {
    const made = withCube(empty(), [1, 0, 0]);
    const a = made.id;
    let asset = made.asset;
    const second = addMeshNode(asset, cube(), 'Pied', { position: [0, 2, 0] });
    asset = second.asset;
    const grouped = groupNodes(asset, [a, second.id], 'Châssis');
    let next = updateNode(grouped.asset, grouped.id, { position: [0, 1, 0], rotation: [0, 90, 0] });
    const before = transformPoint(worldMatrix(next, a), [0, 0, 0]);
    next = ungroup(next, grouped.id);
    const after = transformPoint(worldMatrix(next, a), [0, 0, 0]);
    after.forEach((value, k) => expect(value).toBeCloseTo(before[k]!, 6));
    expect(next.nodes.find(node => node.id === a)!.rotation[1]).toBeCloseTo(90, 4);
    expect(() => reparent(grouped.asset, grouped.id, a)).toThrow();
  });

  test('fusion géométrique : un mesh, faces et protections gardées ; séparer rend les faces', () => {
    const made = withCube();
    const a = made.id;
    let asset = made.asset;
    const b = addMeshNode(asset, cube(), 'B', { position: [3, 0, 0] });
    asset = setProtected(b.asset, b.id, [2], true);
    const merged = mergeNodes(asset, [a, b.id]);
    const node = merged.asset.nodes.find(item => item.id === merged.id)!;
    expect(merged.asset.nodes).toHaveLength(1);
    expect(node.mesh!.faces).toHaveLength(12);
    expect(node.protectedFaces).toEqual([8]);
    expect(nodesBounds(merged.asset, [merged.id])!.max[0]).toBeCloseTo(3.5, 9);
    // A protected face is never deleted by an edit.
    expect(() => editMesh(merged.asset, merged.id, mesh => deleteFaces(mesh, [8]))).toThrow(/protégée/);
    const split = separateFaces(merged.asset, merged.id, [6, 7, 8, 9, 10, 11]);
    const part = split.asset.nodes.find(item => item.id === split.id)!;
    expect(part.mesh!.faces).toHaveLength(6);
    expect(part.protectedFaces).toEqual([8]);
    expect(diagnose(part.mesh!).closed).toBe(true);
    expect(() => mergeNodes(asset, [a])).toThrow();
  });

  test('appliquer la transformation : le mesh ne bouge pas, le nœud revient à l’identité', () => {
    const { asset, id } = withCube(empty(), [0, 1, 0]);
    const turned = updateNode(asset, id, { rotation: [0, 45, 0], scale: [2, 1, 1] });
    const before = nodesBounds(turned, [id])!;
    const applied = applyTransform(turned, id);
    const node = applied.nodes[0]!;
    expect([node.position, node.rotation, node.scale]).toEqual([[0, 0, 0], [0, 0, 0], [1, 1, 1]]);
    const after = nodesBounds(applied, [id])!;
    for (let k = 0; k < 3; k++) expect(after.max[k]).toBeCloseTo(before.max[k]!, 6);
  });

  test('répétitions linéaire et circulaire, miroir, pose au sol, origine à la base', () => {
    const { asset, id } = withCube(empty(), [2, 0, 0]);
    expect(arrayLinear(asset, id, 3, [0, 0, 1.5]).asset.nodes).toHaveLength(4);
    const circle = arrayCircular(asset, id, 4).asset;
    expect(circle.nodes).toHaveLength(4);
    expect(circle.nodes[2]!.position[0]).toBeCloseTo(-2, 6);
    const mirrored = mirrorNode(asset, id, 0);
    expect(mirrored.asset.nodes.find(node => node.id === mirrored.id)!.position[0]).toBe(-2);
    const flat = flattenAsset(mirrored.asset);
    for (const item of flat.meshes) expect(signedVolume(item.mesh)).toBeCloseTo(1, 6);
    expect(nodesBounds(dropToGround(asset, [id]), [id])!.min[1]).toBeCloseTo(0, 9);
    const based = originToBase(asset);
    const box = nodesBounds(based, [id])!;
    expect([box.min[1], (box.min[0] + box.max[0]) / 2]).toEqual([0, 0]);
  });

  test('matériaux : ajout, suppression refusée tant qu’utilisé, mutualisation des identiques', () => {
    let { asset } = withCube();
    const added = addMaterial(asset, { ...asset.materials[0]!, label: 'Double' });
    asset = added.asset;
    expect(removeMaterial(asset, 1).materials).toHaveLength(1);
    expect(() => removeMaterial(asset, 0)).toThrow(/utilisé/);
    const shared = shareMaterials(asset);
    expect(shared.removed).toBe(1);
  });

  test('références d’assets : aplatissement, absence signalée, cycles refusés, dépendants', () => {
    const base = withCube().asset;
    const outer = newMeshAsset('ast-0000000000000002', 'Rangée', NOW);
    const withRef: MeshAsset = meshAssetSchema.parse({ ...outer, nodes: [{ id: 'n1', label: 'Armoire', kind: 'mesh', asset: { id: base.id } }] });
    const library = new Map<string, MeshAsset>([[base.id, base], [withRef.id, withRef]]);
    expect(flattenAsset(withRef, id => library.get(id)).meshes).toHaveLength(1);
    expect(flattenAsset(withRef).missing).toEqual([base.id]);
    const looping: MeshAsset = meshAssetSchema.parse({ ...base, nodes: [...base.nodes, { id: 'n9', label: 'Boucle', kind: 'mesh', asset: { id: withRef.id } }] });
    expect(dependencyCycle(looping, id => library.get(id))).toEqual([base.id, withRef.id, base.id]);
    expect(dependencyCycle(withRef, id => library.get(id))).toBeUndefined();
    expect(dependents(base.id, [...library.values()])).toEqual([withRef.id]);
  });

  test('copie indépendante : nouvel identifiant, révision 1, origine notée, rien de publié', () => {
    const copy = copyAsset({ ...withCube().asset, revision: 4, published: [{ model: 'mdl-0123456789abcdef', revision: 4, at: NOW }] }, 'ast-00000000000000ff', NOW);
    expect(copy).toMatchObject({ id: 'ast-00000000000000ff', revision: 1, origin: { kind: 'copy', ref: 'ast-0000000000000001' }, published: [] });
  });
});

describe('historique', () => {
  test('un glissé continu fait un seul pas ; annuler et rétablir ; plafond', () => {
    let now = 0;
    const history = new History(0, { now: () => now, window: 500, limit: 3 });
    for (let x = 1; x <= 100; x++) { now += 16; history.commit(x, 'Déplacer', 'drag:n1'); }
    expect(history.steps).toBe(1);
    expect(history.document).toBe(100);
    history.seal();
    history.commit(101, 'Déplacer', 'drag:n1');
    expect(history.steps).toBe(2);
    expect(history.undo()).toBe(100);
    expect(history.undo()).toBe(0);
    expect(history.canUndo).toBe(false);
    expect(history.redo()).toBe(100);
    expect(history.commit(history.document, 'rien')).toBe(false);
    for (let x = 0; x < 10; x++) { now += 1000; history.commit(200 + x, 'Pas'); }
    expect(history.steps).toBe(3);
    expect(history.canRedo).toBe(false);
  });

  test('budget mémoire : les plus anciens pas partent', () => {
    const history = new History('', { sizeOf: value => value.length, budget: 10, window: 0 });
    for (const value of ['aaaa', 'bbbb', 'cccc', 'dddd']) history.commit(value, 'x');
    expect(history.bytes).toBeLessThanOrEqual(12);
    expect(history.steps).toBeLessThan(4);
  });
});
