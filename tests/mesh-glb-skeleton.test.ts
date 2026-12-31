// Squelette et relief d'un GLB de Blender dans Meshs (docs/225, ADR 0321). Le fichier sort vraiment
// de Blender : `tests/fixtures/models/bras-blender.py`.
import { readFileSync } from 'node:fs';
import { AnimationMixer, LoopOnce, Mesh, SkinnedMesh, Vector3, type Object3D } from 'three';
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { beforeAll, describe, expect, test } from 'vitest';
import { readGlbJson, writeGlbJson } from '../src/content/glb-json';
import { checkMeshAsset, type MeshAsset } from '../src/content/mesh-asset';
import { ungroup } from '../src/content/mesh-asset-edit';
import { modelManifestSchema } from '../src/content/model-manifest';
import { withoutAuthorSource } from '../src/content/model-source';
import { faceNormal } from '../src/geometry/mesh';
import { nearestShares, transferWeights } from '../src/geometry/skin-weights';
import { MeshEditorModel } from '../src/apps/mesh-editor/model';
import { assetManifest, blenderAssetGlb, compileAssetGlb, editableFromGlb } from '../src/rendering/mesh-asset/glb';
import { analyseModel, ModelRig } from '../src/rendering/imported-model';
import type { GlbPicture, PictureKeeper } from '../src/rendering/mesh-asset/glb-pictures';

beforeAll(() => {
  globalThis.self ??= globalThis as never;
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

const file = readFileSync(new URL('./fixtures/models/bras-blender.glb', import.meta.url));
const buffer = (bytes: Uint8Array) => bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
const NOW = '2026-12-30T00:00:00.000Z';
const ID = 'ast-0000000000000321';
const open = (bytes: Uint8Array = file, keep?: PictureKeeper) => editableFromGlb(buffer(bytes), 'Bras', ID, NOW, keep);
const load = (bytes: Uint8Array) => new GLTFLoader().parseAsync(buffer(bytes), '');
/** Without images: Node draws none. */
const plain = () => {
  const json = readGlbJson(file) as unknown as Record<string, unknown> & { materials: Record<string, unknown>[] };
  json.materials = json.materials.map(material => ({ name: material.name }));
  for (const key of ['textures', 'images', 'samplers']) delete json[key];
  return writeGlbJson(file, json as never);
};

/** Every point of the shape, `clip` played up to its end. */
function posed(gltf: GLTF, clip?: string) {
  if (clip) {
    const mixer = new AnimationMixer(gltf.scene);
    const action = mixer.clipAction(gltf.animations.find(item => item.name === clip)!);
    action.setLoop(LoopOnce, 1);
    action.clampWhenFinished = true;
    action.play();
    mixer.update(10);
  }
  gltf.scene.updateMatrixWorld(true);
  const points: Vector3[] = [];
  gltf.scene.traverse((object: Object3D) => {
    if (!(object instanceof Mesh)) return;
    for (let v = 0; v < object.geometry.getAttribute('position').count; v++) points.push(object.getVertexPosition(v, new Vector3()).applyMatrix4(object.matrixWorld));
  });
  return points;
}
const gap = (from: Vector3[], to: Vector3[]) => Math.max(...from.map(a => Math.min(...to.map(b => a.distanceTo(b)))));

describe('Modèle à squelette', () => {
  let asset: MeshAsset;
  let warnings: string[];
  beforeAll(async () => { ({ asset, warnings } = await open(plain())); });

  test('s’ouvre au repos, squelette et animations gardés', () => {
    checkMeshAsset(asset);
    expect(asset.skin).toMatchObject({ bones: 2, clips: [{ name: 'Plier', input: 'in' }, { name: 'Pencher', input: 'in' }] });
    expect(asset.nodes.map(node => node.label)).toEqual(['Squelette', 'Bras', 'Pince']);
    expect(asset.nodes.slice(1).every(node => node.parent === asset.skin!.node)).toBe(true);
    // The cube comes back as six faces.
    expect(asset.nodes[2]!.mesh!.faces).toHaveLength(6);
    expect(warnings.join(' ')).toContain('Squelette gardé (2 os, 2 animation(s))');
  });

  test('publié ou exporté sans être touché, chaque pose est celle de Blender', async () => {
    const { bytes, manifest } = await compileAssetGlb(asset);
    expect(manifest.role).toBe('articulated');
    expect(manifest.clips.map(clip => clip.id)).toEqual(asset.skin!.clips.map(clip => clip.id));
    const exported = await blenderAssetGlb(asset);
    for (const [index, clip] of asset.skin!.clips.entries()) {
      const truth = posed(await load(plain()), ['Plier', 'Pencher'][index]);
      for (const made of [bytes, exported]) {
        const points = posed(await load(made), clip.id);
        expect(gap(truth, points)).toBeLessThan(1e-3);
        expect(gap(points, truth)).toBeLessThan(1e-3);
      }
    }
    expect(gap(posed(await load(plain())), posed(await load(bytes)))).toBeLessThan(1e-3);
    // One mesh per zone, all on the same bones.
    let skinned = 0;
    (await load(bytes)).scene.traverse(object => { if (object instanceof SkinnedMesh) skinned++; });
    expect(skinned).toBe(2);
  });

  test('en jeu, chaque animation suit sa commande sans freiner l’autre', async () => {
    const { bytes } = await compileAssetGlb(asset);
    const model = await analyseModel(buffer(bytes), 'bras.glb');
    expect(model.report.errors).toEqual([]);
    const manifest = modelManifestSchema.parse(model.manifest);
    const rig = new ModelRig(model.scene, manifest, model.animations);
    rig.pose(manifest.clips[0]!.id, 1);
    const points = (scene: Object3D) => posed({ scene, animations: [] } as never);
    const truth = posed(await load(plain()), 'Plier');
    expect(gap(points(model.scene), truth)).toBeLessThan(1e-3);
    expect(gap(truth, points(model.scene))).toBeLessThan(1e-3);
  });

  test('modifié : la pince agrandie et le groupe déplacé suivent toujours l’os', async () => {
    const edited = structuredClone(asset);
    edited.nodes[2]!.scale = edited.nodes[2]!.scale.map(value => value * 1.2) as never;
    edited.nodes[0]!.position = [5, 0, 0];
    const still = posed(await load((await compileAssetGlb(edited)).bytes));
    const bent = posed(await load((await compileAssetGlb(edited)).bytes), asset.skin!.clips[0]!.id);
    const original = posed(await load(plain()), 'Plier');
    const reach = (points: Vector3[]) => Math.max(...points.map(point => Math.abs(point.z)));
    expect(reach(still)).toBeLessThan(0.3);
    expect(reach(bent)).toBeGreaterThan(reach(original));
    expect(reach(bent)).toBeLessThan(reach(original) + 0.1);
    expect(bent.every(point => Math.abs(point.x - 5) < 0.3)).toBe(true);
    // The grip stays a box: its points all follow one bone.
    const [grip] = [bent.slice(-24)];
    expect(Math.max(...grip.map(a => Math.max(...grip.map(b => a.distanceTo(b)))))).toBeCloseTo(0.48 * Math.sqrt(3), 2);
  });

  test('commandes des animations, retrait, groupe protégé', () => {
    const model = new MeshEditorModel({ newId: () => ID, now: () => NOW }, asset);
    const [first, second] = asset.skin!.clips;
    model.updateSkinClip(first!.id, { input: 'value', positions: { table: [0, 0.5, 1] } });
    expect(assetManifest(model.asset).clips[0]).toMatchObject({ input: 'value', positions: { table: [0, 0.5, 1] } });
    model.removeSkinClip(second!.id);
    expect(model.asset.skin!.clips).toHaveLength(1);
    expect(() => ungroup(asset, asset.skin!.node)).toThrow();
    model.removeSkin();
    expect(model.asset.skin).toBeUndefined();
    model.undo();
    expect(model.asset.skin!.clips).toHaveLength(1);
  });

  test('le jeu exporté n’emporte pas le document de l’auteur', async () => {
    const { bytes, manifest } = await compileAssetGlb(asset);
    const light = withoutAuthorSource(bytes);
    expect(light.length).toBeLessThan(bytes.length / 2);
    expect(JSON.stringify(readGlbJson(light))).not.toContain('agirMeshAsset');
    expect((await load(light)).animations.map(clip => clip.name)).toEqual(manifest.clips.map(clip => clip.id));
    expect(withoutAuthorSource(file)).toEqual(file);
  });
});

describe('Relief d’un GLB', () => {
  const keeper = (seen: GlbPicture[]): PictureKeeper => ({
    keep: async picture => { seen.push(picture); return { texture: `tex-${String(seen.length).padStart(16, '0')}`, color: 0x808080, cutout: false }; },
    mean: async () => [0, 0.5, 0.25], has: async () => true, restore: async () => undefined,
  });

  test('gardé avec sa force, sous une image ou seul', async () => {
    const seen: GlbPicture[] = [];
    const { asset, warnings } = await open(file, keeper(seen));
    const zone = (label: string) => asset.materials.find(material => material.label === label)!;
    expect(zone('Bandes').picture).toMatchObject({ kind: 'image' });
    expect(zone('Bandes').relief!.strength).toBeCloseTo(0.8);
    expect(zone('Acier').picture).toBeUndefined();
    expect(zone('Acier').relief!.strength).toBeCloseTo(1.5);
    expect(seen.map(picture => picture.label)).toEqual(expect.arrayContaining(['bandes', 'rivets']));
    expect(asset.nodes[2]!.mesh!.faces.every(face => face.uvs?.length === 8)).toBe(true);
    expect(warnings.join(' ')).toContain('2 zone(s) avec leur relief');
    expect(warnings.join(' ')).not.toContain('normal map');
  });

  test('posé par d’autres UV que l’image : laissé de côté et dit', async () => {
    const json = readGlbJson(file) as unknown as { materials: { normalTexture: Record<string, unknown> }[] };
    json.materials[0]!.normalTexture.extensions = { KHR_texture_transform: { scale: [3, 3] } };
    const { asset, warnings } = await open(writeGlbJson(file, json as never), keeper([]));
    expect(asset.materials.find(material => material.label === 'Bandes')!.relief).toBeUndefined();
    expect(warnings.join(' ')).toContain('relief posé autrement que l’image');
  });
});

describe('Poids repris de la surface d’origine', () => {
  const quad = (z: number, turn: boolean) => ({ positions: [0, 0, z, 1, 0, z, 1, 1, z, 0, 1, z], indices: turn ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3] });

  test('part de chaque coin au point le plus proche', () => {
    expect(nearestShares([0.25, 0.25, 3], [0, 0, 0], [1, 0, 0], [0, 1, 0])).toEqual([0.5, 0.25, 0.25]);
    expect(nearestShares([5, -1, 0], [0, 0, 0], [1, 0, 0], [0, 1, 0])).toEqual([0, 1, 0]);
  });

  test('deux pièces dos à dos ne se mélangent pas', () => {
    const [front, back] = [quad(0, false), quad(0, true)];
    const surface = {
      positions: [...front.positions, ...back.positions], indices: [...front.indices, ...back.indices.map(i => i + 4)],
      joints: Array.from({ length: 32 }, (_, i) => (i % 4 ? 0 : i < 16 ? 1 : 2)), weights: Array.from({ length: 32 }, (_, i) => (i % 4 ? 0 : 1)),
    };
    for (const [verts, bone] of [[[0, 1, 2, 3], 1], [[0, 3, 2, 1], 2]] as const) {
      const mesh = { positions: front.positions, faces: [{ id: 0, verts: [...verts], material: 0 }], nextFace: 1 };
      expect(faceNormal(mesh, mesh.faces[0]!)[2]).toBeCloseTo(bone === 1 ? 1 : -1);
      const { joints, weights } = transferWeights(mesh, surface);
      expect([0, 4, 8, 12].map(i => joints[i])).toEqual([bone, bone, bone, bone]);
      expect([0, 4, 8, 12].map(i => weights[i])).toEqual([1, 1, 1, 1]);
    }
  });
});
