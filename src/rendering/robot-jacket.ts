import { Box3, BufferGeometry, CanvasTexture, Float32BufferAttribute, Matrix4, Mesh, MeshStandardMaterial, Quaternion, SRGBColorSpace, Vector3, type BufferAttribute, type Object3D } from 'three';
import { HAUL, haulPull, JACKET_GRIP, jacketFold, snapBack, tossFlight, TOSS, TUG, tugPull, tugShare } from '../content/jacket';
import { patchTones } from './bd-tones';
import { DOFF_MS, mergeParts, toFloat } from './robot-beta';
import type { JacketDrawn } from './robot-rig';

/*
 * The trainee's straitjacket (lots ROBOT-3b, SORTIE-1, SORTIE-3, SORTIE-4): canvas cloth over R-01's
 * arms, its print on the back. A module of its own, fetched with the model only when a level has a
 * trainee. Presentation only, on the page's clock: the World knows whether it is worn, nothing else.
 */

const CLOTH = '#e6e0cf';
const INK = '#26292c';
/** The print on the flat back panel of the jacket (hull's frame, m: +Z is the back). */
const PRINT = { x: 0.086, low: -0.016, high: 0.13, z: 0.2435 };
/** Held between two jaws, it swings about the line that joins them (rad/s²: its weight, the grip's stiffness; 1/s: friction, nearly all of it: it follows, it does not dangle; s: what it feels, smoothed). */
const SWING = { weight: 48, inertia: 5, stiff: 34, damping: 14, most: 0.35, smooth: 0.07 } as const;
/** It swings once out of R-01: from this way since it was taken (m), fully at the second. */
const CLEAR = [0.2, 0.42] as const;
const GRAVITY = 9.81;
/** The empty jacket folds up between these two ways. */
const FOLD = [0.16, 0.3] as const;
/** Let go with nowhere to land (`rest` 0), it falls this long, then is gone (s). */
const FALL_SECONDS = 0.8;
/** Landed on an edge, it flops flat in about this long (s). */
const FLOP_SECONDS = 0.12;
/** In the bin: how far it leans from upright (rad), how long it bounces there (s). */
const BIN_LEAN = 0.24;
const BIN_SECONDS = 0.7;
const UP = new Vector3(0, 1, 0);
const STILL = new Vector3();

/** On its way into a bin (SORTIE-5): its middle, how it is turned, from and to. */
interface Toss {
  readonly from: Vector3; readonly to: Vector3;
  readonly turned: Quaternion; readonly upright: Quaternion;
  /** Level, across its way: it somersaults about it. */
  readonly across: Vector3;
  readonly scale: Vector3;
  readonly up: number; readonly seconds: number;
}

const step = (from: number, to: number, value: number) => {
  const t = Math.max(0, Math.min(1, (value - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

export class RobotJacket {
  readonly mesh: Mesh<BufferGeometry, MeshStandardMaterial>;
  private readonly rest: Float32Array;
  /** The box around it at rest. */
  private readonly shape: Box3;
  /** Start of its flight off the robot (ms, `performance.now`), while it flies (lot SORTIE-1). */
  private doffing: number | undefined;
  private worn = true;
  private key: string | undefined;
  /** When the gesture being drawn started, and when it was last drawn (ms). */
  private start = 0;
  private last = 0;
  /** How far what is held is pulled, as drawn (hull's frame, m), and when it was let go or taken. */
  private readonly pull = new Vector3();
  private readonly taken = new Vector3();
  /** Where the part that pulls holds it, from that part. */
  private hand: Vector3 | undefined;
  /** When it slipped out of the jaws (s, from the gesture). */
  private loose: number | undefined;
  /** How folded it is, off R-01 (0: as worn). */
  private folded = 0;
  private toss: Toss | undefined;
  /** What holds it: a throw leaves from where that is now, not from the last image. */
  private holder: Object3D | undefined;
  private tugging = false;
  /** Held or falling: its place against its holder, where that puts it, and how it swings. */
  private held: { readonly offset: Matrix4; readonly place: Matrix4; readonly from: Vector3; readonly axis: Vector3 } | undefined;
  private angle = 0;
  private spin = 0;
  private readonly grip = new Vector3();
  private readonly before = new Vector3();
  private readonly speed = new Vector3();
  private readonly push = new Vector3();
  private readonly ahead = new Vector3();
  private falling = false;
  /** It lies where it fell: in the world, no longer on the robot. */
  private lying = false;
  private readonly world = new Matrix4();
  private readonly scratch = new Matrix4();
  private readonly turn = new Quaternion();

  constructor(source: BufferGeometry, private readonly chassis: Object3D) {
    const jacket = toFloat(source.clone());
    jacket.deleteAttribute('uv');
    // The cloth reads a plain corner of the canvas; the print quad maps the whole canvas.
    jacket.setAttribute('uv', new Float32BufferAttribute(new Float32Array(jacket.getAttribute('position').count * 2).fill(0.01), 2));
    const { x, low, high, z } = PRINT;
    const print = new BufferGeometry();
    print.setAttribute('position', new Float32BufferAttribute([-x, low, z, x, low, z, x, high, z, -x, high, z], 3));
    print.setAttribute('normal', new Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], 3));
    print.setAttribute('uv', new Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
    print.setIndex([0, 1, 2, 0, 2, 3]);
    const geometry = mergeParts([jacket, print]);
    this.rest = Float32Array.from(geometry.getAttribute('position').array);
    this.shape = new Box3().setFromBufferAttribute(geometry.getAttribute('position') as BufferAttribute);
    const material = new MeshStandardMaterial({ color: CLOTH, roughness: 0.95, metalness: 0 });
    const texture = printed((high - low) / (2 * x));
    if (texture) {
      material.color.set(0xffffff);
      material.map = texture;
    }
    patchTones(material);
    this.mesh = new Mesh(geometry, material);
    this.mesh.name = 'trainee_vest';
    this.mesh.castShadow = true;
    this.mesh.receiveShadow = true;
    chassis.add(this.mesh);
  }

  /** Drawn on R-01, or off it. */
  get visible() {
    return this.mesh.visible;
  }

  /** It moves by itself: every frame is drawn until it is still. */
  get busy() {
    return this.doffing !== undefined || this.tugging || (this.held !== undefined && !this.lying);
  }

  private still() {
    this.mesh.position.set(0, 0, 0);
    this.mesh.rotation.set(0, 0, 0);
    this.mesh.scale.setScalar(1);
  }

  /** Worn, or taken off: with nothing that holds it, it then flies up off R-01 and shrinks away in DOFF_MS. */
  wear(on: boolean) {
    const mesh = this.mesh;
    if (on) {
      if (!this.worn) {
        this.chassis.add(mesh);
        this.held = undefined;
        this.falling = this.lying = false;
        this.doffing = undefined;
        this.still();
        mesh.visible = true;
        this.worn = true;
        this.stretch(STILL);
      }
      this.worn = true;
      return;
    }
    this.worn = false;
    if (!mesh.visible || this.held || this.lying) return;
    const now = performance.now();
    this.doffing ??= now;
    const t = Math.min(1, (now - this.doffing) / DOFF_MS);
    if (t >= 1) {
      this.doffing = undefined;
      mesh.visible = false;
      this.still();
      return;
    }
    // Pulled up (eased in), a quarter turn, smaller as it goes.
    mesh.position.set(0, 0.55 * t * t, -0.05 * t);
    mesh.rotation.set(0, t * Math.PI / 2, 0.2 * t);
    mesh.scale.setScalar(1 - 0.6 * t);
  }

  /** Off at once when it was flying off: nothing is shown of it (the Lab's settings). */
  settle() {
    if (this.doffing === undefined) return;
    this.doffing = -Infinity;
    this.wear(false);
  }

  /** Draws the World's gesture: pulled in vain, held by `holder`, let go (docs/189). */
  play(gesture: JacketDrawn | undefined, holder: Object3D | undefined) {
    const now = performance.now();
    if (gesture?.key !== this.key) {
      this.key = gesture?.key;
      this.start = this.last = now;
      // Held where it is now: before R-01 or the part has moved.
      holder?.updateWorldMatrix(true, false);
      this.chassis.updateWorldMatrix(true, false);
      this.hand = gesture?.mode === 'tug' && holder ? this.gripAt(this.chassis.matrixWorld, new Vector3()).applyMatrix4(holder.matrixWorld.clone().invert()) : this.hand;
      this.loose = undefined;
      if (gesture?.mode === 'take') this.take(holder);
      this.falling = gesture?.mode === 'drop' && this.held !== undefined;
      if (this.falling && this.holder) this.follow(this.holder);
      this.toss = this.falling && gesture?.into ? this.aim(gesture.into, gesture.rest ?? 0) : undefined;
      if (!gesture && !this.lying && this.held) {
        this.held = undefined;
        this.chassis.add(this.mesh);
        this.still();
      }
    }
    const seconds = Math.min(0.1, (now - this.last) / 1000);
    this.last = now;
    const t = (now - this.start) / 1000;
    this.tugging = gesture?.mode === 'tug' && this.worn && t < (gesture.hard ? HAUL : TUG).seconds;
    if (this.tugging) this.stretch(this.pulled(gesture?.hard === true, t, holder));
    // Out of R-01 at full stretch: the tips catch up with the jaws, past them, and back.
    else if (gesture?.mode === 'take' && t < 1) this.stretch(this.ahead.copy(this.taken).multiplyScalar(snapBack(t) * (1 - t)), true);
    else this.stretch(STILL);
    if (!this.held || this.lying) return;
    if (this.toss) this.fly(this.toss, t);
    else if (this.falling) this.fall(seconds, t, gesture?.rest ?? 0);
    else {
      if (holder) this.follow(holder);
      this.swing(seconds);
    }
    if (this.held) this.put();
  }

  /** How far the cloth is pulled now: as far as the part that holds it went, or as the common numbers say without one. */
  private pulled(hard: boolean, t: number, holder: Object3D | undefined): Vector3 {
    const share = hard ? haulPull(t) : tugPull(t);
    const out = this.ahead.set(0, TUG.up, TUG.back);
    if (!this.hand || !holder) return out.multiplyScalar(share);
    // Out of the jaws: back from where they let it go.
    if (t >= (hard ? HAUL.release : TUG.release)) this.loose ??= t;
    if (this.loose !== undefined) {
      const after = t - this.loose;
      return out.copy(this.taken).multiplyScalar(after < 0.6 ? snapBack(after) * (1 - after / 0.6) : 0);
    }
    holder.updateWorldMatrix(true, false);
    this.chassis.updateWorldMatrix(true, false);
    out.copy(this.hand).applyMatrix4(holder.matrixWorld).applyMatrix4(this.scratch.copy(this.chassis.matrixWorld).invert());
    out.set(out.x, out.y - JACKET_GRIP.y, out.z - JACKET_GRIP.z);
    // Already gone further than the cloth gives: it slipped before this image.
    if (!hard && out.length() > 1.25 * Math.hypot(TUG.up, TUG.back)) {
      this.loose = t;
      return out.copy(this.taken);
    }
    this.taken.copy(out);
    return out;
  }

  /** The cloth between what is pulled and the two front tips, that stay on R-01's arms; `held`, what is pulled stays instead. */
  private stretch(pull: Vector3, held = false) {
    const folded = this.worn || !this.held ? 0 : Math.max(this.folded, step(FOLD[0], FOLD[1], this.grip.distanceTo(this.held.from)));
    const strain = pull.length() / TUG.back;
    if (!strain && !this.pull.lengthSq() && folded === this.folded) return;
    const refold = folded !== this.folded;
    this.folded = folded;
    this.pull.copy(pull);
    const kept = held ? 1 : 0;
    const position = this.mesh.geometry.getAttribute('position') as BufferAttribute;
    for (let i = 0; i < position.count; i++) {
      const [x, y, z] = jacketFold(this.rest[i * 3]!, this.rest[i * 3 + 1]!, this.rest[i * 3 + 2]!, folded);
      const share = tugShare(z);
      // Longer, so a little narrower where it gives (between the tips and the hands of the gripper).
      const thin = 4 * share * (1 - share) * strain;
      position.setXYZ(i, x * (1 - 0.1 * thin) + pull.x * (share - kept), y + pull.y * (share - kept), z + pull.z * (share - kept));
    }
    position.needsUpdate = true;
    if (refold) this.mesh.geometry.computeVertexNormals();
  }

  /** It goes where the part that holds it goes. */
  private follow(holder: Object3D) {
    holder.updateWorldMatrix(true, false);
    this.held!.place.multiplyMatrices(holder.matrixWorld, this.held!.offset);
    this.world.copy(this.held!.place);
    this.gripAt(this.held!.place, this.grip);
    this.held!.axis.set(1, 0, 0).transformDirection(this.held!.place);
    this.tilt(this.angle);
  }

  /** Held where it is now: its world place against the holder's, kept as long as it holds. */
  private take(holder: Object3D | undefined) {
    this.doffing = undefined;
    this.holder = holder;
    this.worn = false;
    this.mesh.visible = true;
    this.chassis.updateWorldMatrix(true, true);
    holder?.updateWorldMatrix(true, false);
    // Stretched, what the jaws hold is already on its way.
    this.taken.copy(this.pull);
    const place = this.mesh.matrixWorld.clone().multiply(this.scratch.makeTranslation(this.taken.x, this.taken.y, this.taken.z));
    const offset = holder ? holder.matrixWorld.clone().invert().multiply(place) : new Matrix4();
    this.angle = this.spin = 0;
    const from = this.gripAt(place, new Vector3());
    this.before.copy(from);
    this.grip.copy(from);
    this.speed.set(0, 0, 0);
    this.held = { offset, place, from, axis: new Vector3() };
    // No longer on R-01: its own shakes must not move it.
    this.top().add(this.mesh);
  }

  private gripAt(place: Matrix4, out: Vector3) {
    return out.set(0, JACKET_GRIP.y, JACKET_GRIP.z).applyMatrix4(place);
  }

  /** Its weight and the holder's starts and stops swing it about the line between the jaws. */
  private swing(seconds: number) {
    const held = this.held!;
    this.gripAt(held.place, this.grip);
    held.axis.set(1, 0, 0).transformDirection(held.place);
    if (seconds > 0) {
      // What it feels: its weight, less the grip's own acceleration.
      this.push.copy(this.grip).sub(this.before).divideScalar(seconds);
      const [vx, vy, vz] = [this.push.x, this.push.y, this.push.z];
      // Against its smoothed speed, never from one image to the next: uneven images made it shake.
      this.push.sub(this.speed).divideScalar(-SWING.smooth).clampLength(0, 12);
      this.push.y -= GRAVITY;
      this.push.divideScalar(GRAVITY);
      this.speed.lerp(new Vector3(vx, vy, vz), 1 - Math.exp(-seconds / SWING.smooth));
      this.before.copy(this.grip);
      const free = step(CLEAR[0], CLEAR[1], this.grip.distanceTo(held.from));
      // Its middle, from the jaws, in the plane it swings in: ahead of them (−z of the jacket).
      const ahead = new Vector3(0, -0.35, -1).normalize().transformDirection(held.place);
      const parts = Math.max(1, Math.ceil(seconds / 0.01));
      for (let k = 0; k < parts; k++) {
        const arm = ahead.clone().applyAxisAngle(held.axis, this.angle);
        const pull = arm.cross(this.push).dot(held.axis) * SWING.weight;
        this.spin += (free * pull - SWING.stiff * this.angle - SWING.damping * this.spin) * seconds / parts;
        this.angle = Math.max(-SWING.most, Math.min(SWING.most, this.angle + this.spin * seconds / parts));
      }
      if (Math.abs(this.angle) >= SWING.most) this.spin = 0;
    }
    this.world.copy(held.place);
    this.tilt(this.angle);
  }

  /** Turns `world` by `angle` about the jaws' line, through the point they hold. */
  private tilt(angle: number) {
    const { x, y, z } = this.grip;
    this.world.premultiply(this.scratch.makeTranslation(-x, -y, -z))
      .premultiply(this.scratch.makeRotationFromQuaternion(this.turn.setFromAxisAngle(this.held!.axis, angle)))
      .premultiply(this.scratch.makeTranslation(x, y, z));
  }

  /** From where it is let go to the bin at `x, z`: it ends upright in it, its print up, its lowest point at `rest`. */
  private aim([x, z]: readonly [number, number], rest: number): Toss {
    const box = this.shape;
    const [spot, turned, scale] = [new Vector3(), new Quaternion(), new Vector3()];
    this.world.decompose(spot, turned, scale);
    const from = box.getCenter(new Vector3()).applyMatrix4(this.world);
    const to = new Vector3(x, rest + (box.max.z - box.min.z) / 2 * scale.z, z);
    const way = new Vector3(x - from.x, 0, z - from.z);
    if (way.lengthSq() < 1e-6) way.set(1, 0, 0);
    way.normalize();
    const across = new Vector3().crossVectors(UP, way);
    // Its length (z) up, its print read from the right of its way.
    const upright = new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(way, across, UP)).premultiply(this.turn.setFromAxisAngle(way, BIN_LEAN));
    return { from, to, turned, upright, across, scale, ...tossFlight(from.y, to.y) };
  }

  /** In the air, turning over; then in the bin, squashed by its fall and up again. */
  private fly(toss: Toss, t: number) {
    const share = Math.min(1, t / toss.seconds);
    const after = t - toss.seconds;
    const middle = this.push.copy(toss.from).lerp(toss.to, share);
    if (share < 1) middle.y = toss.from.y + toss.up * t - TOSS.gravity / 2 * t * t;
    const size = this.scratch.identity();
    const centre = this.shape.getCenter(new Vector3());
    const turned = toss.turned.clone().slerp(toss.upright, share * share * (3 - 2 * share))
      .premultiply(this.turn.setFromAxisAngle(toss.across, TOSS.turns * 2 * Math.PI * share));
    let [wide, long] = [1, 1];
    if (after > 0) {
      const left = Math.max(0, 1 - after / BIN_SECONDS);
      const squash = 0.4 * Math.sin(after * 17) * Math.exp(-8 * after) * left;
      [wide, long] = [1 + squash * 0.25, 1 - squash];
      middle.y -= (this.shape.max.z - this.shape.min.z) / 2 * toss.scale.z * squash;
      turned.premultiply(this.turn.setFromAxisAngle(toss.across, 0.1 * Math.sin(after * 13) * Math.exp(-7 * after) * left));
    }
    this.world.compose(middle, turned, new Vector3(toss.scale.x * wide, toss.scale.y * wide, toss.scale.z * long))
      .multiply(size.makeTranslation(-centre.x, -centre.y, -centre.z));
    if (after >= BIN_SECONDS) this.land();
  }

  /** Thrown as it was let go: its way and its swing go on, its weight takes it down to `rest`. */
  private fall(seconds: number, t: number, rest: number) {
    this.speed.y -= GRAVITY * seconds;
    this.grip.addScaledVector(this.speed, seconds);
    this.world.premultiply(this.scratch.makeTranslation(this.speed.x * seconds, this.speed.y * seconds, this.speed.z * seconds));
    this.tilt(this.spin * seconds);
    if (rest > 0) {
      let low = Infinity;
      const point = new Vector3();
      const box = this.shape;
      for (let k = 0; k < 8; k++) low = Math.min(low, point.set(k & 1 ? box.min.x : box.max.x, k & 2 ? box.min.y : box.max.y, k & 4 ? box.min.z : box.max.z).applyMatrix4(this.world).y);
      if (low > rest) return;
      this.world.premultiply(this.scratch.makeTranslation(0, rest - low, 0));
      // On an edge: it stops there and flops onto its nearest flat side.
      const up = point.set(0, 1, 0).transformDirection(this.world);
      const flat = new Vector3(0, up.y < 0 ? -1 : 1, 0);
      const left = up.angleTo(flat);
      this.speed.set(0, 0, 0);
      this.spin = 0;
      if (left < 0.03) return this.land();
      this.grip.setFromMatrixPosition(this.world);
      const share = Math.min(1, seconds / FLOP_SECONDS + 0.02 / left);
      this.held!.axis.crossVectors(up, flat).normalize();
      this.tilt(left * share);
    } else if (t >= FALL_SECONDS) {
      this.mesh.visible = false;
      this.held = undefined;
      this.falling = false;
    }
  }

  /** It lies where it fell: R-01 drives off without it. */
  private land() {
    this.lying = true;
    this.falling = false;
    this.toss = undefined;
    this.world.decompose(this.mesh.position, this.mesh.quaternion, this.mesh.scale);
  }

  /** What the robot stands in. */
  private top() {
    let root: Object3D = this.chassis;
    while (root.parent) root = root.parent;
    return root;
  }

  /** Puts the mesh at `world`. */
  private put() {
    if (this.lying) return;
    this.world.decompose(this.mesh.position, this.mesh.quaternion, this.mesh.scale);
  }

  dispose() {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.material.map?.dispose();
    this.mesh.material.dispose();
  }
}

/**
 * The straitjacket's canvas: cloth all over, TRAINEE in large stencil letters and SUPERVISED
 * TRAINING under it, as printed on the back of a work jacket. `aspect`: height / width of the
 * back panel. Undefined without a DOM (unit tests): the jacket is then plain cloth.
 */
function printed(aspect: number) {
  if (typeof document === 'undefined') return undefined;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = Math.round(256 * aspect);
  const context = canvas.getContext('2d');
  if (!context) return undefined;
  const { width, height } = canvas;
  context.fillStyle = CLOTH;
  context.fillRect(0, 0, width, height);
  context.fillStyle = INK;
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  const fit = (text: string, size: number, y: number, weight: string) => {
    context.font = `${weight} ${size}px Impact, 'Arial Black', sans-serif`;
    const scale = Math.min(1, (width * 0.9) / context.measureText(text).width);
    context.save();
    context.translate(width / 2, y);
    context.scale(scale, 1);
    context.fillText(text, 0, 0);
    context.restore();
  };
  fit('TRAINEE', Math.round(height * 0.36), height * 0.4, '900');
  context.fillRect(width * 0.08, height * 0.63, width * 0.84, Math.max(2, height * 0.025));
  fit('SUPERVISED TRAINING', Math.round(height * 0.13), height * 0.77, '700');
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}
