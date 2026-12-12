import * as T from 'three';

/** Opacity of the cone while the camera sees nothing, and while it sees R-01. */
const IDLE = 0.07;
const SEEN = 0.18;

/**
 * Field of view of a surveillance camera (docs/engine/29): an open translucent cone from the lens
 * along the head's front, as long as the camera's range. It follows the head's pose; it writes no
 * depth and casts no shadow, so walls and the floor cut it where they stand.
 */
export class ViewCone {
  readonly mesh: T.Mesh;
  private readonly material: T.MeshBasicMaterial;
  private seen = false;

  constructor(range: number, halfAngle: number, color = 0xff3b30) {
    const geometry = new T.ConeGeometry(range * Math.tan(halfAngle), range, 16, 1, true);
    // Apex at the lens, opening along +z (the head's front).
    geometry.translate(0, -range / 2, 0);
    geometry.rotateX(-Math.PI / 2);
    this.material = new T.MeshBasicMaterial({ color, transparent: true, opacity: IDLE, depthWrite: false, side: T.DoubleSide });
    this.mesh = new T.Mesh(geometry, this.material);
    this.mesh.name = 'view-cone';
    this.mesh.castShadow = false;
    this.mesh.receiveShadow = false;
    this.mesh.renderOrder = 2;
  }

  /** Follows the head; returns true when the picture changed. */
  update(object: T.Object3D, visible: boolean, seen: boolean) {
    let changed = this.mesh.visible !== visible || this.seen !== seen ||
      !this.mesh.position.equals(object.position) || !this.mesh.quaternion.equals(object.quaternion);
    this.mesh.visible = visible;
    this.mesh.position.copy(object.position);
    this.mesh.quaternion.copy(object.quaternion);
    if (this.seen !== seen) {
      this.seen = seen;
      this.material.opacity = seen ? SEEN : IDLE;
      changed = true;
    }
    return changed;
  }

  dispose() {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.material.dispose();
  }
}
