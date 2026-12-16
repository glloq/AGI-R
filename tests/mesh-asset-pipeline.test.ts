import { beforeAll, describe, expect, test } from 'vitest';
import { kitAssetIds } from '../src/content/asset-kit';
import { newMeshAsset, type MeshAsset } from '../src/content/mesh-asset';
import { addMaterial, addMeshNode, duplicateNodes, setProtected } from '../src/content/mesh-asset-edit';
import { modelManifestSchema } from '../src/content/model-manifest';
import { diagnose } from '../src/geometry/diagnostics';
import { paintFaces, extrudeFaces } from '../src/geometry/operations';
import { buildPrimitive } from '../src/geometry/primitives';
import { analyseModel } from '../src/rendering/imported-model';
import { blenderAssetGlb, compileAssetGlb, editableFromGlb, embeddedAsset } from '../src/rendering/mesh-asset/glb';
import { editableFromKit } from '../src/rendering/mesh-asset/kit-source';

beforeAll(() => {
  // GLTFExporter reads its binary chunks through FileReader, absent from Node.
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

/** Cas A (réduit) : une armoire — corps extrudé, porte peinte, deux pieds liés, un voyant émissif. */
function cabinet(): MeshAsset {
  let asset = newMeshAsset('ast-00000000000000a1', 'Armoire électrique', NOW);
  asset = { ...asset, family: 'door' };
  let body = buildPrimitive('box', { w: 0.6, h: 1.6, d: 0.4 }, { color: 0x6c7a83 });
  const front = body.faces.find(face => face.verts.every(v => body.positions[v * 3 + 2]! > 0.19))!;
  body = extrudeFaces(body, [front.id], 0.02);
  body = paintFaces(body, [front.id], 0x4f7d5c);
  const made = addMeshNode(asset, body, 'Corps', { position: [0, 0.85, 0] });
  asset = setProtected(made.asset, made.id, [front.id], true);
  const foot = addMeshNode(asset, buildPrimitive('cylinder', { r: 0.03, h: 0.05, n: 8 }), 'Pied', { position: [-0.25, 0.025, 0] });
  asset = duplicateNodes(foot.asset, [foot.id], true, [0.5, 0, 0]).asset;
  const lamp = addMaterial(asset, { label: 'Voyant', color: 0x5ee07a, roughness: 0.3, metalness: 0, emissive: 0x5ee07a });
  asset = lamp.asset;
  const light = buildPrimitive('sphere', { r: 0.03, n: 8, rings: 4 });
  asset = addMeshNode(asset, { ...light, faces: light.faces.map(face => ({ ...face, material: lamp.index })) }, 'Voyant', { position: [0.2, 1.5, 0.23] }).asset;
  return asset;
}

describe('compilation d’un asset en modèle du catalogue', () => {
  test('le GLB compilé passe l’importeur des modèles sans erreur, fusionné par matériau, source embarquée', async () => {
    const asset = cabinet();
    const compiled = await compileAssetGlb(asset);
    // One draw call per material: paint (body, feet) and the emissive lamp.
    expect(compiled.drawCalls).toBe(2);
    const analysed = await analyseModel(buffer(compiled.bytes), 'armoire.glb');
    try {
      expect(analysed.report.errors).toEqual([]);
      expect(analysed.report.meshes).toBe(2);
      expect(analysed.report.triangles).toBe(compiled.triangles);
      const manifest = modelManifestSchema.parse(analysed.manifest);
      expect(manifest.label).toBe('Armoire électrique');
      expect(manifest.size[1]).toBeCloseTo(1.65, 4);
      expect(manifest.role).toBe('decor');
    } finally {
      analysed.dispose();
    }
    // The source travels with the model (room bundles, other browsers): exact round trip.
    expect(embeddedAsset(compiled.bytes)).toEqual(asset);
  });

  test('la compilation est déterministe : mêmes octets pour la même source', async () => {
    const asset = cabinet();
    const [a, b] = await Promise.all([compileAssetGlb(asset), compileAssetGlb(asset)]);
    expect(Buffer.from(a.bytes).equals(Buffer.from(b.bytes))).toBe(true);
  });

  test('export Blender : un nœud par élément ; réimport sans source = meshes soudés, éditables, fermés', async () => {
    const asset = cabinet();
    const bytes = await blenderAssetGlb(asset);
    const back = await editableFromGlb(buffer(bytes), 'armoire', 'ast-00000000000000b2', NOW);
    expect(back.exact).toBe(true);
    expect(back.asset).toEqual(asset);
    // Without the embedded source (a file from another tool): geometry, colours and places are rebuilt.
    const { readGlbJson, rootNodes, writeGlbJson } = await import('../src/content/glb-json');
    const json = readGlbJson(bytes);
    for (const index of rootNodes(json)) delete json.nodes![index]!.extras;
    const foreign = writeGlbJson(bytes, json);
    const rebuilt = await editableFromGlb(buffer(foreign), 'armoire', 'ast-00000000000000b3', NOW);
    expect(rebuilt.exact).toBe(false);
    expect(rebuilt.asset.nodes.map(node => node.label)).toEqual(['Corps', 'Pied', 'Pied copie', 'Voyant']);
    const body = rebuilt.asset.nodes[0]!;
    expect(body.position[1]).toBeCloseTo(0.85, 6);
    expect(diagnose(body.mesh!).closed).toBe(true);
    expect(body.mesh!.faces).toHaveLength(asset.nodes[0]!.mesh!.faces.length);
    expect(body.mesh!.faces.some(face => face.color === 0x4f7d5c)).toBe(true);
  });
});

describe('kit AGI-R comme source éditable', () => {
  test.each(kitAssetIds.slice(0, 12))('« %s » devient un mesh éditable sans perdre de triangle', asset => {
    const { mesh } = editableFromKit(asset);
    expect(mesh.faces.length).toBeGreaterThan(0);
    expect(diagnose(mesh).degenerate).toEqual([]);
  });
});

test('grain : GLB sans image, même géométrie, deux copies et une zone indépendante', async () => {
  const { Mesh, MeshStandardMaterial } = await import('three');
  const { defaultGrain } = await import('../src/content/material-grain');
  const { GrainTextures } = await import('../src/rendering/material-grain');
  const { ImportedModels } = await import('../src/rendering/imported-model');
  const { ResourceLease } = await import('../src/rendering/lease');
  const { readGlbJson } = await import('../src/content/glb-json');
  const plain = cabinet();
  const grain = defaultGrain('painted');
  const asset = { ...plain, materials: plain.materials.map((material, i) => i ? material : { ...material, grain }) };
  const compiled = await compileAssetGlb(asset);
  const control = await compileAssetGlb(plain);
  expect(compiled.drawCalls).toBe(control.drawCalls);
  expect(compiled.triangles).toBe(control.triangles);
  expect(readGlbJson(compiled.bytes).images).toBeUndefined();
  expect(embeddedAsset(compiled.bytes)?.materials[0]?.grain).toEqual(grain);
  expect(compiled.manifest.grainZones).toEqual({ 0: plain.materials[0]!.label });

  const model = await analyseModel(buffer(compiled.bytes), 'armoire.glb');
  const manifest = modelManifestSchema.parse(model.manifest);
  const library = new ImportedModels();
  const textures = new GrainTextures();
  const lease = new ResourceLease();
  const key = 'mdl-0123456789abcdef';
  library.add(key, model, manifest);
  try {
    const entity = { id: 'armoire', label: 'Armoire', importedModel: key, position: [0, 0, 0], size: manifest.size, solid: true, color: '#ffffff' } as const;
    const materials = (patch: Partial<import('../src/content/room').Entity> = {}) => {
      const result: import('three').MeshStandardMaterial[] = [];
      const copy = lease.adopt(library.instantiate({ ...entity, position: [0, 0, 0], ...patch })!.object);
      textures.applyModel(copy);
      copy.traverse(node => {
        if (node instanceof Mesh && node.material instanceof MeshStandardMaterial) result.push(node.material);
      });
      return result;
    };
    const defaults = materials();
    const edited = materials({ modelGrain: 'off', modelGrainZones: { 0: 'strong' } });
    const off = materials({ modelGrainZones: { 0: 'off' } });
    expect(defaults.filter(mat => mat.userData.agiGrainPatch)).toHaveLength(1);
    expect(edited.filter(mat => mat.userData.agiGrainPatch)).toHaveLength(1);
    expect(off.filter(mat => mat.userData.agiGrainPatch)).toHaveLength(0);
    expect(edited[0]).not.toBe(defaults[0]);
    expect(materials()[0]).toBe(defaults[0]);
    expect(edited[1]).toBe(defaults[1]); // voyant untouched
  } finally { lease.dispose(); library.dispose(); textures.dispose(); }
});
