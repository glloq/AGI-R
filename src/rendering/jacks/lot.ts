import * as T from 'three';
import type { Entity } from '../../content/room';
import type { JackPose } from '../../runtime/jacks';
import type { RobotRig } from '../robot-rig';

/** Parts of one jack: its foot, its cylinder, its rod, its joint under the deck. */
const PARTS = 4;
const STEEL = new T.Color(0x4a5259), PAINT = new T.Color(0xe0a21c), ROD = new T.Color(0xd5dbe0);
const UP = new T.Vector3(0, 1, 0);
/** Decks of one room the lot can hold. */
const MOST = 16;

/**
 * The jacks of the platforms of a room (docs/195): one draw call for all of them. Three pairs of feet
 * stand round the deck, the front left free for R-01 to drive on; with six jacks the rods cross in
 * triangles (a Stewart platform), with three they stand alone. The deck itself is the platform of the room.
 */
export class JackLot {
  readonly mesh: T.InstancedMesh;
  private count = 0;
  private readonly quaternion = new T.Quaternion();
  private readonly turn = new T.Quaternion();
  private readonly normal = new T.Vector3();
  private readonly from = new T.Vector3();
  private readonly to = new T.Vector3();
  private readonly along = new T.Vector3();
  private readonly spot = new T.Vector3();
  private readonly size = new T.Vector3();
  private readonly spin = new T.Quaternion();
  private readonly matrix = new T.Matrix4();

  constructor(scene: T.Object3D, material: T.Material) {
    const geometry = new T.CylinderGeometry(1, 1, 1, 10).toNonIndexed();
    geometry.setAttribute('color', new T.Float32BufferAttribute(new Float32Array(geometry.getAttribute('position').count * 3).fill(1), 3));
    this.mesh = new T.InstancedMesh(geometry, material, MOST * 6 * PARTS);
    this.mesh.name = 'agi-jacks';
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
    scene.add(this.mesh);
  }

  private readonly level = new T.Quaternion();
  /** Share of the deck's lean R-01's picture takes: a few pictures to get to all of it. */
  private hold = 0;
  /**
   * On a deck, R-01's picture (`body`) lies along it, in the frame of its heading; its body and its
   * head lean back towards the vertical (`rig.balance`; no rig: it does not react). Off it, it
   * comes back upright. Returns whether the picture changes.
   */
  lean(body: T.Quaternion, normal: readonly [number, number, number] | undefined, heading: T.Quaternion, rig: RobotRig | undefined) {
    if (!normal && body.w === 1) return false;
    this.along.set(...(normal ?? [0, 1, 0])).applyQuaternion(this.level.copy(heading).invert());
    this.level.setFromUnitVectors(UP, this.along);
    // Four pictures to take the lean, then it carries its tracks exactly; leaving it, a tenth of a second.
    this.hold = normal ? Math.min(1, this.hold + 0.25) : 0;
    body.slerp(this.level, this.hold || 0.35);
    if (!normal && body.angleTo(this.level) < 0.02) body.identity();
    // Nose up and right side up, as the suspension counts them.
    rig?.balance?.(Math.atan2(this.along.z, this.along.y), Math.atan2(-this.along.x, this.along.y));
    return true;
  }

  begin() {
    this.count = 0;
  }

  /** Lays `object`, the deck, as `pose` says (at rest in the editor: `undefined`), and draws its jacks. Returns whether the deck moved. */
  pose(entity: Entity, object: T.Object3D, pose: Readonly<JackPose> | undefined) {
    const [w, thick, d] = entity.size, half = thick / 2;
    const [x, y, z] = pose ? [entity.position[0] + pose.sx, pose.y, entity.position[2] + pose.sz] : [object.position.x, object.position.y + half, object.position.z];
    this.normal.set(-(pose?.gx ?? 0), 1, -(pose?.gz ?? 0)).normalize();
    this.quaternion.setFromUnitVectors(UP, this.normal).multiply(this.turn.setFromAxisAngle(UP, pose?.yaw ?? 0));
    if (pose) object.position.set(x, y, z).addScaledVector(this.normal, -half);
    const base = object.userData.agiBase as T.Quaternion | undefined ?? (object.userData.agiBase = object.quaternion.clone()) as T.Quaternion;
    this.turn.copy(this.quaternion).multiply(base);
    const moved = Math.abs(object.quaternion.dot(this.turn)) < 1 - 1e-9;
    object.quaternion.copy(this.turn);
    if (!object.visible || !entity.jacks || this.count + 6 * PARTS > MOST * 6 * PARTS) return moved;
    const height = entity.form?.params.h ?? thick;
    const floor = entity.position[1] + half - height + (pose ? 0 : object.position.y - entity.position[1]);
    const thin = Math.max(0.014, Math.min(0.03, Math.min(w, d) * 0.018));
    // Three stations: the back, then the two front corners (the front is −z, turned with the deck).
    for (let station = 0; station < 3; station++) {
      const middle = ([90, 215, 325][station]! - 90 * (entity.yaw ?? 0)) * Math.PI / 180;
      for (const side of entity.jacks.count === 6 ? [-1, 1] : [0]) {
        // Feet close together below, wide apart above: two neighbours meet under the deck.
        this.around(this.from, middle + side * 0.16, w / 2 + 0.14, d / 2 + 0.14, 0).add(this.spot.set(entity.position[0], floor + thin, entity.position[2]));
        if (!pose) {
          this.from.x += object.position.x - entity.position[0];
          this.from.z += object.position.z - entity.position[2];
        }
        this.around(this.to, middle + side * 0.62, w / 2 - thin * 2, d / 2 - thin * 2, -thick - thin * 0.4).applyQuaternion(this.quaternion).add(this.spot.set(x, y, z));
        this.jack(thin);
      }
    }
    return moved;
  }

  /** A point on the edge of a rectangle, `angle` round from the right. */
  private around(out: T.Vector3, angle: number, halfW: number, halfD: number, y: number) {
    const c = Math.cos(angle), s = Math.sin(angle);
    const reach = Math.min(halfW / Math.max(1e-6, Math.abs(c)), halfD / Math.max(1e-6, Math.abs(s)));
    return out.set(c * reach, y, s * reach);
  }

  private jack(thin: number) {
    const length = this.along.subVectors(this.to, this.from).length();
    this.along.divideScalar(length);
    this.spin.setFromUnitVectors(UP, this.along);
    // The cylinder keeps its length; the rod comes out of it as far as the deck asks.
    const barrel = Math.min(length * 0.92, Math.max(0.16, thin * 11));
    this.part(this.spot.copy(this.from), this.size.set(thin * 2, thin * 1.6, thin * 2), STEEL, true);
    this.part(this.spot.copy(this.from).addScaledVector(this.along, barrel / 2), this.size.set(thin * 1.35, barrel, thin * 1.35), PAINT);
    this.part(this.spot.copy(this.from).addScaledVector(this.along, length / 2), this.size.set(thin * 0.7, length, thin * 0.7), ROD);
    this.part(this.spot.copy(this.to), this.size.set(thin * 1.3, thin * 2.2, thin * 1.3), STEEL);
  }

  private part(at: T.Vector3, size: T.Vector3, color: T.Color, upright = false) {
    this.matrix.compose(at, upright ? this.turn.identity() : this.spin, size);
    this.mesh.setMatrixAt(this.count, this.matrix);
    this.mesh.setColorAt(this.count++, color);
  }

  end() {
    this.mesh.count = this.count;
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }

  dispose() {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.dispose();
  }
}
