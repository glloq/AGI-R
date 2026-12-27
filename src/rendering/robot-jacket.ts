import { BufferGeometry, CanvasTexture, Float32BufferAttribute, Matrix4, Mesh, MeshStandardMaterial, Quaternion, SRGBColorSpace, Vector3, type BufferAttribute, type Object3D } from 'three';
import { JACKET_GRIP, TUG, tugPull, tugShare } from '../content/jacket';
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
/** Held between two jaws, it swings about the line that joins them (rad/s²: its weight, the grip's stiffness; 1/s: friction). */
const SWING = { weight: 48, inertia: 5, stiff: 34, damping: 3.2, most: 1.1 } as const;
/** It swings once out of R-01: from this way since it was taken (m), fully at the second. */
const CLEAR = [0.2, 0.42] as const;
const GRAVITY = 9.81;
/** Let go with nowhere to land (`rest` 0), it falls this long, then is gone (s). */
const FALL_SECONDS = 0.8;
/** Landed on an edge, it flops flat in about this long (s). */
const FLOP_SECONDS = 0.12;

const step = (from: number, to: number, value: number) => {
  const t = Math.max(0, Math.min(1, (value - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

export class RobotJacket {
  readonly mesh: Mesh<BufferGeometry, MeshStandardMaterial>;
  private readonly rest: Float32Array;
  /** Start of its flight off the robot (ms, `performance.now`), while it flies (lot SORTIE-1). */
  private doffing: number | undefined;
  private worn = true;
  private key: string | undefined;
  /** When the gesture being drawn started, and when it was last drawn (ms). */
  private start = 0;
  private last = 0;
  private stretched = false;
  private tugging = false;
  /** Held or falling: its place against its holder, where that puts it, and how it swings. */
  private held: { readonly offset: Matrix4; readonly place: Matrix4; readonly from: Vector3; readonly axis: Vector3 } | undefined;
  private angle = 0;
  private spin = 0;
  private readonly grip = new Vector3();
  private readonly before = new Vector3();
  private readonly speed = new Vector3();
  private readonly push = new Vector3();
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
        if (this.lying) this.chassis.add(mesh);
        this.held = undefined;
        this.falling = this.lying = false;
        this.doffing = undefined;
        this.still();
        mesh.visible = true;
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
      if (gesture?.mode === 'take') this.take(holder);
      this.falling = gesture?.mode === 'drop' && this.held !== undefined;
      if (!gesture && !this.lying) this.held = undefined;
    }
    const seconds = Math.min(0.1, (now - this.last) / 1000);
    this.last = now;
    const t = (now - this.start) / 1000;
    this.tugging = gesture?.mode === 'tug' && this.worn && t < TUG.seconds;
    this.stretch(this.tugging ? tugPull(t) : 0);
    if (!this.held || this.lying) return;
    if (this.falling) this.fall(seconds, t, gesture?.rest ?? 0);
    else {
      if (holder) {
        holder.updateWorldMatrix(true, false);
        this.held.place.multiplyMatrices(holder.matrixWorld, this.held.offset);
      }
      this.swing(seconds);
    }
    if (this.held) this.put();
  }

  /** The cloth between what is pulled and the two front tips, that stay on R-01's arms. */
  private stretch(pull: number) {
    if (!pull && !this.stretched) return;
    this.stretched = pull !== 0;
    const position = this.mesh.geometry.getAttribute('position') as BufferAttribute;
    for (let i = 0; i < position.count; i++) {
      const [x, y, z] = [this.rest[i * 3]!, this.rest[i * 3 + 1]!, this.rest[i * 3 + 2]!];
      const share = tugShare(z) * pull;
      // Longer, so a little narrower where it gives (between the tips and the hands of the gripper).
      const thin = 4 * tugShare(z) * (1 - tugShare(z)) * pull;
      position.setXYZ(i, x * (1 - 0.06 * share - 0.1 * thin), y + TUG.up * share, z + TUG.back * share);
    }
    position.needsUpdate = true;
  }

  /** Held where it is now: its world place against the holder's, kept as long as it holds. */
  private take(holder: Object3D | undefined) {
    this.doffing = undefined;
    this.worn = false;
    this.mesh.visible = true;
    this.chassis.updateWorldMatrix(true, true);
    holder?.updateWorldMatrix(true, false);
    const place = this.mesh.matrixWorld.clone();
    const offset = holder ? holder.matrixWorld.clone().invert().multiply(place) : new Matrix4();
    this.angle = this.spin = 0;
    const from = this.gripAt(place, new Vector3());
    this.before.copy(from);
    this.speed.set(0, 0, 0);
    this.held = { offset, place, from, axis: new Vector3() };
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
      this.push.sub(this.speed).divideScalar(-seconds).clampLength(0, 25);
      this.push.y -= GRAVITY;
      this.push.divideScalar(GRAVITY);
      this.speed.set(vx, vy, vz);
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

  /** Thrown as it was let go: its way and its swing go on, its weight takes it down to `rest`. */
  private fall(seconds: number, t: number, rest: number) {
    this.speed.y -= GRAVITY * seconds;
    this.grip.addScaledVector(this.speed, seconds);
    this.world.premultiply(this.scratch.makeTranslation(this.speed.x * seconds, this.speed.y * seconds, this.speed.z * seconds));
    this.tilt(this.spin * seconds);
    if (rest > 0) {
      let low = Infinity;
      const point = new Vector3();
      const box = this.mesh.geometry.boundingBox ?? (this.mesh.geometry.computeBoundingBox(), this.mesh.geometry.boundingBox!);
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
    let root: Object3D = this.chassis;
    while (root.parent) root = root.parent;
    root.add(this.mesh);
    this.world.decompose(this.mesh.position, this.mesh.quaternion, this.mesh.scale);
  }

  /** Puts the mesh at `world`, from the chassis that carries it. */
  private put() {
    if (this.lying) return;
    this.chassis.updateWorldMatrix(true, false);
    this.scratch.copy(this.chassis.matrixWorld).invert().multiply(this.world);
    this.scratch.decompose(this.mesh.position, this.mesh.quaternion, this.mesh.scale);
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
