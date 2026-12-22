import * as T from 'three';
import type { Entity } from '../content/room';
import { patchTones } from './bd-tones';
import { NO_OUTLINE } from './outline';

/**
 * Drawing of the workshop capsule (ADR 0148), loaded on demand with the first level that has
 * one (`capsule-loader.ts`). The extra low-poly V4 model (prototypes/capsule-atelier-v4) built
 * once per view in three parts: the fixed shell, the lid (turning about its back hinge) and the
 * facade (turning about the front of the lid), plus the lit parts in one object: the lamp on the
 * back wall (it stays with the box, greg 2026-12-22) and the reserve gauge on the inside of the
 * facade. A pose moves groups; only the lit parts (about 40 triangles) are rebuilt, while the
 * facade turns, the lamp lights up or the gauge changes. About 120 triangles, 4 draw calls.
 */
type Vec3 = [number, number, number];
/** The V4 envelope (m), as `CAPSULE_REFERENCE` of content/capsule.ts (not imported: that module stays in the game's chunk). */
const CAPSULE_REFERENCE = { width: 1.14, height: 0.9, hinge: 0.78, floor: 0.15 } as const;
type Hex = string;

const C = {
  cream: '#d8d2bf', orange: '#de792d', dark: '#343c42', steel: '#8c999d', gold: '#d9a83b',
  green: '#89e45d', off: '#34463d', red: '#f06a52', lamp: '#ffe4b2', lampOff: '#6f6a5c',
} as const;

/** Triangles with flat colours, in one frame of the model. */
class Faces {
  readonly positions: number[] = [];
  readonly colors: number[] = [];
  private readonly color = new T.Color();

  face(points: readonly Vec3[], hex: Hex) {
    this.color.set(hex);
    for (let i = 1; i < points.length - 1; i++) {
      for (const point of [points[0]!, points[i]!, points[i + 1]!]) {
        this.positions.push(...point);
        this.colors.push(this.color.r, this.color.g, this.color.b);
      }
    }
  }

  /** A box (centre, size); `bevel` cuts its vertical edges (the V4's chamfered posts). */
  box(x: number, y: number, z: number, w: number, h: number, d: number, hex: Hex) {
    const q = [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]];
    const low = q.map(([a, c]) => [x + a!, y - h / 2, z + c!] as Vec3);
    const high = q.map(([a, c]) => [x + a!, y + h / 2, z + c!] as Vec3);
    this.face(low, hex);
    this.face([...high].reverse(), hex);
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      this.face([low[i]!, high[i]!, high[j]!, low[j]!], hex);
    }
  }

  /** A flat band on the front (z constant). */
  band(x0: number, x1: number, y0: number, y1: number, z: number, hex: Hex) {
    this.face([[x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]], hex);
  }

  geometry() {
    const geometry = new T.BufferGeometry();
    geometry.setAttribute('position', new T.Float32BufferAttribute(this.positions, 3));
    geometry.setAttribute('color', new T.Float32BufferAttribute(this.colors, 3));
    geometry.computeVertexNormals();
    return geometry;
  }
}

/** The fixed shell: two sides, the back, the floor with its ramp, the two contacts. */
function shell() {
  const f = new Faces();
  const { hinge: Y, floor } = CAPSULE_REFERENCE;
  for (const sign of [-1, 1]) {
    f.box(sign * 0.525, Y / 2, 0, 0.09, Y, 1.2, C.cream);
    const x = sign * 0.5706;
    f.face([[x, 0.035, -0.6], [x, 0.035, 0.6], [x, 0.15, 0.6], [x, 0.15, -0.6]], C.dark);
    f.band(sign < 0 ? -0.57 : 0.48, sign < 0 ? -0.48 : 0.57, 0.035, 0.15, 0.6006, C.dark);
  }
  f.box(0, Y / 2, -0.55, 0.96, Y, 0.1, C.cream);
  f.band(-0.57, 0.57, 0.035, 0.15, -0.6006, C.dark);
  f.box(0, floor / 2, -0.17, 0.96, floor, 0.66, C.dark);
  // The ramp inside the envelope, with two steel strips.
  const x = 0.48;
  const [z0, z1, y0, y1] = [0.16, 0.6, floor, 0.012];
  f.face([[-x, y1, z1], [x, y1, z1], [x, y0, z0], [-x, y0, z0]], C.dark);
  f.face([[-x, 0, z0], [-x, y0, z0], [-x, y1, z1], [-x, 0, z1]], C.dark);
  f.face([[x, 0, z0], [x, 0, z1], [x, y1, z1], [x, y0, z0]], C.dark);
  f.face([[-x, 0, z1], [-x, y1, z1], [x, y1, z1], [x, 0, z1]], C.dark);
  const rise = (z: number) => y0 + (y1 - y0) * (z - z0) / (z1 - z0) + 0.002;
  for (const t of [0.32, 0.66]) {
    const z = z0 + (z1 - z0) * t;
    f.face([[-0.4, rise(z + 0.025), z + 0.025], [0.4, rise(z + 0.025), z + 0.025], [0.4, rise(z), z], [-0.4, rise(z), z]], C.steel);
  }
  // The two contacts, either side of the dock (CAPSULE_DOCK, z −0.045).
  for (const cx of [-0.26, 0.26]) f.face([[cx - 0.11, floor + 0.002, -0.205], [cx - 0.11, floor + 0.002, 0.115], [cx + 0.11, floor + 0.002, 0.115], [cx + 0.11, floor + 0.002, -0.205]], C.gold);
  return f;
}

/** The lid, in its own frame: origin on the back hinge, extending towards +Z. */
function lid() {
  const f = new Faces();
  const { width: W, height, hinge } = CAPSULE_REFERENCE;
  const thick = height - hinge;
  f.box(0, thick / 2, 0.6, W, thick, 1.2, C.cream);
  // The seam between lid and base, on the front and the sides.
  f.band(-0.57, 0.57, 0.001, 0.01, 1.2006, C.steel);
  for (const sign of [-1, 1]) f.face([[sign * 0.5706, 0.001, 0], [sign * 0.5706, 0.001, 1.2], [sign * 0.5706, 0.01, 1.2], [sign * 0.5706, 0.01, 0]], C.steel);
  return f;
}

/** The facade, in its own frame: origin on the front edge of the lid, hanging down. */
function facade() {
  const f = new Faces();
  f.box(0, -0.39, -0.025, 0.96, 0.78, 0.05, C.cream);
  f.band(-0.48, 0.48, -0.745, -0.63, 0.0006, C.dark);
  f.band(-0.38, 0.38, -0.58, -0.535, 0.0006, C.orange);
  return f;
}

/** `off` to `on` as `level` goes from 0 to 1. */
const lit = (off: Hex, on: Hex, level: number): Hex => `#${new T.Color(off).lerp(new T.Color(on), level).getHexString()}`;

/**
 * The lit parts, in the model's frame: the lamp (its base and its tube) high on the back wall, and on
 * the inside of the facade, where `door` puts it, the gauge's plate and its five cells filled to
 * `gauge` (0..1), red under one fifth. All as bright as `level` (0..1).
 */
function glow(gauge: number, level: number, door: T.Matrix4) {
  const f = new Faces();
  f.box(0, 0.66, -0.494, 0.72, 0.13, 0.012, C.dark);
  f.box(0, 0.66, -0.484, 0.6, 0.06, 0.008, lit(C.lampOff, C.lamp, level));
  // The gauge lies in the middle of the inner face: (x, y, z) of the V4 drawing → (x, −0.27 − (z − 0.54),
  // −0.05 + y) of the facade.
  const point = new T.Vector3();
  const at = (x: number, depth: number, z: number): Vec3 => point.set(x, -0.27 - (z - 0.54), -0.05 + depth).applyMatrix4(door).toArray();
  f.face([at(-0.24, -0.001, 0.54), at(0.24, -0.001, 0.54), at(0.24, -0.001, 0.78), at(-0.24, -0.001, 0.78)], C.dark);
  const charge = Math.max(0, Math.min(1, gauge)) * 100;
  for (let i = 0; i < 5; i++) {
    const x = -0.205 + i * 0.083;
    f.face([at(x, -0.002, 0.59), at(x + 0.071, -0.002, 0.59), at(x + 0.071, -0.002, 0.73), at(x, -0.002, 0.73)], C.off);
    const k = Math.max(0, Math.min(1, (charge - i * 20) / 20));
    if (k > 0) f.face([at(x, -0.003, 0.59), at(x + 0.071 * k, -0.003, 0.59), at(x + 0.071 * k, -0.003, 0.73), at(x, -0.003, 0.73)], lit(C.off, charge <= 20 ? C.red : C.green, level));
  }
  return f;
}

/**
 * The shell and the lid in one geometry, the lid at rest on its hinge: a capsule that opens only at
 * the front never moves its lid (lot SORTIE-1), one object drawn instead of two.
 */
function sealed() {
  const whole = shell();
  const top = lid();
  for (let i = 0; i < top.positions.length; i += 3) {
    whole.positions.push(top.positions[i]!, top.positions[i + 1]! + CAPSULE_REFERENCE.hinge, top.positions[i + 2]! - 0.6);
  }
  whole.colors.push(...top.colors);
  return whole;
}

/** What the capsule's pose is made of, as the World gives it (`Capsules.pose`). */
export interface CapsuleVisualPose {
  readonly lift: number;
  readonly angle: number;
  readonly flap: number;
  readonly progress: number;
  readonly gauge: number;
  /** Power of its lamp (0 dark, 1 full). */
  readonly lamp: number;
}

/** Materials shared by every capsule of a view. */
export class CapsuleMaterials {
  readonly body = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.78, metalness: 0.05, side: T.DoubleSide });
  readonly lit = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide });
  private shared?: { shell: T.BufferGeometry; lid: T.BufferGeometry; facade: T.BufferGeometry; post: T.BufferGeometry; sealed: T.BufferGeometry };

  constructor() {
    this.body.name = 'capsule';
    patchTones(this.body);
  }

  /** The fixed geometries, built once for every capsule (the gauge is each capsule's own). */
  geometries() {
    this.shared ??= {
      shell: shell().geometry(), lid: lid().geometry(), facade: facade().geometry(),
      post: new T.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), sealed: sealed().geometry(),
    };
    return this.shared;
  }

  dispose() {
    this.body.dispose();
    this.lit.dispose();
    if (this.shared) for (const geometry of Object.values(this.shared)) geometry.dispose();
    this.shared = undefined;
  }
}

const UP = new T.Vector3(0, 1, 0);

/** One capsule in the scene: a group sized like its entity, whose parts follow the pose. */
export class CapsuleVisual {
  readonly object = new T.Group();
  private readonly lid = new T.Group();
  private readonly facade = new T.Group();
  private readonly glow: T.Mesh;
  private readonly posts: T.Mesh[] = [];
  private readonly struts: T.Mesh[] = [];
  private readonly door = new T.Matrix4();
  private last = '';
  private readonly strut = new T.Vector3();

  /** `scale`: stretch of the reference on each local axis (`capsuleScale`). */
  constructor(entity: Entity, scale: readonly [number, number, number], materials: CapsuleMaterials, cast: boolean) {
    const parts = materials.geometries();
    const mesh = (geometry: T.BufferGeometry, material: T.Material) => {
      const item = new T.Mesh(geometry, material);
      item.castShadow = cast && material === materials.body;
      item.receiveShadow = material === materials.body;
      return item;
    };
    const inner = new T.Group();
    inner.scale.set(...scale);
    // The model stands on y = 0; the entity's position is its centre.
    inner.position.y = -entity.size[1] / 2;
    this.object.add(inner);
    this.object.rotation.y = ((entity.yaw ?? 0) % 4) * Math.PI / 2;
    this.object.name = entity.id;
    // A capsule that opens only at the front never lifts nor turns its lid (`capsulePose`): its shell
    // and lid are one object, and it has no posts nor struts to draw (lot SORTIE-1: five objects
    // fewer, the hall of Complexe at its budget).
    const lifts = entity.mechanism?.type !== 'capsule' || entity.mechanism.opening !== 'facade';
    inner.add(mesh(lifts ? parts.shell : parts.sealed, materials.body), this.lid);
    this.lid.position.set(0, CAPSULE_REFERENCE.hinge, -0.6);
    if (lifts) this.lid.add(mesh(parts.lid, materials.body));
    this.lid.add(this.facade);
    this.facade.position.set(0, 0, 1.2);
    this.facade.add(mesh(parts.facade, materials.body));
    this.glow = mesh(new T.BufferGeometry(), materials.lit);
    inner.add(this.glow);
    for (const x of lifts ? [-0.525, 0.525] : []) {
      const post = mesh(parts.post, materials.body);
      post.position.set(x, CAPSULE_REFERENCE.hinge, -0.55);
      const strut = mesh(parts.post, materials.body);
      // Thin sticks inside the capsule's own contour (lot RENDU-1): no hull of their own, four
      // draw calls saved; the shell, the lid and the front keep the line around the whole.
      post.userData[NO_OUTLINE] = true;
      strut.userData[NO_OUTLINE] = true;
      this.posts.push(post);
      this.struts.push(strut);
      inner.add(post, strut);
    }
  }

  /** Applies a pose; returns true when something moved (a new picture is due). */
  update(pose: CapsuleVisualPose) {
    const key = `${pose.lift},${pose.angle},${pose.flap},${Math.round(pose.gauge * 20)},${Math.round(pose.lamp * 20)}`;
    if (key === this.last) return false;
    this.last = key;
    const { hinge } = CAPSULE_REFERENCE;
    const angle = -pose.angle * Math.PI / 180;
    this.lid.position.y = hinge + pose.lift;
    this.lid.rotation.x = angle;
    this.facade.rotation.x = -pose.flap * Math.PI / 180;
    const open = pose.progress > 0.001;
    this.glow.visible = open;
    if (open) {
      this.lid.updateMatrix();
      this.facade.updateMatrix();
      this.door.multiplyMatrices(this.lid.matrix, this.facade.matrix);
      this.glow.geometry.dispose();
      this.glow.geometry = glow(Math.round(Math.max(0, Math.min(1, pose.gauge)) * 20) / 20, Math.round(pose.lamp * 20) / 20, this.door).geometry();
    }
    // Telescopic posts (only their length out of the walls) and the struts from the walls to the lid.
    for (const post of this.posts) {
      post.visible = pose.lift > 0.002;
      post.scale.set(0.045, Math.max(0.001, pose.lift), 0.045);
    }
    this.struts.forEach((strut, index) => {
      const x = index ? 0.525 : -0.525;
      // The lid point (x, 0, 0.34) of its frame, in the model.
      const by = hinge + pose.lift - 0.34 * Math.sin(angle);
      const bz = -0.6 + 0.34 * Math.cos(angle);
      const [ay, az] = [0.29, -0.4];
      if (by <= hinge + 0.012) {
        strut.visible = false;
        return;
      }
      // Only the part above the wall shows: from where the strut leaves the wall to the lid.
      const t = (hinge - ay) / (by - ay);
      const my = hinge;
      const mz = az + (bz - az) * t;
      this.strut.set(0, by - my, bz - mz);
      const length = this.strut.length();
      strut.visible = true;
      strut.position.set(x, my, mz);
      strut.scale.set(0.034, length, 0.034);
      strut.quaternion.setFromUnitVectors(UP, this.strut.normalize());
    });
    return true;
  }

  dispose() {
    this.glow.geometry.dispose();
    this.object.removeFromParent();
  }
}
