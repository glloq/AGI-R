import { BufferGeometry, Matrix4, Vector3, type Object3D } from 'three';
import type { KitAssetId } from '../../content/asset-kit';
import { kitPartsIn, partShareOf, partValueOf } from '../../content/clerk-parts';
import { jointShare } from '../../content/kit-joints';
import { QUADRUPED_PARTS } from '../../content/quadruped-parts';
import { MACHINE_JOINTS, type MachineJoint } from '../../content/machine-joints';
import { isBodyJoint } from '../../content/body-joints';
import { BodyDrive } from './body-drive';
import { CopyTravel } from './copy-travel';
import { JointDrive } from './joint-drive';
import { Mesher, rgb, type Vec3 } from './mesher';
import { alarm, black, darkSteel, shades, skin, steel, white, type Builder } from './parts';
import { cyan, place, REST, rubber, shell, visor, X, Y, type Model, type Motion } from './mobile-robot';
import { quadruped, QuadrupedBody } from './quadruped';
import { bake, PosedParts } from './posed';
import type { KitRig, KitRigSpec, RigWork } from './rigs';

export { REST, type Motion } from './mobile-robot';

/*
 * Lot 34 of the kit: the mobile robots (lot ROBOTS-1, docs/133, ADR 0205), drawn again from lot 9.
 * One family: a painted shell with cut corners, a dark visor with two cyan eyes that says where
 * the front is (+z), a dark chassis. Each is modelled once at its own size in metres, in parts that
 * hang from their joint, then scaled whole into the box of the object (never stretched), standing
 * on its base. The still model is these parts baked in their rest pose; a robot that travels gets
 * the same parts posed at each picture (`rigs.ts`).
 */

const green = rgb('#35c46a');

/* ---------- Robot mobile autonome (AGV) ---------- */

const WHEEL = 0.075;
/** Half the distance between its two driving wheels. */
const TRACK = 0.28;
const agv: Model = {
  size: [0.6, 0.2, 0.6],
  build(color) {
    const c = shades(color);
    const body = new Mesher();
    shell(body, 0.03, 0.07, 0.25, 0.275, 0.06, black);
    shell(body, 0.07, 0.165, 0.262, 0.288, 0.07, c.base, 0.012);
    // A line of light all round, then the flat deck R-01 and crates ride on.
    shell(body, 0.165, 0.174, 0.24, 0.266, 0.065, cyan);
    shell(body, 0.174, 0.198, 0.262, 0.288, 0.07, darkSteel);
    for (const x of [-0.17, 0.17]) body.face([x, 0.198 + skin / 2, -0.02], [0.035, 0, 0.38], 1, 1, black);
    // An arrow on the deck: its way, seen from above.
    for (const side of [-1, 1]) body.quad([0, 0.199, 0.17], [side * 0.07, 0.199, 0.1], [side * 0.07, 0.199, 0.065], [0, 0.199, 0.135], c.light, [0, 1, 0]);
    visor(body, 0.118, 0.24, 0.296, 0.3, 0.06, 0.05);
    for (const x of [-0.13, 0.13]) body.box([x, 0.12, -0.285], [0.06, 0.022, 0.02], alarm);
    // Castors, front and back.
    for (const z of [-0.2, 0.2]) for (const x of [-0.17, 0.17]) body.prism([0, 0.026, z], 0, x - 0.012, x + 0.012, 0.026, 8, rubber);
    const wheel = (side: number) => {
      const m = new Mesher();
      m.prism([0, 0, 0], 0, side > 0 ? -0.016 : 0.016, side > 0 ? 0.016 : -0.016, WHEEL, 14, rubber);
      const x = side * (0.016 + skin / 2);
      m.disc([x, 0, 0], 0, 0.05, 10, steel, side > 0 ? 1 : -1);
      // Two spokes across the hub: the wheel is seen turning.
      for (const [y, z] of [[0.012, 0.09], [0.09, 0.012]] as const) m.face([side * (0.016 + (y > z ? 1.3 : 0.9) * skin), 0, 0], [0, y, z], 0, side > 0 ? 1 : -1, darkSteel);
      return m;
    };
    return [body, wheel(-1), wheel(1)];
  },
  pose({ forward, turned }, out) {
    place(out[0]!, 0, 0, 0);
    for (const [index, side] of [[1, -1], [2, 1]] as const) place(out[index]!, side * TRACK, WHEEL, 0, X, (forward - side * turned * TRACK) / WHEEL);
  },
};

/* ---------- Robot aspirateur ---------- */

const vacuum: Model = {
  size: [0.34, 0.09, 0.34],
  build(color) {
    const c = shades(color);
    const body = new Mesher();
    body.prism([0, 0, 0], 1, 0.008, 0.022, 0.158, 18, black);
    body.prism([0, 0, 0], 1, 0.022, 0.06, 0.165, 18, c.base);
    body.prism([0, 0, 0], 1, 0.06, 0.07, 0.165, 18, c.light, 0.15);
    // Lid: a dark ring, the painted centre, the button.
    body.prism([0, 0, -0.01], 1, 0.07, 0.073, 0.112, 18, darkSteel);
    body.prism([0, 0, -0.01], 1, 0.073, 0.0755, 0.1, 18, c.base);
    body.disc([0, 0.0755 + skin / 2, 0.055], 1, 0.013, 8, green, 1);
    visor(body, 0.041, 0.13, 0.1665, 0.12, 0.026, 0.024);
    const turret = new Mesher();
    turret.prism([0, 0, 0], 1, 0, 0.0145, 0.036, 12, darkSteel, 0.033);
    turret.box([0, 0.0075, 0.034], [0.022, 0.007, 0.01], cyan);
    const brush = new Mesher();
    for (let k = 0; k < 3; k++) {
      const a = k * 2 * Math.PI / 3;
      brush.orientedBox([0.028 * Math.cos(a), 0, 0.028 * Math.sin(a)], [[Math.cos(a), 0, Math.sin(a)], [0, 1, 0], [-Math.sin(a), 0, Math.cos(a)]], [0.024, 0.0015, 0.004], white);
    }
    return [body, turret, brush];
  },
  pose({ forward, turned }, out) {
    const way = Math.abs(forward) + 0.15 * Math.abs(turned);
    place(out[0]!, 0, 0, 0);
    place(out[1]!, 0, 0.0755, -0.03, Y, way * 9);
    place(out[2]!, 0.105, 0.005, 0.11, Y, -way * 24);
  },
};

/* ---------- Drone quadrirotor ---------- */

const ROTOR: Vec3 = [0.175, 0.122, 0.175];
const drone: Model = {
  size: [0.56, 0.16, 0.56],
  build(color) {
    const c = shades(color);
    const body = new Mesher();
    shell(body, 0.052, 0.098, 0.085, 0.12, 0.035, c.base);
    shell(body, 0.098, 0.128, 0.075, 0.105, 0.03, c.dark, 0.022);
    visor(body, 0.074, 0.1, 0.13, 0.1, 0.03, 0.026);
    for (const [index, [sx, sz]] of ROTORS.entries()) {
      body.tube([sx * 0.06, 0.075, sz * 0.08], [sx * ROTOR[0], 0.088, sz * ROTOR[2]], 0.011, 6, c.dark);
      body.prism([sx * ROTOR[0], 0, sz * ROTOR[2]], 1, 0.072, ROTOR[1] - 0.004, 0.026, 8, black);
      // Lights under the motors: green in front, red behind.
      body.prism([sx * ROTOR[0], 0, sz * ROTOR[2]], 1, 0.062, 0.072, 0.014, 6, index < 2 ? green : alarm);
    }
    // Skids, and the camera hanging under its nose.
    for (const side of [-1, 1]) {
      for (const z of [-0.07, 0.07]) body.tube([side * 0.065, 0.055, z], [side * 0.095, 0.012, z], 0.006, 5, black);
      body.box([side * 0.095, 0.007, 0], [0.014, 0.014, 0.24], black);
    }
    body.box([0, 0.04, 0.07], [0.04, 0.03, 0.045], black);
    body.disc([0, 0.038, 0.0925 + skin], 2, 0.011, 8, cyan, 1);
    const blades = (hand: number) => {
      const m = new Mesher();
      m.prism([0, 0, 0], 1, -0.004, 0.012, 0.01, 4, steel);
      // Two blades, pitched the way they turn.
      for (const end of [-1, 1]) m.orientedBox([end * 0.053, 0.004, 0], [[1, 0, 0], [0, Math.cos(0.25), end * hand * Math.sin(0.25)], [0, -end * hand * Math.sin(0.25), Math.cos(0.25)]], [0.045, 0.0015, 0.013], darkSteel);
      return m;
    };
    return [body, ...ROTORS.map(([sx, sz]) => blades(sx * sz))];
  },
  pose({ air, speed, seconds, turned }, out) {
    // Nose down as it goes; it breathes a little while it hovers.
    const lean = air * Math.max(-0.3, Math.min(0.3, speed * 0.28));
    const root = place(whole, 0, air * 0.01 * Math.sin(seconds * 2.4), 0, X, lean);
    out[0]!.copy(root);
    ROTORS.forEach(([sx, sz], index) => {
      const hand = sx * sz;
      place(out[index + 1]!, sx * ROTOR[0], ROTOR[1], sz * ROTOR[2], Y, index * 0.7 + 0.5 + hand * (turned + air * seconds * 31)).premultiply(root);
    });
  },
};
const ROTORS = [[1, 1], [-1, 1], [1, -1], [-1, -1]] as const;
const whole = new Matrix4();

/** Read by Meshs too (`mesh-asset/machine-source.ts`), which opens them in their moving parts. */
export const models = { agv, 'robot-vacuum': vacuum, quadruped, drone } as const;

/** Into the box of the object: scaled whole, standing on its base (the box is centred). */
export const scaleOf = ({ size: [w, h, d] }: Model, size: Vec3) => Math.min(size[0] / w, size[1] / h, size[2] / d);

const still = (model: Model): Builder => ({ body }, { size, color }) => {
  const parts = model.build(color);
  const frames = parts.map(() => new Matrix4());
  model.pose(REST, frames);
  const fit = new Matrix4().makeScale(...(Array(3).fill(scaleOf(model, size)) as Vec3)).setPosition(0, -size[1] / 2, 0);
  parts.forEach((part, index) => bake(body, part, frames[index]!.premultiply(fit)));
};

/** Further than this in one picture (m), it did not travel: a reload, an edit, a restart. */
const JUMP = 0.5;

class Rig implements KitRig {
  readonly geometry;
  /** Absent for a copy made in Meshs, which has its own body (lot CHIEN-2). */
  private readonly body: PosedParts | undefined;
  /** The parts of that copy which are its joints. */
  private readonly copied;
  private readonly frames: Matrix4[];
  private readonly fit = new Matrix4();
  private readonly motion: Motion;
  private readonly last = { position: new Vector3(), heading: 0, seconds: 0, seen: false };
  private readonly front = new Vector3();
  private readonly scale: number;
  /** Its joints, when gestures and animations move them one by one (lot CHIEN-1). */
  private readonly joints: QuadrupedBody | undefined;
  private readonly robot = new Vector3();
  /** The wheels, propellers… an animation holds, once one does (lot JOINTS-1). */
  private held: JointDrive | undefined;
  /** Its body, once an animation moves it whole (docs/238 § 10). */
  private whole: BodyDrive | undefined;

  constructor(private readonly model: Model, private readonly turning: readonly MachineJoint[], private readonly spec: KitRigSpec) {
    this.copied = spec.model && (kitPartsIn(QUADRUPED_PARTS, spec.model.parts) ?? []);
    const parts = model.build(spec.color);
    this.frames = parts.map(() => new Matrix4());
    this.joints = model === quadruped ? new QuadrupedBody(this.copied && new Set(this.copied.map(({ part }) => part.id)), () => spec.limits) : undefined;
    this.motion = { ...REST, air: spec.takesOff ? 0 : 1 };
    this.scale = scaleOf(model, spec.size);
    this.fit.makeScale(this.scale, this.scale, this.scale).setPosition(0, -spec.size[1] / 2, 0);
    model.pose(REST, this.frames);
    for (const frame of this.frames) frame.premultiply(this.fit);
    this.body = this.copied ? undefined : new PosedParts(parts, this.frames, spec.size[1]);
    this.geometry = this.body?.geometry ?? new BufferGeometry();
    if (!spec.takesOff) this.draw();
  }

  pose(id: string, share: number) {
    if (this.joints) {
      const own = this.copied?.find(({ part }) => part.id === id);
      // A part its author added has only the animation.
      if (this.copied && !own) { this.added(id, share); return; }
      this.joints.drive(id, own ? jointShare(own.kit.joint, partValueOf(own.kit, own.part, share)) : share);
      return;
    }
    if (isBodyJoint(id)) { (this.whole ??= new BodyDrive(this.spec.size)).drive(id, share, this.spec.limits); return; }
    if (!this.held) {
      const rest = this.frames.map(() => new Matrix4());
      this.model.pose(REST, rest);
      this.held = new JointDrive(this.turning, rest);
    }
    this.held.drive(id, share, this.spec.limits);
  }

  private added(id: string, share?: number) {
    const part = this.spec.model!.parts.find(item => item.id === id);
    if (part) this.spec.model!.pose(id, share ?? part.rest ?? 0);
  }

  release(id: string) {
    if (this.copied && !this.copied.some(({ part }) => part.id === id)) this.added(id);
    this.joints?.drive(id);
    if (!this.joints && isBodyJoint(id)) this.whole?.drive(id, undefined, undefined);
    else this.held?.drive(id);
  }

  update(object: Object3D, seconds: number, work?: RigWork) {
    const { motion, last } = this;
    this.front.set(0, 0, 1).applyQuaternion(object.quaternion);
    const heading = Math.atan2(this.front.x, this.front.z);
    const passed = Math.max(0, Math.min(0.2, seconds - last.seconds));
    let ahead = (object.position.x - last.position.x) * this.front.x + (object.position.z - last.position.z) * this.front.z;
    let turned = Math.atan2(Math.sin(heading - last.heading), Math.cos(heading - last.heading));
    let gone = object.position.distanceTo(last.position);
    if (!last.seen || gone > JUMP) ahead = turned = gone = 0;
    last.position.copy(object.position);
    last.heading = heading;
    last.seconds = seconds;
    last.seen = true;
    const going = gone > 1e-5 || Math.abs(turned) > 1e-4;
    const flying = !this.spec.takesOff || going || object.position.y > this.spec.home + 0.03;
    const before = motion.going + motion.air + motion.speed;
    // Clip scrubbed in the editor: the clock stands still, the pose follows at once.
    const ease = passed > 0 ? 1 - Math.exp(-passed * 9) : 1;
    motion.going += ((going ? 1 : 0) - motion.going) * ease;
    if (motion.going < 0.01) motion.going = 0;
    motion.air += ((flying ? 1 : 0) - motion.air) * (passed > 0 ? 1 - Math.exp(-passed * 4) : 1);
    if (motion.air < 0.02) motion.air = 0;
    motion.speed += ((passed > 0 ? ahead / passed : 0) - motion.speed) * (passed > 0 ? 1 - Math.exp(-passed * 5) : 1);
    if (Math.abs(motion.speed) < 0.005) motion.speed = 0;
    motion.forward += ahead / this.scale;
    motion.turned += turned;
    motion.seconds = seconds;
    const settling = Math.abs(before - motion.going - motion.air - motion.speed) > 1e-4;
    const hovers = this.model === drone && motion.air > 0 && passed > 0;
    const companion = work?.companion;
    // R-01 in its own frame, the ground at 0, metres at the size it is modelled.
    const robot = companion?.watch ? this.robot.fromArray(companion.robot).sub(object.position).applyAxisAngle(Y, -heading).divideScalar(this.scale) : undefined;
    if (robot) robot.y += this.spec.size[1] / 2 / this.scale;
    const lively = this.joints?.update(motion, passed, robot, companion?.gesture, companion?.life) || [this.held?.step(passed), this.whole?.step(passed)].some(Boolean);
    if (!going && !settling && !hovers && !lively) return false;
    this.draw();
    return true;
  }

  /** Puts every vertex where its part is. */
  private draw() {
    const { joints, copied } = this;
    if (joints && copied) {
      for (const { part, kit } of copied) this.spec.model!.pose(part.id, partShareOf(kit, part, joints.value(kit.joint.id), true));
      return;
    }
    this.body?.settle();
    if (this.joints) this.joints.place(this.frames);
    else {
      this.model.pose(this.motion, this.frames);
      this.held?.apply(this.frames);
    }
    for (const frame of this.frames) { frame.premultiply(this.fit); if (this.whole) frame.premultiply(this.whole.matrix); }
    this.body?.draw();
  }

  dispose() {
    this.geometry.dispose();
  }
}

export const decorLot34Builders = {
  agv: still(agv), 'robot-vacuum': still(vacuum), quadruped: still(quadruped), drone: still(drone),
} satisfies Partial<Record<KitAssetId, Builder>>;

export const decorLot34Rigs = Object.fromEntries(Object.entries(models).map(([id, model]) => [id, (spec: KitRigSpec): KitRig => spec.model && id !== 'quadruped' ? new CopyTravel(id, spec) : new Rig(model, id === 'quadruped' ? [] : MACHINE_JOINTS[id as Exclude<keyof typeof models, 'quadruped'>], spec)]));
