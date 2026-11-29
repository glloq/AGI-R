import { CanvasTexture, Mesh, MeshBasicMaterial, PlaneGeometry, SRGBColorSpace, Vector3, type Scene } from 'three';
import { intersectBox } from '../core/segment';
import type { World } from '../runtime/world';

export class RobotPhoto {
  private readonly canvas = document.createElement('canvas');
  revision = 0;

  get image(): HTMLCanvasElement {
    return this.canvas;
  }

  capture(source: HTMLCanvasElement) {
    const context = this.canvas.getContext('2d');
    if (!context) return false;
    const scale = Math.min(1, 768 / Math.max(source.width, source.height));
    this.canvas.width = Math.max(1, Math.round(source.width * scale));
    this.canvas.height = Math.max(1, Math.round(source.height * scale));
    context.drawImage(source, 0, 0, this.canvas.width, this.canvas.height);
    this.revision++;
    return true;
  }
}

export class PhotoProjection {
  private readonly texture: CanvasTexture;
  private readonly mesh: Mesh<PlaneGeometry, MeshBasicMaterial>;
  private loadedRevision = 0;

  constructor(private readonly photo: RobotPhoto, scene: Scene) {
    this.texture = new CanvasTexture(photo.image);
    this.texture.colorSpace = SRGBColorSpace;
    this.mesh = new Mesh(new PlaneGeometry(), new MeshBasicMaterial({ map: this.texture, toneMapped: false }));
    this.mesh.visible = false;
    scene.add(this.mesh);
  }

  place(world: World, origin: Vector3, direction: Vector3, enabled: boolean) {
    this.mesh.visible = false;
    if (!enabled || !this.photo.revision) return false;
    const end = origin.clone().addScaledVector(direction, 6);
    let fraction = 1;
    let surface: { center: number[]; size: number[] } | undefined;
    for (const entity of world.room.entities) {
      if (!entity.solid) continue;
      const center = world.position(entity);
      const hit = intersectBox(origin.toArray(), end.toArray(), center, entity.size);
      if (hit !== null && hit < fraction && hit > 0.001) {
        fraction = hit;
        surface = { center, size: entity.size };
      }
    }
    if (!surface) return false;
    const contact = origin.clone().lerp(end, fraction);
    const point = contact.toArray();
    const directionValues = direction.toArray();
    let axis: 0 | 1 | 2 = 0;
    let error = Infinity;
    for (const candidate of [0, 1, 2] as const) {
      if (Math.abs(directionValues[candidate]) < 0.001) continue;
      const faceError = Math.abs(Math.abs(point[candidate] - surface.center[candidate]!) - surface.size[candidate]! / 2);
      if (faceError < error) {
        error = faceError;
        axis = candidate;
      }
    }
    const normal = new Vector3().setComponent(axis, -Math.sign(directionValues[axis]));
    const horizontal = axis === 0 ? 2 : 0;
    const vertical = axis === 1 ? 2 : 1;
    const width = Math.max(0, surface.size[horizontal]! - 2 * Math.abs(point[horizontal] - surface.center[horizontal]!));
    const height = Math.max(0, surface.size[vertical]! - 2 * Math.abs(point[vertical] - surface.center[vertical]!));
    const aspect = this.photo.image.width / this.photo.image.height;
    const imageWidth = Math.min(width, height * aspect, 1.6);
    if (imageWidth < 0.06) return false;
    if (this.loadedRevision !== this.photo.revision) {
      this.texture.needsUpdate = true;
      this.loadedRevision = this.photo.revision;
    }
    this.mesh.scale.set(imageWidth, imageWidth / aspect, 1);
    this.mesh.position.copy(contact).addScaledVector(normal, 0.002);
    this.mesh.lookAt(this.mesh.position.clone().add(normal));
    this.mesh.visible = true;
    return true;
  }

  dispose() {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
    this.texture.dispose();
  }
}
