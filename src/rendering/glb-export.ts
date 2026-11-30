import { makeWallFinish } from './wall-finish';
import { BoxGeometry, Group, Mesh, MeshStandardMaterial, type Texture } from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { disposeModel } from './glb-core';
import type { RoomModel } from './glb';
import type { Room } from '../content/room';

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
