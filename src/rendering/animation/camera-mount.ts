import * as T from 'three';
import { cameraMountBoxes } from '../../content/camera-aim';

/** Grey of the mount (the kit's camera bracket), as vertex colours: the material is shared. */
const GREY = new T.Color('#8d979e');

/**
 * Mount of a surveillance camera (lot CM-1, greg 2026-12-12): a plate on the wall and an arm to
 * the head's pivot, two boxes merged in one mesh. It stays still while the head turns above it,
 * and turns with the entity only. Same material settings as the capsule's body (one shader).
 */
export class CameraMount {
  readonly mesh: T.Mesh;

  constructor(size: readonly number[], material: T.Material) {
    const positions: number[] = [];
    const normals: number[] = [];
    for (const box of cameraMountBoxes(size)) {
      const geometry = new T.BoxGeometry(...box.size).toNonIndexed();
      geometry.translate(...box.centre);
      positions.push(...geometry.getAttribute('position').array);
      normals.push(...geometry.getAttribute('normal').array);
      geometry.dispose();
    }
    const geometry = new T.BufferGeometry();
    geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('normal', new T.Float32BufferAttribute(normals, 3));
    geometry.setAttribute('color', new T.Float32BufferAttribute(Array.from({ length: positions.length / 3 }, () => [GREY.r, GREY.g, GREY.b]).flat(), 3));
    this.mesh = new T.Mesh(geometry, material);
    this.mesh.name = 'camera-mount';
    this.mesh.castShadow = false;
    this.mesh.receiveShadow = true;
  }

  /** Follows the entity's place and turn (not the head's); returns true when it moved. */
  update(position: T.Vector3, yaw: number, visible: boolean) {
    const changed = !this.mesh.position.equals(position) || this.mesh.rotation.y !== yaw || this.mesh.visible !== visible;
    this.mesh.position.copy(position);
    this.mesh.rotation.y = yaw;
    this.mesh.visible = visible;
    return changed;
  }

  dispose() {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
  }
}

export const cameraMountMaterial = () => new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.78, metalness: 0.05, side: T.DoubleSide });
