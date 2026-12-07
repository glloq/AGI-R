import { beforeAll, describe, expect, test } from 'vitest';
import { meshAssetSchema, newMeshAsset, summarize, type MeshAsset } from '../src/content/mesh-asset';
import { colliderBoxes, manifestColliders } from '../src/content/mesh-asset-colliders';
import { addMeshNode, colliderAround, duplicateNodes, groupNodes, mergeNodes, originToBase, setColliders } from '../src/content/mesh-asset-edit';
import type { ModelManifest } from '../src/content/model-manifest';
import { createModelPiece } from '../src/content/model-pieces';
import { roomSchema } from '../src/content/room-migrations';
import { createClosedRoom } from '../src/content/room-builder';
import { MeshEditorModel } from '../src/apps/mesh-editor/model';
import { buildPrimitive } from '../src/geometry/primitives';
import { analyseModel } from '../src/rendering/imported-model';
import { blenderAssetGlb, compileAssetGlb, editableFromGlb } from '../src/rendering/mesh-asset/glb';
import { World } from '../src/runtime/world';

/**
 * Collision boxes of a Meshs asset (lot M10, docs/53 § 7.7): not drawn, published as the model's
 * collision boxes, and what R-01 really collides with once the model is placed in a room.
 */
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
const box = (w: number, h: number, d: number) => buildPrimitive('box', { w, h, d });
const buffer = (bytes: Uint8Array) => bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;

/** A table 1.2 × 0.75 × 0.7 m: a top 5 cm thick and four legs, its base on the ground. */
function table() {
  let asset = newMeshAsset('ast-00000000000000c1', 'Table', NOW);
  const top = addMeshNode(asset, box(1.2, 0.05, 0.7), 'Plateau', { position: [0, 0.725, 0] });
  asset = top.asset;
  const legs: string[] = [];
  for (const [x, z] of [[-0.55, -0.3], [0.55, -0.3], [-0.55, 0.3], [0.55, 0.3]] as const) {
    const leg = addMeshNode(asset, box(0.06, 0.7, 0.06), 'Pied', { position: [x, 0.35, z] });
    asset = leg.asset;
    legs.push(leg.id);
  }
  return { asset, top: top.id, legs };
}

/** The table with a collision box around its top and around each leg. */
function tableWithBoxes() {
  const made = table();
  let asset = made.asset;
  for (const id of [made.top, ...made.legs]) asset = colliderAround(asset, [id], size => box(...size)).asset;
  return asset;
}

function roomWith(manifest: ModelManifest) {
  const shell = createClosedRoom('under', 'Sous la table', { width: 4, depth: 4, height: 2.5 });
  const piece = createModelPiece(shell, 'mdl-0000000000000000', manifest, 0, -0.6);
  return roomSchema.parse({ ...shell, spawn: [0, 0, 0.8], entities: [...shell.entities, piece] });
}
const manifestOf = (asset: MeshAsset) => compileAssetGlb(asset).then(result => result.manifest);

function driveForward(world: World, seconds: number) {
  for (let t = 0; t < seconds; t += 1 / 30) world.drive(1, 0, 1 / 30);
  return world.player[2];
}

describe('boîtes de collision d’un asset (M10)', () => {
  test('une boîte de collision n’est ni dessinée, ni comptée, ni dans la boîte du modèle', () => {
    const plain = table().asset;
    const asset = tableWithBoxes();
    expect(asset.nodes.filter(node => node.collider)).toHaveLength(5);
    const before = summarize(plain);
    const after = summarize(asset);
    expect(after.triangles).toBe(before.triangles);
    expect(after.size).toEqual(before.size);
    // A box sticking out does not grow the model either.
    const out = addMeshNode(asset, box(3, 0.1, 0.1), 'Barre', { position: [0, 0.5, 0] });
    const wide = setColliders(out.asset, [out.id], true);
    expect(summarize(wide).size).toEqual(before.size);
    expect(manifestColliders(wide, { size: before.size, center: before.center }).outside).toBe(1);
  });

  test('les boîtes publiées sont des fractions de la boîte du modèle', async () => {
    const asset = tableWithBoxes();
    const { manifest, bytes } = await compileAssetGlb(asset);
    expect(manifest.role).toBe('decor');
    expect(manifest.colliders).toHaveLength(5);
    const top = manifest.colliders.find(item => item.min[1] > 0.5)!;
    expect(top.min).toEqual([0, 0.7 / 0.75, 0].map(value => Math.round(value * 1e6) / 1e6));
    expect(top.max).toEqual([1, 1, 1]);
    for (const leg of manifest.colliders.filter(item => item !== top)) {
      expect(leg.min[1]).toBe(0);
      expect(leg.max[1]).toBeCloseTo(0.7 / 0.75, 6);
      expect((leg.max[0] - leg.min[0]) * 1.2).toBeCloseTo(0.06, 6);
    }
    // The importer accepts the published GLB and keeps the boxes (no COL_ node inside: the manifest carries them).
    const analysed = await analyseModel(buffer(bytes), 'Table.glb', manifest);
    try {
      expect(analysed.report.errors).toEqual([]);
      expect(analysed.manifest.colliders).toEqual(manifest.colliders);
      expect(analysed.report.triangles).toBe(summarize(asset).triangles);
    } finally {
      analysed.dispose();
    }
  });

  test('R-01 passe sous la table publiée avec ses boîtes, bute sur un pied, et pas sous la même table sans boîtes', async () => {
    const withBoxes = await manifestOf(tableWithBoxes());
    const open = new World(roomWith(withBoxes));
    expect(driveForward(open, 2.5)).toBeLessThan(-0.9);
    // In line with a leg: stopped against it.
    const leg = new World({ ...roomWith(withBoxes), spawn: [0.55, 0, 0.8] });
    expect(driveForward(leg, 2.5)).toBeGreaterThan(-0.35);
    const plain = await manifestOf(table().asset);
    expect(plain.colliders).toEqual([]);
    const solid = new World(roomWith(plain));
    expect(driveForward(solid, 2.5)).toBeGreaterThan(-0.3);
  });

  test('non publiées (et signalées) sur un objet à pièces mobiles, non solide ou d’un autre rôle', async () => {
    const asset = tableWithBoxes();
    const size = summarize(asset);
    const variants: [MeshAsset, RegExp][] = [
      [{ ...asset, config: { ...asset.config, solid: false } }, /pas solide/],
      [{ ...asset, config: { ...asset.config, role: 'switch' } }, /décor fixe/],
    ];
    for (const [variant, reason] of variants) {
      const report = manifestColliders(variant, size);
      expect(report.boxes).toEqual([]);
      expect(report.unused).toMatch(reason);
      expect((await compileAssetGlb(variant)).manifest.colliders).toEqual([]);
    }
    // « Articulé » without parts publishes a decor: the boxes are used.
    expect(manifestColliders({ ...asset, config: { ...asset.config, role: 'articulated' } }, size).boxes).toHaveLength(5);
  });

  test('règles d’édition : mesh seulement, pas une pièce mobile, 12 au plus, pas de fusion avec ce qui est dessiné', () => {
    const made = table();
    const grouped = groupNodes(made.asset, made.legs, 'Pieds');
    expect(() => setColliders(grouped.asset, [grouped.id], true)).toThrow(/pas un mesh/);
    const parted = meshAssetSchema.parse({ ...made.asset, config: { ...made.asset.config, role: 'articulated', parts: [{ id: 'plateau', node: made.top, kind: 'slide', axis: 'y', travel: 0.1 }] } });
    expect(() => setColliders(parted, [made.top], true)).toThrow(/pièce mobile/);
    const boxed = setColliders(made.asset, [made.legs[0]!], true);
    expect(() => mergeNodes(boxed, [made.legs[0]!, made.legs[1]!])).toThrow(/ne se fusionne/);
    expect(() => mergeNodes(setColliders(boxed, [made.legs[1]!], true), [made.legs[0]!, made.legs[1]!])).not.toThrow();
    // Back to a visible piece: the flag is gone from the document.
    expect(setColliders(boxed, [made.legs[0]!], false).nodes.find(node => node.id === made.legs[0])).not.toHaveProperty('collider');
    // Duplicates keep the flag, up to the engine's 12 boxes.
    let many = tableWithBoxes();
    const boxes = many.nodes.filter(node => node.collider).map(node => node.id);
    many = duplicateNodes(many, boxes).asset;
    expect(many.nodes.filter(node => node.collider)).toHaveLength(10);
    expect(() => duplicateNodes(many, boxes)).toThrow(/12 au plus/);
  });

  test('l’origine se place sous ce qui est dessiné, pas sous une boîte qui dépasse', () => {
    const made = table();
    const low = addMeshNode(made.asset, box(0.2, 0.2, 0.2), 'Butée', { position: [0, -0.5, 0] });
    const asset = originToBase(setColliders(low.asset, [low.id], true));
    expect(asset).toEqual(setColliders(low.asset, [low.id], true));
  });

  test('aller-retour Blender : COL_ dans le fichier, relu comme boîte de collision', async () => {
    const asset = tableWithBoxes();
    const bytes = await blenderAssetGlb(asset);
    // Without the embedded source (as after an edit in Blender): the COL_ nodes are read back.
    const json = new TextDecoder().decode(bytes.subarray(20, 20 + new DataView(bytes.buffer, bytes.byteOffset).getUint32(12, true)));
    expect(json).toContain('"COL_Collision 1"');
    const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
    const gltf = await new GLTFLoader().parseAsync(buffer(bytes), '');
    gltf.scene.traverse(object => { delete object.userData.agirMeshAsset; });
    const { GLTFExporter } = await import('three/addons/exporters/GLTFExporter.js');
    const stripped = await new GLTFExporter().parseAsync(gltf.scene, { binary: true }) as ArrayBuffer;
    const back = await editableFromGlb(stripped, 'Table', 'ast-00000000000000c2', NOW);
    expect(back.exact).toBe(false);
    expect(back.asset.nodes.filter(node => node.collider)).toHaveLength(5);
    expect(colliderBoxes(back.asset)).toHaveLength(5);
    expect(summarize(back.asset).triangles).toBe(summarize(asset).triangles);
  });

  test('atelier : boîte autour de la sélection, case de l’élément, une étape d’historique chacune', () => {
    const made = table();
    const model = new MeshEditorModel({ now: () => NOW, newId: () => 'ast-00000000000000c9' });
    model.open(made.asset);
    model.select([made.top]);
    expect(model.addCollider()).toBe(true);
    const added = model.selection.active!;
    expect(model.node(added)?.collider).toBe(true);
    expect(model.colliders().boxes).toHaveLength(1);
    expect(model.setCollider(false, [added])).toBe(true);
    expect(model.node(added)?.collider).toBeUndefined();
    model.undo();
    expect(model.node(added)?.collider).toBe(true);
    model.undo();
    expect(model.node(added)).toBeUndefined();
    // A group cannot be one: refused with a message, nothing changes.
    const grouped = groupNodes(made.asset, made.legs);
    model.open(grouped.asset);
    expect(model.setCollider(true, [grouped.id])).toBe(false);
    expect(model.message).toMatch(/pas un mesh/);
  });
});
