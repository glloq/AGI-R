import { makeWallFinish } from './wall-finish';
import { BoxGeometry, Group, Mesh, MeshStandardMaterial, type Object3D, type Texture } from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import type { RoomModel } from './glb';
import { kitAssetFor } from '../content/asset-kit';
import type { Room } from '../content/room';
import { KitLibrary } from './kit/scene';
import { buildKitPackScene, type KitPack } from './kit/pack';
import { SurfaceLibrary, type TextureSource } from './surfaces/library';
import type { ImportedModels } from './imported-model';

async function writeGlb(nodes: Object3D[], animations: RoomModel['animations'] = []) {
  const result = await new GLTFExporter().parseAsync(nodes, { binary: true, onlyVisible: false, animations });
  if (!(result instanceof ArrayBuffer)) throw new Error('Échec de l’export binaire GLB.');
  return result;
}

/**
 * Room GLB for Blender: one root per entity (agirId) holding its low-poly visual, never the
 * merged runtime batches. Indicator meshes keep `agirIndicator` so clues survive a round trip.
 * Painted faces keep their UVs and pictures; imported textures (`pictures`) are awaited first.
 * Entities drawn with an imported model (docs/36) export that model, fitted to their box.
 */
export async function exportRoomModel(room: Room, model?: RoomModel, pack?: KitPack, pictures?: TextureSource, models?: ImportedModels) {
  if (model) return writeGlb(model.scene.children, model.animations);
  const source = new Group();
  const surfaces = new SurfaceLibrary(pictures);
  const kit = new KitLibrary(surfaces);
  let wallFinish: Texture | undefined;
  // Kit geometry belongs to `kit`, pack geometry to the pack: only wall boxes are created here.
  const created: { dispose(): void }[] = [];
  try {
    for (const entity of room.entities) {
      let node: Object3D;
      // A painted surface wins over the legacy wall finish, as in the game view.
      if (entity.finish && !entity.model && !entity.surface) {
        node = new Group();
        const geometry = new BoxGeometry(...entity.size);
        const material = new MeshStandardMaterial({ color: entity.color, map: wallFinish ??= makeWallFinish() });
        created.push(geometry, material);
        node.add(new Mesh(geometry, material));
      } else {
        const own = entity.mechanism?.type === 'decal' ? undefined : models?.instantiate(entity);
        own?.rig?.dispose();
        node = own?.object ?? pack?.instantiate(entity) ?? kit.instantiate(entity).object;
      }
      node.name = entity.id;
      node.userData = {
        agirId: entity.id, agirRole: entity.solid ? 'solid' : 'mesh', agirVersion: 2, agirAsset: kitAssetFor(entity),
        ...(entity.importedModel ? { agirModelId: entity.importedModel } : {}),
      };
      node.position.set(...entity.position);
      source.add(node);
    }
    await surfaces.ready();
    return await writeGlb(source.children);
  } finally {
    for (const resource of created) resource.dispose();
    wallFinish?.dispose();
    kit.dispose();
  }
}

/** Every kit asset at its reference size, ready to be remodelled in Blender. */
export async function exportKitPack() {
  const { scene, dispose } = buildKitPackScene();
  try {
    return await writeGlb(scene.children);
  } finally {
    dispose();
  }
}

