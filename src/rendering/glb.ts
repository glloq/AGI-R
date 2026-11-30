import { Mesh, Texture, type AnimationClip, type Object3D } from 'three';
import { disposeModel, validateGlb } from './glb-core';

export { disposeModel, validateGlb };
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import type { Room } from '../content/room';

export class RoomModel {
  readonly nodes = new Map<string, Object3D>();

  constructor(readonly scene: Object3D, readonly animations: AnimationClip[]) {
    for (const node of scene.children) {
      const id: unknown = node.userData.agirId;
      if (typeof id !== 'string') continue;
      if (this.nodes.has(id)) throw new Error(`Identifiant GLB dupliqué : ${id}`);
      this.nodes.set(id, node);
    }
  }

  validate(room: Room) {
    const missing = room.entities.filter(entity => !this.nodes.has(entity.id));
    if (missing.length) throw new Error(`Racines agirId manquantes : ${missing.map(entity => entity.id).join(', ')}`);
  }

  dispose() {
    disposeModel(this.scene);
  }
}

export async function importRoomModel(bytes: ArrayBuffer, room: Room) {
  validateGlb(bytes);
  const gltf = await new GLTFLoader().parseAsync(bytes, '');
  try {
    gltf.scene.traverse(object => {
      if (!(object instanceof Mesh)) return;
      for (const material of Array.isArray(object.material) ? object.material : [object.material]) {
        for (const value of Object.values(material)) {
          if (value instanceof Texture && Math.max(value.image?.width ?? 0, value.image?.height ?? 0) > 4096) {
            throw new Error('Texture GLB supérieure à 4096 pixels.');
          }
        }
      }
    });
    const model = new RoomModel(gltf.scene, gltf.animations);
    model.validate(room);
    return model;
  } catch (error) {
    disposeModel(gltf.scene);
    throw error;
  }
}
