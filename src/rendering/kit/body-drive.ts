import { Matrix4 } from 'three';
import { BODY_TRAVELS, type BodyJoint } from '../../content/body-joints';
import { within } from './joint-drive';
import type { KitRigSpec } from './rigs';

/** How long the body takes to be taken or left (s). */
const PASS = 0.3;
const RAD = Math.PI / 180;
const turn = new Matrix4();

/** How a drone in the air (`air`: 0 to 1) holds itself: nose down as it goes (rad), and breathing a little while it hovers (m, at its own size). */
export const flight = (air: number, speed: number, seconds: number) =>
  ({ lean: air * Math.max(-0.3, Math.min(0.3, speed * 0.28)), rise: air * 0.01 * Math.sin(seconds * 2.4) });

/** The body of a mobile robot an animation tilts, turns or lifts whole (docs/238 § 10), its lowest edge on the ground. */
export class BodyDrive {
  private readonly goals = new Map<BodyJoint, number>();
  private readonly from = new Map<BodyJoint, number>();
  private readonly values = new Map<BodyJoint, number>();
  /** Since a joint was taken or left (s). */
  private since = PASS;
  private changed = false;
  readonly matrix = new Matrix4();

  constructor(private readonly size: KitRigSpec['size']) {}

  drive(id: BodyJoint, share: number | undefined, limits: KitRigSpec['limits']) {
    if (this.goals.has(id) !== (share !== undefined)) {
      this.since = 0;
      for (const joint of Object.keys(BODY_TRAVELS) as BodyJoint[]) this.from.set(joint, this.values.get(joint) ?? 0);
      this.changed = true;
    }
    if (share === undefined) { this.goals.delete(id); return; }
    const [low, high] = BODY_TRAVELS[id], value = within(limits, id, low + (high - low) * share);
    if (this.goals.get(id) !== value) this.changed = true;
    this.goals.set(id, value);
  }

  /** One instant (`passed`: seconds, 0 while a clip is scrubbed); true when it has to be drawn again. */
  step(passed: number) {
    if (!this.changed && this.since >= PASS) return false;
    this.changed = false;
    this.since = passed > 0 ? this.since + passed : PASS;
    const share = Math.min(1, this.since / PASS), ease = share * share * (3 - 2 * share);
    for (const id of Object.keys(BODY_TRAVELS) as BodyJoint[]) { const from = this.from.get(id) ?? 0; this.values.set(id, from + ((this.goals.get(id) ?? 0) - from) * ease); }
    const of = (id: BodyJoint) => this.values.get(id)!, [w, h, d] = this.size;
    const pitch = of('corps-cabre') * RAD, lean = of('corps-penche') * RAD;
    const lift = of('corps-monte') + Math.abs(Math.sin(lean)) * w / 2 + Math.abs(Math.sin(pitch)) * d / 2;
    this.matrix.makeTranslation(0, lift - h / 2, 0).multiply(turn.makeRotationY(of('corps-tourne') * RAD)).multiply(turn.makeRotationX(-pitch)).multiply(turn.makeRotationZ(lean)).multiply(turn.makeTranslation(0, h / 2, 0));
    return true;
  }
}
