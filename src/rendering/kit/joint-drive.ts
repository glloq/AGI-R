import { Matrix4, Quaternion, Vector3 } from 'three';
import type { MachineJoint } from '../../content/machine-joints';
import type { KitRigSpec } from './rigs';

/*
 * The joints of a machine, an arm or a robot that an animation holds (lot JOINTS-1, docs/201 § 7).
 * The machine poses its parts as always; the held ones are then put where the animation says, and
 * carry those that hang from them. Made at the first joint held: nothing for the others.
 */

interface Held { value: number; weight: number; held: boolean }
interface Local { readonly position: Vector3; readonly turn: Quaternion; readonly size: Vector3 }

/** How long a joint takes to be taken or left (s). */
const PASS = 0.3;
/** A part smaller than this is not shown (`HIDDEN` of machine-rig.ts): held, it is there. */
const SEEN = 0.01;
const AXES = { x: new Vector3(1, 0, 0), y: new Vector3(0, 1, 0), z: new Vector3(0, 0, 1) } as const;
const local = (): Local => ({ position: new Vector3(), turn: new Quaternion(), size: new Vector3() });
const now = local(), aim = local();
const spin = new Quaternion(), matrix = new Matrix4();

/** A joint stays within the travel its author gave it (docs/238), whatever moves it. */
export function within(limits: KitRigSpec['limits'], id: string, value: number) {
  const own = limits?.[id];
  return own ? Math.max(own[0], Math.min(own[1], value)) : value;
}

export class JointDrive {
  private readonly holds = new Map<string, Held>();
  private readonly before: Matrix4[];
  private readonly rest: ReadonlyMap<string, Local>;
  private changed = false;

  /** `rest`: the frames of its parts as modelled; a carrier comes before what it carries. */
  constructor(private readonly joints: readonly MachineJoint[], rest: readonly Matrix4[]) {
    this.before = rest.map(() => new Matrix4());
    this.rest = new Map(joints.map(({ id, part, on = 0 }) => {
      const place = local();
      matrix.copy(rest[on]!).invert().multiply(rest[part]!).decompose(place.position, place.turn, place.size);
      if (place.size.x < SEEN) place.size.set(1, 1, 1);
      return [id, place];
    }));
  }

  /** Puts a joint at a share of its travel, or leaves it. */
  drive(id: string, share?: number, limits?: KitRigSpec['limits']) {
    const joint = this.joints.find(item => item.id === id), hold = this.holds.get(id);
    if (!joint) return;
    if (share === undefined) {
      if (hold) hold.held = false;
      return;
    }
    const value = within(limits, id, joint.from + (joint.to - joint.from) * share);
    if (!hold) this.holds.set(id, { value, weight: 0, held: true });
    else {
      if (hold.value !== value) this.changed = true;
      hold.value = value;
      hold.held = true;
    }
  }

  /** One instant (`passed`: seconds, 0 while a clip is scrubbed); true when it has to be drawn again. */
  step(passed: number) {
    let drawn = this.changed;
    this.changed = false;
    for (const [id, hold] of this.holds) {
      const goal = hold.held ? 1 : 0;
      if (hold.weight === goal && goal) continue;
      drawn = true;
      hold.weight = passed > 0 ? Math.max(0, Math.min(1, hold.weight + (goal ? passed : -passed) / PASS)) : goal;
      if (!hold.held && hold.weight === 0) this.holds.delete(id);
    }
    return drawn;
  }

  /** `frames`: where the machine puts its parts by itself, before they go into the box of the object. */
  apply(frames: readonly Matrix4[]) {
    if (!this.holds.size) return;
    const moved = new Set<number>();
    for (const { part, on = 0 } of this.joints) { this.before[part]!.copy(frames[part]!); this.before[on]!.copy(frames[on]!); }
    for (const { id, part, kind, axis, on = 0 } of this.joints) {
      const hold = this.holds.get(id);
      if (!hold && !moved.has(on)) continue;
      moved.add(part);
      matrix.copy(this.before[on]!).invert().multiply(this.before[part]!);
      if (hold) {
        matrix.decompose(now.position, now.turn, now.size);
        const rest = this.rest.get(id)!, share = hold.weight * hold.weight * (3 - 2 * hold.weight);
        aim.position.copy(rest.position);
        aim.turn.copy(rest.turn);
        if (kind === 'slide') aim.position.addScaledVector(AXES[axis], hold.value);
        else aim.turn.multiply(spin.setFromAxisAngle(AXES[axis], hold.value * Math.PI / 180));
        matrix.compose(now.position.lerp(aim.position, share), now.turn.slerp(aim.turn, share), now.size.lerp(rest.size, share));
      }
      frames[part]!.copy(frames[on]!).multiply(matrix);
    }
  }
}
