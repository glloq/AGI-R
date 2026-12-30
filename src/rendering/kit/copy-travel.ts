import { BufferGeometry, Matrix4, Vector3, type Object3D } from 'three';
import { isBodyJoint } from '../../content/body-joints';
import { BodyDrive, flight } from './body-drive';
import type { KitModel, KitRig, KitRigSpec } from './rigs';

/** Further than this in one picture (m), it did not travel: a reload, an edit, a restart. */
const JUMP = 0.5;
/** What one round of the cycle of its copy stands for (`mesh-asset/machine-source.ts`): metres driven; for the drone, seconds in the air. */
const ROUND: Readonly<Record<string, number>> = { agv: 0.942, 'pallet-agv': 1.131, 'pallet-truck': 3.016, 'robot-vacuum': 2.094, drone: 0.811 };

/**
 * A mobile robot drawn by its copy made in Meshs (docs/238 § 10): an animation moves its body whole, as the
 * kit's, and its wheels or propellers turn as it goes, those its author kept. A drone leans as it flies.
 */
export class CopyTravel implements KitRig {
  readonly geometry = new BufferGeometry();
  private readonly model: KitModel;
  private readonly whole: BodyDrive;
  /** The clips of its wheels or propellers, but those an animation holds. */
  private readonly turning: Set<string>;
  private readonly clips: ReadonlySet<string>;
  private readonly at = new Vector3();
  private readonly front = new Vector3();
  private seen = false;
  private seconds = 0;
  /** Rounds made. */
  private way = 0;
  /** A drone: how much it is in the air (0 to 1), and how fast it goes ahead (m/s), eased as the kit's. */
  private air = 0;
  private speed = 0;
  private readonly held = new Matrix4();

  constructor(private readonly id: string, private readonly spec: KitRigSpec) {
    this.model = spec.model!;
    this.whole = new BodyDrive(spec.size);
    this.clips = new Set(this.model.loops);
    this.turning = new Set(this.clips);
  }

  pose(id: string, share: number) {
    if (isBodyJoint(id)) this.whole.drive(id, share, this.spec.limits);
    else { this.turning.delete(id); this.model.pose(id, share); }
  }
  release(id: string) {
    if (isBodyJoint(id)) this.whole.drive(id, undefined, undefined);
    else if (this.clips.has(id)) this.turning.add(id);
    else this.model.pose(id, this.model.parts.find(part => part.id === id)?.rest ?? 0);
  }

  update(object: Object3D, seconds: number) {
    const passed = this.seen ? Math.max(0, Math.min(0.2, seconds - this.seconds)) : 0;
    this.front.set(0, 0, 1).applyQuaternion(object.quaternion);
    const gone = this.seen ? this.at.distanceTo(object.position) : 0, ahead = gone > JUMP ? 0 : this.at.sub(object.position).negate().dot(this.front);
    const flies = this.id === 'drone', goes = flies ? passed > 0 && (gone > 1e-5 || !this.spec.takesOff || object.position.y > this.spec.home + 0.03) : Math.abs(ahead) > 1e-5;
    this.at.copy(object.position);
    this.seconds = seconds;
    let moved = goes && this.seen && this.turning.size > 0;
    if (moved) {
      this.way += (flies ? passed : ahead) / ROUND[this.id]!;
      for (const id of this.turning) this.model.pose(id, this.way - Math.floor(this.way));
    }
    this.seen = true;
    const leans = flies && this.lean(goes, ahead, passed, seconds);
    if (this.whole.step(passed) || leans) {
      const { body, matrix } = this.model;
      body.matrixAutoUpdate = false;
      body.matrix.copy(this.whole.matrix);
      if (flies) body.matrix.multiply(this.held);
      body.matrix.multiply(matrix);
      body.matrixWorldNeedsUpdate = true;
      moved = true;
    }
    return moved;
  }

  /** Leans a drone about its feet; true when it has to be drawn again. */
  private lean(flying: boolean, ahead: number, passed: number, seconds: number) {
    if (passed <= 0) return false;
    this.air += ((flying ? 1 : 0) - this.air) * (1 - Math.exp(-passed * 4));
    this.speed += (ahead / passed - this.speed) * (1 - Math.exp(-passed * 5));
    if (this.air < 0.02) this.air = 0;
    const h = this.spec.size[1], { lean, rise } = flight(this.air, this.speed, seconds), was = this.held.elements[6]!, stood = this.held.elements[13]!;
    this.held.makeRotationX(lean).setPosition(0, rise * h / 0.16 + (Math.cos(lean) - 1) * h / 2, Math.sin(lean) * h / 2);
    return this.held.elements[6] !== was || this.held.elements[13] !== stood;
  }

  dispose() { this.geometry.dispose(); }
}
