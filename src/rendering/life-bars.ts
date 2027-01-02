import * as T from 'three';

/**
 * The life bars above the characters R-01 can shoot (docs/238 § 7), loaded with its laser: flat, turned to the
 * camera, hidden by the walls like the character itself. One draw call for the whole room.
 */
const BARS = 32, PARTS = 3;
/** Metres: the bar near by, its edge, the gap above the head; and the least width kept per metre of distance. */
const SIZE = { width: 0.46, height: 0.055, edge: 0.014, above: 0.14, perMetre: 0.07 } as const;
const EDGE = new T.Color(0x07090a), EMPTY = new T.Color(0x3a4144), FULL = new T.Color(0x35d46a), HALF = new T.Color(0xf2a52b), LOW = new T.Color(0xf0392b);

export interface LifeSpot { /** The top of the character. */ readonly at: readonly [number, number, number]; readonly left: number }

export class LifeBars {
  private readonly mesh = new T.InstancedMesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ toneMapped: false, fog: false, transparent: true, depthWrite: false }), BARS * PARTS);
  private readonly at = new T.Vector3();
  private readonly right = new T.Vector3();
  private readonly place = new T.Vector3();
  private readonly size = new T.Vector3();
  private readonly matrix = new T.Matrix4();

  constructor(scene: T.Scene) {
    this.mesh.name = 'life-bars';
    this.mesh.frustumCulled = this.mesh.castShadow = this.mesh.receiveShadow = false;
    this.mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    this.mesh.renderOrder = 2;
    this.mesh.raycast = () => undefined;
    // With their colours from the start: added later, they would ask for another program.
    this.mesh.setColorAt(0, EDGE);
    this.mesh.count = 0;
    this.mesh.visible = false;
    scene.add(this.mesh);
  }

  update(spots: readonly LifeSpot[], camera: T.Camera) {
    const shown = spots.slice(0, BARS);
    this.mesh.visible = shown.length > 0;
    this.mesh.count = shown.length * PARTS;
    if (!shown.length) return;
    this.right.set(1, 0, 0).applyQuaternion(camera.quaternion);
    let index = 0;
    const put = (width: number, height: number, aside: number, colour: T.Color) => {
      this.matrix.compose(this.place.copy(this.at).addScaledVector(this.right, aside), camera.quaternion, this.size.set(width, height, 1));
      this.mesh.setMatrixAt(index, this.matrix);
      this.mesh.setColorAt(index++, colour);
    };
    for (const { at, left } of shown) {
      this.at.fromArray(at);
      this.at.y += SIZE.above;
      const scale = Math.max(1, this.at.distanceTo(camera.position) * SIZE.perMetre / SIZE.width);
      const width = SIZE.width * scale, tall = SIZE.height * scale, edge = SIZE.edge * 2 * scale, part = Math.min(1, Math.max(0, left));
      // Same depth for the three: drawn in this order, each covers the one before.
      put(width + edge, tall + edge, 0, EDGE);
      put(width, tall, 0, EMPTY);
      put(Math.max(1e-4, width * part), tall, -width * (1 - part) / 2, part > 0.5 ? FULL : part > 0.25 ? HALF : LOW);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    this.mesh.instanceColor!.needsUpdate = true;
  }

  dispose() {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
    this.mesh.dispose();
  }
}
