import { Box3, Vector3 } from 'three';
import { beforeAll, describe, expect, test } from 'vitest';
import { ASSET_PART_LIMIT, migrateMeshAsset, newMeshAsset, worldMatrix, type MeshAsset } from '../src/content/mesh-asset';
import { addMeshNode, groupNodes, removeNodes, setPivot } from '../src/content/mesh-asset-edit';
import { partLayout, partMotion, partOfNode, pivotPoint, posedMatrices } from '../src/content/mesh-asset-parts';
import { transformPoint } from '../src/geometry/matrix';
import { MeshEditorModel } from '../src/apps/mesh-editor/model';
import { readNotches } from '../src/content/positions';
import { partTarget } from '../src/content/model-manifest';
import { buildPrimitive } from '../src/geometry/primitives';
import { analyseModel, findPartNode, ModelRig } from '../src/rendering/imported-model';
import { compileAssetGlb } from '../src/rendering/mesh-asset/glb';

/** Moving parts of an asset (lot M10, docs/53 § 7.6): pure model, pivot, compilation, parity with the rooms' rig. */
beforeAll(() => {
  class NodeFileReader {
    result: ArrayBuffer | null = null;
    onloadend: (() => void) | null = null;
    readAsArrayBuffer(blob: Blob) {
      void blob.arrayBuffer().then(buffer => {
        this.result = buffer;
        this.onloadend?.();
      });
    }
  }
  globalThis.FileReader ??= NodeFileReader as unknown as typeof FileReader;
});

const NOW = '2026-12-06T00:00:00.000Z';
const buffer = (bytes: Uint8Array) => bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
const withParts = (asset: MeshAsset, parts: MeshAsset['config']['parts']): MeshAsset => migrateMeshAsset({ ...asset, config: { ...asset.config, parts } });

/** A cabinet with a door hinged on its left edge, and a handle on the door turning on its own. */
function cabinet() {
  let asset = newMeshAsset('ast-00000000000000b1', 'Armoire', NOW);
  const body = addMeshNode(asset, buildPrimitive('box', { w: 0.6, h: 1, d: 0.4 }, { color: 0x6c7a83 }), 'Corps', { position: [0, 0.5, 0] });
  asset = body.asset;
  const door = addMeshNode(asset, buildPrimitive('box', { w: 0.6, h: 1, d: 0.04 }, { color: 0x4f7d5c }), 'Porte', { position: [0, 0.5, 0.22] });
  asset = door.asset;
  // The hinge: the door's left side.
  asset = setPivot(asset, door.id, pivotPoint(asset, door.id, 'left')!);
  const handle = addMeshNode(asset, buildPrimitive('box', { w: 0.04, h: 0.12, d: 0.04 }, { color: 0xe2b13c }), 'Poignée', { position: [0.25, 0.5, 0.26] });
  asset = handle.asset;
  // The handle rides on the door: grouped under a group that is the door's part … here simply
  // made a part of its own on the fixed body for the layout test below.
  return { asset, body: body.id, door: door.id, handle: handle.id };
}

describe('pièces mobiles (M10)', () => {
  test('placer le pivot ne déplace rien à l’écran', () => {
    const { asset, door } = cabinet();
    const node = asset.nodes.find(item => item.id === door)!;
    // The door's origin is now on its left side (x = −0.3 in the room), the door itself has not moved.
    expect(node.position[0]).toBeCloseTo(-0.3, 6);
    const world = worldMatrix(asset, door);
    const xs = Array.from({ length: node.mesh!.positions.length / 3 }, (_, v) => transformPoint(world, [node.mesh!.positions[v * 3]!, node.mesh!.positions[v * 3 + 1]!, node.mesh!.positions[v * 3 + 2]!])[0]);
    expect(Math.min(...xs)).toBeCloseTo(-0.3, 6);
    expect(Math.max(...xs)).toBeCloseTo(0.3, 6);
  });

  test('un pivot de groupe : ses enfants restent en place', () => {
    const { asset, door, handle } = cabinet();
    const grouped = groupNodes(asset, [door, handle]);
    const before = worldMatrix(grouped.asset, handle);
    const moved = setPivot(grouped.asset, grouped.id, [0.1, -0.2, 0.05]);
    const after = worldMatrix(moved, handle);
    after.forEach((value, i) => expect(value).toBeCloseTo(before[i]!, 9));
    expect(moved.nodes.find(node => node.id === grouped.id)!.position).not.toEqual(grouped.asset.nodes.find(node => node.id === grouped.id)!.position);
  });

  test('une pièce suit son nœud ; supprimer le nœud retire la pièce ; deux pièces sur un nœud sont refusées', () => {
    const { asset, door } = cabinet();
    const opened = withParts(asset, [{ id: 'porte', node: door, kind: 'turn', axis: 'y', travel: -100, input: 'in', seconds: 0.6 }]);
    expect(partOfNode(opened, door)?.id).toBe('porte');
    expect(removeNodes(opened, [door]).config.parts).toEqual([]);
    expect(() => withParts(asset, [
      { id: 'a', node: door, kind: 'turn', axis: 'y', travel: 90, input: 'in', seconds: 0.4 },
      { id: 'b', node: door, kind: 'turn', axis: 'y', travel: 90, input: 'in', seconds: 0.4 },
    ])).toThrow(/un nœud ne porte qu’une pièce/i);
    expect(() => withParts(asset, [{ id: 'c', node: door, kind: 'slide', axis: 'x', travel: 20, input: 'in', seconds: 0.4 }])).toThrow(/10 m/);
  });

  test('pose : la porte tourne autour de sa charnière, le corps ne bouge pas', () => {
    const { asset, door, body } = cabinet();
    const opened = withParts(asset, [{ id: 'porte', node: door, kind: 'turn', axis: 'y', travel: 90, input: 'in', seconds: 0.6 }]);
    const posed = posedMatrices(opened, new Map([['porte', 1]]));
    const hinge = transformPoint(posed.get(door)!, [0, 0, 0]);
    expect(hinge[0]).toBeCloseTo(-0.3, 6);
    // The far edge (x = +0.6 from the hinge) swings to +Z… or −Z: a quarter turn about +Y sends +X to −Z.
    const far = transformPoint(posed.get(door)!, [0.6, 0, 0]);
    expect(far[0]).toBeCloseTo(-0.3, 6);
    expect(far[2]).toBeCloseTo(0.22 - 0.6, 6);
    posed.get(body)!.forEach((value, i) => expect(value).toBeCloseTo(worldMatrix(opened, body)[i]!, 12));
    // A slide moves along the node's own axis.
    const slide = partMotion({ kind: 'slide', axis: 'z', travel: 0.3 }, 0.5);
    expect(transformPoint(slide, [0, 0, 0])).toEqual([0, 0, 0.15]);
  });

  test('compilation : un corps fixe et un nœud PIVOT_ par pièce, imbriqués comme les pièces ; le manifeste les décrit', async () => {
    const { asset, door, handle } = cabinet();
    // Handle grouped under the door: a part carried by a part.
    const doorGroup = groupNodes(asset, [door]);
    let next = { ...doorGroup.asset, nodes: doorGroup.asset.nodes.map(node => (node.id === handle ? { ...node, parent: doorGroup.id, position: transformPoint(invertOf(doorGroup.asset, doorGroup.id), node.position) } : node)) } as MeshAsset;
    next = setPivot(next, doorGroup.id, pivotPoint(next, doorGroup.id, 'left')!);
    next = withParts(next, [
      { id: 'porte', node: doorGroup.id, kind: 'turn', axis: 'y', travel: 90, input: 'in', seconds: 0.6 },
      { id: 'poignee', node: handle, kind: 'turn', axis: 'z', travel: 45, input: 'value', seconds: 0.2 },
    ]);
    const layout = partLayout(next);
    expect(layout.parts.map(bucket => [bucket.part.id, bucket.parent])).toEqual([['porte', undefined], ['poignee', 'porte']]);
    const compiled = await compileAssetGlb(next);
    expect(compiled.manifest.role).toBe('articulated');
    expect(compiled.manifest.parts.map(part => part.node)).toEqual(['PIVOT_porte', 'PIVOT_poignee']);
    const analysed = await analyseModel(buffer(compiled.bytes), 'armoire.glb', compiled.manifest);
    try {
      expect(analysed.report.errors).toEqual([]);
      const porte = findPartNode(analysed.scene, compiled.manifest.parts[0]!)!;
      const poignee = findPartNode(analysed.scene, compiled.manifest.parts[1]!)!;
      expect(porte).toBeDefined();
      // The handle's node hangs under the door's.
      let parent = poignee.parent;
      while (parent && parent !== porte) parent = parent.parent;
      expect(parent).toBe(porte);
      expect(compiled.triangles).toBe(36);
    } finally {
      analysed.dispose();
    }
  });

  test('parité : le modèle publié, posé par le rig des salles, est là où l’atelier le montre', async () => {
    const { asset, door } = cabinet();
    const part = { id: 'porte', node: door, kind: 'turn' as const, axis: 'y' as const, travel: 70, input: 'value' as const, seconds: 0.6 };
    const opened = withParts(asset, [part]);
    const compiled = await compileAssetGlb(opened);
    const analysed = await analyseModel(buffer(compiled.bytes), 'armoire.glb', compiled.manifest);
    try {
      const rig = new ModelRig(analysed.scene, compiled.manifest, []);
      for (const share of [0, 0.5, 1]) {
        rig.pose('porte', share);
        analysed.scene.updateMatrixWorld(true);
        const drawn = new Box3().setFromObject(findPartNode(analysed.scene, compiled.manifest.parts[0]!)!);
        // The atelier's pose: the door's corners through the posed matrix.
        const matrix = posedMatrices(opened, new Map([['porte', share]])).get(door)!;
        const mesh = opened.nodes.find(node => node.id === door)!.mesh!;
        const expected = new Box3();
        for (let v = 0; v < mesh.positions.length / 3; v++) expected.expandByPoint(new Vector3(...transformPoint(matrix, [mesh.positions[v * 3]!, mesh.positions[v * 3 + 1]!, mesh.positions[v * 3 + 2]!])));
        // The importer may re-centre the model: compare sizes and offsets from the fixed body.
        const body = new Box3().setFromObject(analysed.scene.getObjectByName('mesh')!);
        const bodyExpected = new Box3(new Vector3(-0.3, 0, -0.2), new Vector3(0.3, 1, 0.2));
        const offset = body.min.clone().sub(bodyExpected.min);
        expect(drawn.min.clone().sub(offset).distanceTo(expected.min)).toBeLessThan(1e-4);
        expect(drawn.max.clone().sub(offset).distanceTo(expected.max)).toBeLessThan(1e-4);
      }
    } finally {
      analysed.dispose();
    }
  });
});

describe('crans d’une pièce commandée par un nombre (document v4)', () => {
  test('écrits comme l’auteur les tape, publiés dans le manifeste, suivis par le moteur des salles', async () => {
    expect(readNotches('0 25 50 75')).toEqual({ start: 0, step: 25 });
    expect(readNotches('0 25 50 100')).toEqual({ table: [0, 25, 50, 100] });
    expect(readNotches('0; 12,5; 100')).toEqual({ table: [0, 12.5, 100] });
    expect(readNotches('0, 40, -10')).toEqual({ table: [0, 40, -10] });
    expect(readNotches('  ')).toBeUndefined();
    expect(readNotches('0 abc')).toMatch(/nombres en %/);
    expect(readNotches(Array.from({ length: 33 }, () => '1').join(' '))).toMatch(/32 au plus/);
    const { asset, door } = cabinet();
    const lever = withParts(asset, [{ id: 'porte', node: door, kind: 'turn', axis: 'y', travel: 120, input: 'value', seconds: 0.4, positions: { table: [0, 25, 100] } }]);
    const { manifest } = await compileAssetGlb(lever);
    expect(manifest.parts[0]!.positions).toEqual({ table: [0, 25, 100] });
    // The number 2 puts the door at a quarter of its swing; 3 at full swing; past the last, the last.
    expect([1, 2, 3, 4].map(n => partTarget(manifest.parts[0]!, undefined, n))).toEqual([0, 0.25, 1, 1]);
    // Without notches, nothing is written: 1 at rest, 2 at full travel.
    const plain = await compileAssetGlb(withParts(asset, [{ id: 'porte', node: door, kind: 'turn', axis: 'y', travel: 120, input: 'value', seconds: 0.4 }]));
    expect(plain.manifest.parts[0]).not.toHaveProperty('positions');
  });

  test('dans l’atelier : régler les crans, les retirer (une étape chacun)', () => {
    let n = 0;
    const model = new MeshEditorModel({ newId: () => `ast-${(++n).toString(16).padStart(16, '0')}`, now: () => NOW });
    model.addPrimitive('box');
    model.addPart();
    const id = model.asset.config.parts[0]!.id;
    expect(model.updatePart(id, { input: 'value', positions: { start: 0, step: 50 } })).toBe(true);
    expect(model.asset.config.parts[0]!.positions).toEqual({ start: 0, step: 50 });
    expect(model.updatePart(id, { positions: undefined })).toBe(true);
    expect(model.asset.config.parts[0]).not.toHaveProperty('positions');
    model.undo();
    expect(model.asset.config.parts[0]!.positions).toEqual({ start: 0, step: 50 });
  });
});

function invertOf(asset: MeshAsset, id: string) {
  // Node-space position of a world point: the inverse of the group's world matrix.
  const m = worldMatrix(asset, id);
  return [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, -m[12]!, -m[13]!, -m[14]!, 1];
}

describe('pièces mobiles dans l’atelier (M10)', () => {
  function editor() {
    let n = 0;
    let clock = 0;
    return new MeshEditorModel({ newId: () => `ast-${(++n).toString(16).padStart(16, '0')}`, now: () => NOW, clock: () => (clock += 100) });
  }

  test('rendre mobile, régler, placer le pivot, essayer, retirer : chaque étape s’annule', () => {
    const model = editor();
    model.addPrimitive('box');
    const id = model.selection.active!;
    model.configure({ label: 'Trappe' });
    expect(model.addPart()).toBe(true);
    const part = model.asset.config.parts[0]!;
    expect(part).toMatchObject({ node: id, kind: 'turn', axis: 'y', travel: 90 });
    expect(model.asset.config.role).toBe('articulated');
    // A second part on the same node: refused, with a reason.
    expect(model.addPart(id)).toBe(false);
    expect(model.message).toContain('déjà');
    expect(model.updatePart(part.id, { kind: 'slide', travel: 0.5, axis: 'x' })).toBe(true);
    expect(model.asset.config.parts[0]).toMatchObject({ kind: 'slide', travel: 0.5, axis: 'x' });
    // Out of bounds: the schema refuses it, the document is unchanged.
    const before = model.asset;
    expect(model.updatePart(part.id, { travel: 50 })).toBe(false);
    expect(model.asset).toBe(before);
    // The pivot on the bottom of the box: the node's origin moves, its faces do not.
    const node = () => model.asset.nodes.find(item => item.id === id)!;
    const y0 = node().position[1];
    expect(model.placePivot(id, 'bottom')).toBe(true);
    expect(node().position[1]).toBeLessThan(y0);
    // « Essayer »: view only, never in the document nor the history.
    const asset = model.asset;
    model.setPreview(part.id, 0.5);
    expect(model.preview.get(part.id)).toBe(0.5);
    expect(model.asset).toBe(asset);
    model.setMode('model');
    expect(model.preview.size).toBe(0);
    model.undo();
    expect(node().position[1]).toBeCloseTo(y0, 9);
    expect(model.removePart(part.id)).toBe(true);
    expect(model.asset.config.parts).toEqual([]);
    model.undo();
    expect(model.asset.config.parts).toHaveLength(1);
  });

  test('pivot sur la sélection : au centre des points choisis ; sans sélection, refusé', () => {
    const model = editor();
    model.addPrimitive('box');
    const id = model.selection.active!;
    model.setMode('model');
    expect(model.placePivot(id, 'selection')).toBe(false);
    model.setElement('face');
    const face = model.activeMesh!.faces[0]!;
    model.selectElements(id, [face.id], [], false);
    const before = worldMatrix(model.asset, id);
    const corners = face.verts.map(v => transformPoint(before, [model.activeMesh!.positions[v * 3]!, model.activeMesh!.positions[v * 3 + 1]!, model.activeMesh!.positions[v * 3 + 2]!]));
    const centre = [0, 1, 2].map(k => corners.reduce((sum, point) => sum + point[k]!, 0) / corners.length);
    expect(model.placePivot(id, 'selection')).toBe(true);
    const origin = transformPoint(worldMatrix(model.asset, id), [0, 0, 0]);
    origin.forEach((value, k) => expect(value).toBeCloseTo(centre[k]!, 6));
  });

  test('outil « Pivot » : les flèches déplacent l’origine (dans le monde), pas l’élément ; un glisser = une étape', () => {
    const { asset, door } = cabinet();
    // A door turned a quarter turn and stretched: the arrows still move the pivot along the world axes.
    const turned = migrateMeshAsset({ ...asset, nodes: asset.nodes.map(node => node.id === door ? { ...node, rotation: [0, 90, 0], scale: [1, 1.5, 1] } : node) }) as MeshAsset;
    const model = editor();
    model.open(turned);
    model.setMode('configure');
    model.select([door]);
    const corners = () => {
      const node = model.node(door)!;
      const world = worldMatrix(model.asset, door);
      return Array.from({ length: node.mesh!.positions.length / 3 }, (_, v) => transformPoint(world, [node.mesh!.positions[v * 3]!, node.mesh!.positions[v * 3 + 1]!, node.mesh!.positions[v * 3 + 2]!]));
    };
    const seen = corners();
    const start = model.pivotCenter()!;
    expect(model.movePivot([0.1, 0, 0], 'drag-1')).toBe(true);
    expect(model.movePivot([0, 0.05, 0], 'drag-1')).toBe(true);
    model.seal();
    const moved = model.pivotCenter()!;
    [0.1, 0.05, 0].forEach((step, k) => expect(moved[k]! - start[k]!).toBeCloseTo(step, 6));
    corners().forEach((point, v) => point.forEach((value, k) => expect(value).toBeCloseTo(seen[v]![k]!, 6)));
    // One step of history for the drag.
    expect(model.undoLabel).toBe('Déplacer le pivot');
    model.undo();
    model.pivotCenter()!.forEach((value, k) => expect(value).toBeCloseTo(start[k]!, 9));
    // Refused: two elements, or a locked one — said, nothing changes.
    model.select([door, model.asset.nodes[0]!.id]);
    expect(model.pivotCenter()).toBeUndefined();
    expect(model.movePivot([0.1, 0, 0])).toBe(false);
    expect(model.message).toMatch(/un seul élément/);
    model.select([door]);
    model.setLocked(door, true);
    const locked = model.asset;
    expect(model.movePivot([0.1, 0, 0])).toBe(false);
    expect(model.asset).toBe(locked);
    expect(model.message).toMatch(/verrouillé/);
  });

  test('pas plus de pièces que la limite', () => {
    const model = editor();
    for (let i = 0; i <= ASSET_PART_LIMIT; i++) model.addPrimitive('box');
    const ids = model.asset.nodes.map(node => node.id);
    for (const id of ids.slice(0, ASSET_PART_LIMIT)) expect(model.addPart(id)).toBe(true);
    expect(model.addPart(ids[ASSET_PART_LIMIT])).toBe(false);
    expect(model.asset.config.parts).toHaveLength(ASSET_PART_LIMIT);
    // Ids stay unique although the labels are the same.
    expect(new Set(model.asset.config.parts.map(part => part.id)).size).toBe(ASSET_PART_LIMIT);
  });
});

describe('appels de dessin publiés (M10)', () => {
  test('une pièce mobile est dessinée à part : un appel de plus par matériau', async () => {
    const { asset, door } = cabinet();
    const { summarize } = await import('../src/content/mesh-asset');
    // Both boxes share the default material: one call when fixed, two once the door moves.
    expect(summarize(asset).drawCalls).toBe(1);
    const opened = withParts(asset, [{ id: 'porte', node: door, kind: 'turn', axis: 'y', travel: 90, input: 'in', seconds: 0.6 }]);
    expect(summarize(opened).drawCalls).toBe(2);
    expect((await compileAssetGlb(opened)).drawCalls).toBe(2);
  });
});
