import { makeWallFinish } from './wall-finish';
import { BoxGeometry, Group, Mesh, MeshStandardMaterial, Texture, type AnimationClip, type Object3D } from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import type { Room } from '../content/room';

const MAX_BYTES = 25 * 1024 * 1024;

export function validateGlb(bytes: ArrayBuffer) {
  if (bytes.byteLength < 20 || bytes.byteLength > MAX_BYTES) throw new Error('Taille GLB invalide (maximum 25 Mio).');
  const header = new DataView(bytes);
  const size = header.getUint32(12, true);
  if (header.getUint32(0, true) !== 0x46546c67 || header.getUint32(4, true) !== 2 ||
      header.getUint32(8, true) !== bytes.byteLength || header.getUint32(16, true) !== 0x4e4f534a ||
      size > bytes.byteLength - 20) throw new Error('En-tête GLB 2.0 invalide.');
  const json: unknown = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(new Uint8Array(bytes, 20, size)));
  const pending = [json];
  while (pending.length) {
    const value = pending.pop();
    if (!value || typeof value !== 'object') continue;
    for (const [key, child] of Object.entries(value)) {
      if (key === 'uri') throw new Error('Les données GLB doivent être intégrées dans le fichier.');
      pending.push(child);
    }
  }
}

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

export function disposeModel(scene: Object3D) {
  const resources = new Set<{ dispose(): void }>();
  const images = new Set<ImageBitmap>();
  scene.traverse(object => {
    if (!(object instanceof Mesh)) return;
    resources.add(object.geometry);
    for (const material of Array.isArray(object.material) ? object.material : [object.material]) {
      resources.add(material);
      for (const value of Object.values(material)) {
        if (!(value instanceof Texture)) continue;
        resources.add(value);
        if (typeof ImageBitmap !== 'undefined' && value.image instanceof ImageBitmap) images.add(value.image);
      }
    }
  });
  for (const resource of resources) resource.dispose();
  for (const image of images) image.close();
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

export async function exportRoomModel(room: Room, model?: RoomModel) {
  const source = model?.scene ?? new Group();
  if (!model) {
    let wallFinish: Texture | undefined;
    for (const entity of room.entities) {
      const node = new Group();
      node.name = entity.id;
      node.userData = { agirId: entity.id, agirRole: entity.solid ? 'solid' : 'mesh', agirVersion: 1 };
      node.position.set(...entity.position);
      node.add(new Mesh(new BoxGeometry(...entity.size), new MeshStandardMaterial({ color: entity.color, map: entity.finish ? (wallFinish ??= makeWallFinish()) : null })));
      source.add(node);
    }
  }
  try {
    const result = await new GLTFExporter().parseAsync(source.children, {
      binary: true, onlyVisible: false, animations: model?.animations ?? [],
    });
    if (!(result instanceof ArrayBuffer)) throw new Error('Échec de l’export binaire GLB.');
    return result;
  } finally {
    if (!model) disposeModel(source);
  }
}
