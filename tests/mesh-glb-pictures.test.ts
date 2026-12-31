// Images d'un GLB de Blender ouvert dans Meshs (docs/225). Le fichier sort vraiment de Blender :
// `tests/fixtures/models/caisse-blender.py`.
import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, test } from 'vitest';
import { assetMaterialSchema } from '../src/content/mesh-asset';
import { panelMesh, pictureExtents } from '../src/content/mesh-asset-pictures';
import { newMeshAsset } from '../src/content/mesh-asset';
import { readGlbJson, writeGlbJson } from '../src/content/glb-json';
import { sniffImage } from '../src/content/texture-import';
import { editableFromGlb } from '../src/rendering/mesh-asset/glb';
import { labUvs, type GlbPicture, type PictureKeeper } from '../src/rendering/mesh-asset/glb-pictures';

beforeAll(() => { globalThis.self ??= globalThis as never; });

const file = readFileSync(new URL('./fixtures/models/caisse-blender.glb', import.meta.url));
const buffer = (bytes: Uint8Array) => bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
const NOW = '2026-12-28T00:00:00.000Z';
const ID = 'ast-0000000000000225';

function keeper(change: Partial<PictureKeeper> = {}) {
  const seen: GlbPicture[] = [];
  const made: PictureKeeper = {
    keep: async picture => { seen.push(picture); return { texture: `tex-${String(seen.length).padStart(16, '0')}`, color: 0x336699, cutout: picture.alpha !== undefined }; },
    mean: async () => [0, 0.5, 0.25], has: async () => true, restore: async () => undefined, ...change,
  };
  return { seen, made };
}
const open = (bytes: Uint8Array, keep?: PictureKeeper) => editableFromGlb(buffer(bytes), 'Caisse', ID, NOW, keep);

describe('GLB de Blender ouvert pour être modifié', () => {
  test('chaque zone garde son image, sa répétition et ses trous', async () => {
    const { seen, made } = keeper();
    const { asset, warnings } = await open(file, made);
    const zone = (label: string) => asset.materials.find(material => material.label === label)!;
    expect(seen.map(picture => picture.label)).toEqual(['etiquette', 'carrelage', 'grille']);
    expect(seen.every(picture => sniffImage(picture.bytes) === 'png')).toBe(true);
    expect(zone('Etiquette')).toMatchObject({ color: 0x336699, picture: { kind: 'image', density: 'fine' } });
    expect(zone('Etiquette').picture).not.toHaveProperty('repeat');
    expect(zone('Carrelage').picture).toMatchObject({ repeat: 'tile' });
    expect(zone('Grille')).toMatchObject({ doubleSided: true, picture: { cutout: true } });
    expect(zone('Peinture unie').picture).toBeUndefined();
    expect(warnings.join(' ')).toContain('3 zone(s) avec leur image');
    // The boxes come back as six faces each, not twelve triangles; a face under an image has no colour of its own.
    const box = asset.nodes.find(node => node.label === 'Caisse')!.mesh!;
    expect(box.faces).toHaveLength(6);
    expect(box.faces.every(face => face.color === undefined && face.uvs?.length === 8)).toBe(true);
    // Upright: the top of a side face shows the top of the image (V = 1).
    const side = box.faces.find(face => new Set(face.verts.map(v => box.positions[v * 3 + 1]! > 0)).size === 2)!;
    expect(new Set(side.uvs)).toEqual(new Set([0, 1]));
  });

  test('sans gardien d’images, ou si une image est refusée, le modèle s’ouvre en couleur unie et le dit', async () => {
    const plain = await open(file);
    expect(plain.asset.materials.every(material => !material.picture)).toBe(true);
    expect(plain.warnings.join(' ')).toContain('Sans image, en couleur unie : « Etiquette »');
    const full = await open(file, keeper({ keep: async () => { throw new Error('Au plus 64 textures importées.'); } }).made);
    expect(full.warnings.join(' ')).toContain('Au plus 64 textures importées)');
  });

  test('teinte, reflets par image et émission par image', async () => {
    const json = readGlbJson(file) as unknown as { materials: Record<string, unknown>[] };
    json.materials[0] = {
      name: 'Etiquette', emissiveFactor: [1, 1, 1], emissiveTexture: { index: 1 }, normalTexture: { index: 1 },
      pbrMetallicRoughness: { baseColorTexture: { index: 0 }, baseColorFactor: [0.5, 1, 1, 1], metallicRoughnessTexture: { index: 1 } },
    };
    json.materials[1] = { name: 'Ecran', emissiveFactor: [1, 1, 1], emissiveTexture: { index: 1 } };
    const { seen, made } = keeper();
    const { asset, warnings } = await open(writeGlbJson(file, json as never), made);
    expect(seen[0]!.tint).toEqual([0.5, 1, 1]);
    expect(asset.materials[0]).toMatchObject({ roughness: 0.5, metalness: 0.25 });
    expect(asset.materials[0]!.emissive).toBeUndefined();
    // A screen drawn by its emission alone shows that image.
    expect(asset.materials[1]!.picture).toMatchObject({ kind: 'image' });
    expect(warnings.join(' ')).toContain('1 zone(s) avec leur relief. Images laissées de côté : lumière (emission).');
  });

  test('UV : V compté du bas, décalage, échelle et rotation du fichier appliqués', () => {
    expect(labUvs([0, 0, 1, 0.25])).toEqual([0, 1, 1, 0.75]);
    expect(labUvs([0, 1], { index: 0, extensions: { KHR_texture_transform: { offset: [0, -3], scale: [4, 4] } } })).toEqual([0, 0]);
    const turned = labUvs([1, 0], { index: 0, extensions: { KHR_texture_transform: { rotation: Math.PI / 2 } } });
    expect(turned[0]).toBeCloseTo(0);
    expect(turned[1]).toBeCloseTo(2);
  });
});

test('taille en jeu : un éclat de triangle écrasé dans l’image ne la déforme pas', () => {
  const base = newMeshAsset(ID, 'Affiche', NOW);
  const picture = assetMaterialSchema.parse({ label: 'Image', color: 0, picture: { kind: 'image', texture: 'tex-0000000000000001' } });
  const panel = panelMesh(1, 0.5);
  const mesh = { positions: [...panel.positions, 0, 2, 0, 0.05, 2, 0, 0, 2.05, 0], faces: [...panel.faces, { id: 1, verts: [4, 5, 6], material: 0, uvs: [0, 0, 1e-5, 0, 0, 0.1] }], nextFace: 2 };
  const asset = { ...base, materials: [picture], nodes: [{ id: 'n1', label: 'Mesh', kind: 'mesh' as const, position: [0, 0, 0] as [number, number, number], rotation: [0, 0, 0] as [number, number, number], scale: [1, 1, 1] as [number, number, number], mesh }] };
  const extent = pictureExtents(asset).get(picture)!;
  expect(extent.u).toBeCloseTo(1);
  expect(extent.v).toBeCloseTo(0.5);
});
