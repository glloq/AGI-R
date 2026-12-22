import { DynamicDrawUsage, Matrix4, Quaternion, Vector3, type BufferAttribute, type Object3D } from 'three';
import type { KitAssetId } from '../../content/asset-kit';
import { Mesher, rgb, type RGB, type Vec3 } from './mesher';
import { alarm, black, darkSteel, shades, skin, steel, white, type Builder } from './parts';
import { shadeRelief } from './relief';
import type { KitRig, KitRigSpec } from './rigs';

/*
 * Lot 34 of the kit: the mobile robots (lot ROBOTS-1, docs/133, ADR 0205), drawn again from lot 9.
 * One family: a painted shell with cut corners, a dark visor with two cyan eyes that says where
 * the front is (+z), a dark chassis. Each is modelled once at its own size in metres, in parts that
 * hang from their joint, then scaled whole into the box of the object (never stretched), standing
 * on its base. The still model is these parts baked in their rest pose; a robot that travels gets
 * the same parts posed at each picture (`rigs.ts`).
 */

const cyan = rgb('#4fd1e0');
const green = rgb('#35c46a');
const rubber = rgb('#23282c');

/** What a robot is doing, read from the way it moved since the last picture. */
interface Motion {
  /** Metres gone forward (negative: backing up) and radians turned, since the start. */
  forward: number;
  turned: number;
  /** 0 at rest, 1 under way, in between while it starts or stops. */
  going: number;
  /** 0 on the ground with its propellers still, 1 flying. */
  air: number;
  /** Forward speed (m/s), smoothed. */
  speed: number;
  seconds: number;
}
const REST: Motion = { forward: 0, turned: 0, going: 0, air: 0, speed: 0, seconds: 0 };

interface Model {
  /** Size it is modelled at (m): width, height, depth. */
  readonly size: Vec3;
  /** Its parts, each in the frame of its own joint. */
  build(color: string): Mesher[];
  /** Places each part, metres at the modelled size, the base at y = 0. */
  pose(motion: Motion, out: readonly Matrix4[]): void;
}

const X = new Vector3(1, 0, 0);
const Y = new Vector3(0, 1, 0);
const ONE = new Vector3(1, 1, 1);
const spot = new Vector3();
const spin = new Quaternion();
/** `out` = a part whose joint is at (x, y, z), turned by `angle` about `axis`. */
const place = (out: Matrix4, x: number, y: number, z: number, axis = X, angle = 0) => out.compose(spot.set(x, y, z), spin.setFromAxisAngle(axis, angle), ONE);

/** A box with its four upright edges cut: `hw` × `hd` half sizes, corners cut by `cut`, shrunk at the top by `inset`. */
function shell(m: Mesher, y0: number, y1: number, hw: number, hd: number, cut: number, color: RGB, inset = 0) {
  const ring = (y: number, less: number): Vec3[] => {
    const a = hw - less, b = hd - less, c = cut;
    return [[a - c, y, b], [a, y, b - c], [a, y, -b + c], [a - c, y, -b], [-a + c, y, -b], [-a, y, -b + c], [-a, y, b - c], [-a + c, y, b]];
  };
  m.loft(ring(y0, 0), ring(y1, inset), color);
}

/** The visor: a dark block standing out of the front, two cyan eyes on it. */
function visor(m: Mesher, y: number, z0: number, z1: number, width: number, height: number, eye: number) {
  m.box([0, y, (z0 + z1) / 2], [width, height, z1 - z0], black);
  for (const side of [-1, 1]) m.face([side * width * 0.24, y, z1 + skin], [eye, eye * 0.62, 0], 2, 1, cyan);
}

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

/* ---------- Robot quadrupède ---------- */

const HIP: Vec3 = [0.115, 0.3, 0.15];
const THIGH = 0.165;
const SHIN = 0.165;
/** Length of a stride (m), half of it with the foot on the ground, and how high a foot lifts. */
const STRIDE = 0.3;
const LIFT = 0.05;
const quadruped: Model = {
  size: [0.56, 0.5, 0.56],
  build(color) {
    const c = shades(color);
    const body = new Mesher();
    // Eight-sided trunk along z, narrower at both ends.
    const ring = (z: number, hw: number, hh: number, y = 0.335): Vec3[] => [[hw - 0.03, y + hh, z], [hw, y + hh - 0.03, z], [hw, y - hh + 0.03, z], [hw - 0.03, y - hh, z], [-hw + 0.03, y - hh, z], [-hw, y - hh + 0.03, z], [-hw, y + hh - 0.03, z], [-hw + 0.03, y + hh, z]];
    body.loft(ring(-0.19, 0.09, 0.062), ring(0.17, 0.09, 0.062), c.base);
    body.loft(ring(-0.225, 0.07, 0.048), ring(-0.19, 0.086, 0.058), darkSteel);
    body.loft(ring(0.17, 0.086, 0.058), ring(0.2, 0.06, 0.045), darkSteel);
    // Saddle with its line of light, neck, head and its two ears.
    body.box([0, 0.401, -0.02], [0.1, 0.014, 0.26], darkSteel);
    body.face([0, 0.408 + skin, -0.02], [0.02, 0, 0.2], 1, 1, cyan);
    body.box([0, 0.36, 0.205], [0.05, 0.05, 0.04], black);
    shellHead(body, c.base);
    // Aerial at the back, its tip red.
    body.tube([0, 0.38, -0.2], [0, 0.476, -0.25], 0.005, 5, black);
    body.box([0, 0.482, -0.252], [0.016, 0.016, 0.016], alarm);
    const thigh = (side: number) => {
      const m = new Mesher();
      m.prism([0, 0, 0], 0, side * -0.022, side * 0.022, 0.036, 8, darkSteel);
      m.tube([side * 0.012, -0.01, 0], [side * 0.012, -THIGH, 0], 0.024, 6, c.base, 0.017);
      return m;
    };
    const shin = (side: number) => {
      const m = new Mesher();
      m.prism([side * 0.012, 0, 0], 0, side * -0.009, side * 0.033, 0.02, 6, black);
      m.tube([side * 0.012, -0.005, 0], [side * 0.012, -SHIN + 0.008, 0], 0.013, 5, darkSteel, 0.01);
      m.box([side * 0.012, -SHIN, 0], [0.03, 0.022, 0.034], rubber);
      return m;
    };
    return [body, ...LEGS.flatMap(([side]) => [thigh(side), shin(side)])];
  },
  pose({ forward, turned, going }, out) {
    const phase = (forward + 0.16 * turned) / STRIDE;
    const bob = going * 0.008 * Math.cos(4 * Math.PI * phase);
    place(out[0]!, 0, bob, 0);
    LEGS.forEach(([side, end], leg) => {
      // Opposite corners step together (a trot): half a stride on the ground, half through the air.
      const own = ((phase + (side * end > 0 ? 0 : 0.5)) % 1 + 1) % 1;
      const ground = own < 0.5;
      const swing = (own - 0.5) * 2;
      const dz = going * STRIDE / 4 * (ground ? 1 - 4 * own : -Math.cos(Math.PI * swing));
      const lift = ground ? 0 : going * LIFT * Math.sin(Math.PI * swing);
      const down = HIP[1] + bob - 0.011 - lift;
      const reach = Math.min(THIGH + SHIN - 1e-4, Math.hypot(down, dz));
      const aim = Math.atan2(-dz, down);
      // Both knees point back, as on a robot dog.
      const upper = aim + Math.acos((THIGH ** 2 + reach ** 2 - SHIN ** 2) / (2 * THIGH * reach));
      const lower = aim - Math.acos((SHIN ** 2 + reach ** 2 - THIGH ** 2) / (2 * SHIN * reach));
      const x = side * HIP[0], y = HIP[1] + bob, z = end * HIP[2];
      place(out[1 + leg * 2]!, x, y, z, X, upper);
      place(out[2 + leg * 2]!, x, y - THIGH * Math.cos(upper), z - THIGH * Math.sin(upper), X, lower);
    });
  },
};
/** Its legs: side (−1 left) and end (1 front). */
const LEGS = [[-1, 1], [1, 1], [-1, -1], [1, -1]] as const;
function shellHead(m: Mesher, color: RGB) {
  m.box([0, 0.395, 0.215], [0.11, 0.09, 0.07], color);
  visor(m, 0.395, 0.24, 0.268, 0.1, 0.068, 0.028);
  for (const side of [-1, 1]) m.box([side * 0.042, 0.4525, 0.2], [0.018, 0.025, 0.022], darkSteel);
}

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

const models = { agv, 'robot-vacuum': vacuum, quadruped, drone } as const;

/** Into the box of the object: scaled whole, standing on its base (the box is centred). */
const scaleOf = ({ size: [w, h, d] }: Model, size: Vec3) => Math.min(size[0] / w, size[1] / h, size[2] / d);

const point = new Vector3();
/** Bakes a part placed by `frame` into `target`. */
function bake(target: Mesher, part: Mesher, frame: Matrix4) {
  const offset = target.triangles;
  for (let i = 0; i < part.positions.length; i += 3) {
    target.positions.push(...point.fromArray(part.positions, i).applyMatrix4(frame).toArray());
    target.normals.push(...point.fromArray(part.normals, i).transformDirection(frame).toArray());
  }
  target.colors.push(...part.colors);
  for (const prim of part.prims) target.prims.push({ start: prim.start + offset, end: prim.end + offset, solid: prim.solid });
}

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
  private readonly frames: Matrix4[];
  private readonly ranges: number[] = [];
  private readonly fit = new Matrix4();
  private readonly rest: { positions: Float32Array; normals: Float32Array };
  private hull: Int8Array | undefined;
  private readonly motion: Motion;
  private readonly last = { position: new Vector3(), heading: 0, seconds: 0, seen: false };
  private readonly front = new Vector3();
  private readonly scale: number;

  constructor(private readonly model: Model, private readonly spec: KitRigSpec) {
    const parts = model.build(spec.color);
    this.frames = parts.map(() => new Matrix4());
    this.motion = { ...REST, air: spec.takesOff ? 0 : 1 };
    this.scale = scaleOf(model, spec.size);
    this.fit.makeScale(this.scale, this.scale, this.scale).setPosition(0, -spec.size[1] / 2, 0);
    // Shaded once in the rest pose, like the still model; the colours stay with their part.
    const posed = new Mesher();
    model.pose(REST, this.frames);
    parts.forEach((part, index) => bake(posed, part, this.frames[index]!.premultiply(this.fit)));
    shadeRelief(posed, spec.size[1]);
    this.rest = { positions: new Float32Array(parts.flatMap(part => part.positions)), normals: new Float32Array(parts.flatMap(part => part.normals)) };
    for (const part of parts) this.ranges.push((this.ranges.at(-1) ?? 0) + part.positions.length);
    this.geometry = posed.geometry()!;
    // Legs, blades and lean stay inside this sphere: never measured again.
    this.geometry.boundingSphere!.radius *= 1.3;
    for (const name of ['position', 'normal']) (this.geometry.getAttribute(name) as BufferAttribute).setUsage(DynamicDrawUsage);
    if (!spec.takesOff) this.draw();
  }

  update(object: Object3D, seconds: number) {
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
    if (!going && !settling && !hovers) return false;
    this.draw();
    return true;
  }

  /** Puts every vertex where its part is. */
  private draw() {
    const positions = this.geometry.getAttribute('position') as BufferAttribute;
    const normals = this.geometry.getAttribute('normal') as BufferAttribute;
    // The outline's own direction per vertex (rendering/outline.ts), given after the geometry was made.
    const outline = this.geometry.getAttribute('agiOutline') as BufferAttribute | undefined;
    if (outline && !this.hull) this.hull = this.unposed(outline);
    this.model.pose(this.motion, this.frames);
    let vertex = 0;
    this.ranges.forEach((end, index) => {
      const frame = this.frames[index]!.premultiply(this.fit);
      for (; vertex * 3 < end; vertex++) {
        point.fromArray(this.rest.positions, vertex * 3).applyMatrix4(frame).toArray(positions.array, vertex * 3);
        point.fromArray(this.rest.normals, vertex * 3).transformDirection(frame).toArray(normals.array, vertex * 3);
        if (!outline) continue;
        point.fromArray(this.hull!, vertex * 3);
        if (point.lengthSq() > 0) point.transformDirection(frame).multiplyScalar(127).round();
        point.toArray(outline.array, vertex * 3);
      }
    });
    positions.needsUpdate = normals.needsUpdate = true;
    if (outline) outline.needsUpdate = true;
  }

  /** The outline's directions brought back in the frame of each part (they were measured on the pose drawn last). */
  private unposed(outline: BufferAttribute) {
    const out = new Int8Array(outline.array.length);
    let vertex = 0;
    this.ranges.forEach((end, index) => {
      const back = this.frames[index]!.clone().invert();
      for (; vertex * 3 < end; vertex++) {
        point.fromArray(outline.array, vertex * 3);
        if (point.lengthSq() > 0) point.transformDirection(back).multiplyScalar(127).round();
        point.toArray(out, vertex * 3);
      }
    });
    return out;
  }

  dispose() {
    this.geometry.dispose();
  }
}

export const decorLot34Builders = {
  agv: still(agv), 'robot-vacuum': still(vacuum), quadruped: still(quadruped), drone: still(drone),
} satisfies Partial<Record<KitAssetId, Builder>>;

export const decorLot34Rigs = Object.fromEntries(Object.entries(models).map(([id, model]) => [id, (spec: KitRigSpec): KitRig => new Rig(model, spec)]));
