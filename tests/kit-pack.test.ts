import { beforeAll, expect, test } from 'vitest';
import { Box3, BoxGeometry, Group, Mesh, MeshStandardMaterial, Vector3 } from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { kitAssetIds } from '../src/content/asset-kit';
import { kitAssets } from '../src/content/kit-catalog';
import { kitGalleryRoom } from '../src/content/kit-gallery';
import { roomSchema } from '../src/content/room-migrations';
import { importRoomModel } from '../src/rendering/glb';
import { exportKitPack, exportRoomModel } from '../src/rendering/glb-export';
import { loadAllKitAssets } from '../src/rendering/kit/decor-lots';
import { buildKitPackScene, parseKitPack } from '../src/rendering/kit/pack';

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

/** Gallery without textured walls: the wall finish needs a DOM canvas. */
function galleryWithoutFinish() {
  const room = kitGalleryRoom();
  return roomSchema.parse({ ...room, entities: room.entities.map(entity => ({ ...entity, finish: undefined })) });
}

test('exporte la salle avec les visuels du kit et conserve agirId, agirAsset et les indicateurs', async () => {
  const room = galleryWithoutFinish();
  const bytes = await exportRoomModel(room);
  const model = await importRoomModel(bytes, room);
  try {
    expect(model.nodes.size).toBe(room.entities.length);
    expect(model.nodes.get('barrel')?.userData.agirAsset).toBe('barrel');
    expect(model.nodes.get('lamp')?.userData.agirAsset).toBe('signal-lamp');
    const marked: string[] = [];
    model.nodes.get('lamp')!.traverse(node => { if (node.userData.agirIndicator) marked.push(node.name); });
    expect(marked.length).toBe(1);
    let triangles = 0;
    model.nodes.get('rack')!.traverse(node => {
      if (node instanceof Mesh) triangles += (node.geometry.index?.count ?? node.geometry.getAttribute('position').count) / 3;
    });
    expect(triangles).toBeGreaterThan(12);
  } finally {
    model.dispose();
  }
});

test('le pack du kit fait l’aller-retour et s’ajuste à la boîte de chaque entité', async () => {
  const pack = await parseKitPack(await exportKitPack());
  try {
    expect(pack.assets.sort()).toEqual([...kitAssetIds].sort());
    const room = galleryWithoutFinish();
    const barrel = room.entities.find(entity => entity.id === 'barrel')!;
    const stretched = { ...barrel, size: [1, 2, 1] as [number, number, number] };
    const object = pack.instantiate(stretched)!;
    object.updateMatrixWorld(true);
    const size = new Box3().setFromObject(object).getSize(new Vector3());
    expect(size.x).toBeLessThanOrEqual(1.0001);
    expect(size.y).toBeLessThanOrEqual(2.0001);
    expect(size.y).toBeGreaterThan(1.9);
    const crank = room.entities.find(entity => entity.id === 'crank')!;
    expect(pack.instantiate(crank)).toBeDefined();
    const sideways = { ...crank, mechanism: { type: 'crank', axis: 'x', stops: 8 } } as typeof crank;
    expect(pack.instantiate(sideways)).toBeUndefined();
  } finally {
    pack.dispose();
  }
});

async function packOf(root: Group) {
  const result = await new GLTFExporter().parseAsync([root], { binary: true });
  return result as ArrayBuffer;
}

test('refuse un pack avec un asset inconnu, hors boîte ou sans racine', async () => {
  const unknown = new Group();
  unknown.userData = { agirAsset: 'piano' };
  unknown.add(new Mesh(new BoxGeometry(0.1, 0.1, 0.1), new MeshStandardMaterial()));
  await expect(parseKitPack(await packOf(unknown))).rejects.toThrow('inconnu');

  const oversized = new Group();
  oversized.userData = { agirAsset: 'barrel' };
  const [w, h, d] = kitAssets.barrel.size;
  oversized.add(new Mesh(new BoxGeometry(w * 2, h, d), new MeshStandardMaterial()));
  await expect(parseKitPack(await packOf(oversized))).rejects.toThrow('hors de sa boîte');

  const empty = new Group();
  empty.add(new Mesh(new BoxGeometry(0.1, 0.1, 0.1), new MeshStandardMaterial()));
  await expect(parseKitPack(await packOf(empty))).rejects.toThrow('Aucune racine');
});

test('le pack de kit n’exporte aucun sommet NaN (Blender refuse ses bornes d’accesseur)', () => {
  const { scene, dispose } = buildKitPackScene();
  try {
    const broken: string[] = [];
    for (const root of scene.children) root.traverse(node => {
      if (node instanceof Mesh && [...node.geometry.getAttribute('position').array as Float32Array].some(Number.isNaN)) broken.push(root.name);
    });
    expect(broken).toEqual([]);
  } finally {
    dispose();
  }
});

test('ignore dans un ancien pack un asset retiré du kit', async () => {
  const root = new Group();
  const retired = new Group();
  retired.userData = { agirAsset: 'shadow-glyph' };
  retired.add(new Mesh(new BoxGeometry(0.1, 0.1, 0.02), new MeshStandardMaterial()));
  const barrel = new Group();
  barrel.userData = { agirAsset: 'barrel' };
  barrel.add(new Mesh(new BoxGeometry(0.2, 0.2, 0.2), new MeshStandardMaterial()));
  root.add(retired, barrel);
  const pack = await parseKitPack(await packOf(root));
  try {
    expect(pack.assets).toEqual(['barrel']);
  } finally {
    pack.dispose();
  }
});

test('le pack exporté se réimporte avec les vrais modèles, lots de décor chargés', async () => {
  // Without its lot an object is a plain box, which always fits: the Lab exports the drawn models.
  await loadAllKitAssets();
  const pack = await parseKitPack(await exportKitPack());
  expect(pack.assets.length).toBe(kitAssetIds.length);
  pack.dispose();
}, 60_000);
