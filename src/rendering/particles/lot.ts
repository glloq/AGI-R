import { BufferAttribute, BufferGeometry, Color, DynamicDrawUsage, Frustum, Matrix4, Mesh, MeshBasicMaterial, MeshLambertMaterial, Sphere, Vector3, type Camera, type Material, type Scene } from 'three';
import { PARTICLE_LOOKS, wayOf } from '../../content/particle-looks';
import type { ParticleJet, ParticleKind } from '../../content/particles';
import { particlePicture, PICTURE_CELLS, type PictureCell } from './picture';

/*
 * The particles of a room (docs/175, ADR 0247): small pictures turned to the camera, two triangles
 * each, cut out rather than transparent, all in one geometry the processor writes: one draw call
 * whatever the number of jets (two with sparks, which shine without the lamps). Where each one is
 * follows from the clock alone; a slot keeps where it was born, so that what comes out of something
 * that moves stays behind it.
 */

/** In the air at once in a room; beyond, every jet gives up the same share. */
export const MOST_PARTICLES = 160;
/** Further than this from the camera (m), a jet is a dot: not drawn. */
const FAR = 25;
/** Up to here (m) a jet has all its particles; further, fewer and larger ones fill the same place. */
const NEAR = 6;
/** Seen smaller than this (size over distance, about a pixel and a half), nothing is drawn. */
const LEAST = 0.0025;

interface Motion {
  /** Metres per second squared, upwards. */
  readonly pull: number;
  /** How fast the air stops it (per second). */
  readonly drag: number;
  /** Times its size at birth, and at the end of its life. */
  readonly from: number;
  readonly to: number;
  /** Along the way it goes (over 1), or thickness of a flake that tumbles (under 1). */
  readonly stretch: number;
  /** Metres it sways. */
  readonly sway: number;
}
const MOTIONS: Readonly<Record<ParticleKind, Motion>> = {
  steam: { pull: 0.15, drag: 1.6, from: 0.35, to: 1.2, stretch: 1, sway: 0.03 },
  smoke: { pull: 0.1, drag: 0.8, from: 0.35, to: 1.5, stretch: 1, sway: 0.05 },
  dust: { pull: -0.03, drag: 0.8, from: 1, to: 1, stretch: 1, sway: 0.06 },
  drops: { pull: -5, drag: 0, from: 1, to: 1, stretch: 1.8, sway: 0 },
  bubbles: { pull: 0.12, drag: 1, from: 0.6, to: 1.1, stretch: 1, sway: 0.04 },
  sparks: { pull: -5, drag: 1, from: 1, to: 0.6, stretch: 3.5, sway: 0 },
  chips: { pull: -7, drag: 0.6, from: 1, to: 1, stretch: 0.3, sway: 0 },
  confetti: { pull: -1.6, drag: 1.8, from: 1, to: 1, stretch: 0.15, sway: 0.05 },
};
const CONFETTI = ['#ff5a7a', '#ffc23d', '#35c46a', '#3d9bff', '#c06bff'];

/** Where something that lets particles out is, now. */
export interface Emitter {
  readonly id: string;
  readonly jets: readonly ParticleJet[];
  /** Size of its box in its own frame (m). */
  readonly size: readonly [number, number, number];
  /** From its own frame, centred, to the room. */
  readonly frame: Matrix4;
  /** Share of its particles each jet lets out, 0 to 1. */
  readonly flow: (jet: ParticleJet) => number;
}

/** One particle of a jet: the life it is in, where it was born and the way it goes. */
interface Slot { life: number; live: boolean; readonly at: Vector3; readonly to: Vector3 }

/** Always the same for the same number: two pictures of an instant are the same. */
const chance = (seed: number) => { const x = Math.sin(seed * 12.9898) * 43758.5453; return x - Math.floor(x); };

/** Corners of a picture: across, up. */
const CORNERS = [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]] as const;

class Batch {
  readonly mesh: Mesh<BufferGeometry, Material>;
  /** Written so far in this picture. */
  count = 0;

  constructor(name: string, most: number, material: Material) {
    const geometry = new BufferGeometry();
    for (const [key, array, size, normalized] of [
      ['position', new Float32Array(most * 12), 3, false], ['normal', new Int8Array(most * 16), 4, true],
      ['color', new Float32Array(most * 12), 3, false], ['uv', new Float32Array(most * 8), 2, false],
    ] as const) {
      const attribute = new BufferAttribute(array, size, normalized);
      attribute.setUsage(DynamicDrawUsage);
      geometry.setAttribute(key, attribute);
    }
    const index = new Uint16Array(most * 6);
    for (let k = 0; k < most; k++) index.set([0, 1, 2, 0, 2, 3].map(corner => k * 4 + corner), k * 6);
    geometry.setIndex(new BufferAttribute(index, 1));
    geometry.setDrawRange(0, 0);
    // All over the room: each jet is looked for in the view, never the whole.
    geometry.boundingSphere = new Sphere();
    this.mesh = new Mesh(geometry, material);
    this.mesh.name = name;
    this.mesh.frustumCulled = false;
    this.mesh.matrixAutoUpdate = false;
    // Never what the pointer finds: the author clicks what is behind.
    this.mesh.raycast = () => undefined;
  }

  /** A picture centred on (x, y, z), its sides `across` and `up` (m); `facing` its front, `dome` how round the lamps see it. */
  add(x: number, y: number, z: number, across: Vector3, up: Vector3, facing: Vector3, dome: number, cell: PictureCell, color: Color) {
    const { geometry } = this.mesh;
    const positions = geometry.getAttribute('position').array, normals = geometry.getAttribute('normal').array;
    const colors = geometry.getAttribute('color').array, uvs = geometry.getAttribute('uv').array;
    const first = this.count++ * 4;
    const wide = dome * 2 / across.length(), high = dome * 2 / up.length();
    CORNERS.forEach(([u, v], k) => {
      const out = (first + k) * 3, normal = (first + k) * 4, uv = (first + k) * 2;
      positions[out] = x + across.x * u + up.x * v;
      positions[out + 1] = y + across.y * u + up.y * v;
      positions[out + 2] = z + across.z * u + up.z * v;
      const nx = facing.x + across.x * u * wide + up.x * v * high, ny = facing.y + across.y * u * wide + up.y * v * high, nz = facing.z + across.z * u * wide + up.z * v * high;
      const length = 127 / Math.hypot(nx, ny, nz);
      normals[normal] = nx * length;
      normals[normal + 1] = ny * length;
      normals[normal + 2] = nz * length;
      colors[out] = color.r;
      colors[out + 1] = color.g;
      colors[out + 2] = color.b;
      const [left, right] = PICTURE_CELLS[cell];
      uvs[uv] = u < 0 ? left : right;
      uvs[uv + 1] = v < 0 ? 0 : 1;
    });
  }

  /** Shows what was added since the last call; the number of particles. */
  end() {
    const { count, mesh: { geometry } } = this;
    this.count = 0;
    geometry.setDrawRange(0, count * 6);
    this.mesh.visible = count > 0;
    if (count) for (const name of ['position', 'normal', 'color', 'uv']) {
      const attribute = geometry.getAttribute(name) as BufferAttribute;
      attribute.clearUpdateRanges();
      attribute.addUpdateRange(0, count * 4 * attribute.itemSize);
      attribute.needsUpdate = true;
    }
    return count;
  }

  dispose() {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
  }
}

export class ParticleLot {
  private readonly picture = particlePicture();
  /** Lit by the lamps without highlights nor reflections: the cheapest of the lit materials. */
  private readonly plain = new MeshLambertMaterial({ vertexColors: true, map: this.picture, alphaTest: 0.5 });
  private readonly glowing = new MeshBasicMaterial({ vertexColors: true, map: this.picture, alphaTest: 0.5 });
  private readonly lit = new Batch('agi-particles', MOST_PARTICLES, this.plain);
  private readonly glow = new Batch('agi-sparks', MOST_PARTICLES, this.glowing);
  private readonly slots = new Map<string, Slot[]>();
  private readonly colors = new Map<string, Color>();
  private readonly eye = new Vector3();
  private readonly sight = new Frustum();
  private readonly reach = new Sphere();
  private readonly toClip = new Matrix4();
  private readonly right = new Vector3();
  private readonly above = new Vector3();
  private readonly back = new Vector3();
  private readonly across = new Vector3();
  private readonly up = new Vector3();
  private readonly axis = new Vector3();
  /** Particles in the last picture. */
  drawn = 0;

  constructor(scene: Scene) {
    this.plain.name = 'particles';
    this.glowing.name = 'sparks';
    scene.add(this.lit.mesh, this.glow.mesh);
  }

  /** The particles of this instant. `share`: less of them for a slow machine. `whole`: all of them from any distance, for the author who sets them. True when the picture changes. */
  update(seconds: number, emitters: readonly Emitter[], camera: Camera, share = 1, whole = false): boolean {
    this.eye.copy(camera.getWorldPosition(this.eye));
    camera.matrixWorld.extractBasis(this.right, this.above, this.back);
    this.sight.setFromProjectionMatrix(this.toClip.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse), camera.coordinateSystem);
    const due: { emitter: Emitter; jet: ParticleJet; rank: number; near: number }[] = [];
    let asked = 0;
    for (const emitter of emitters) emitter.jets.forEach((jet, rank) => {
      const away = this.away(emitter, jet, whole);
      if (away === undefined) return;
      const near = whole ? 1 : Math.min(1, NEAR / away);
      due.push({ emitter, jet, rank, near });
      if (emitter.flow(jet) > 0) asked += (jet.amount ?? PARTICLE_LOOKS[jet.kind].amount) * near;
    });
    const part = Math.min(share, MOST_PARTICLES / Math.max(1, asked));
    for (const { emitter, jet, rank, near } of due) this.jet(seconds, emitter, jet, rank, part, near);
    const before = this.drawn;
    this.drawn = this.lit.end() + this.glow.end();
    return this.drawn > 0 || before > 0;
  }

  /** How far a jet is (m); undefined when nothing of it can be seen: too far, too small or out of the view. */
  private away({ size, frame }: Emitter, jet: ParticleJet, whole: boolean) {
    const look = PARTICLE_LOOKS[jet.kind], motion = MOTIONS[jet.kind];
    const life = jet.life ?? look.life, across = jet.size ?? look.size;
    const { center } = this.reach;
    center.set(jet.at[0] * size[0], jet.at[1] * size[1], jet.at[2] * size[2]).applyMatrix4(frame);
    const away = center.distanceTo(this.eye);
    if (away > FAR || (!whole && across * Math.max(1, motion.stretch) < LEAST * away)) return undefined;
    // As far as its particles go, and a metre per second for those left behind by what moves.
    const time = motion.drag ? Math.min(life, 1 / motion.drag) : life;
    this.reach.radius = (jet.speed ?? look.speed) * 2.4 * time + Math.abs(motion.pull) * life * life / 2 + (jet.area ?? 0) * 1.5 + across * motion.stretch * 2 + life;
    return this.sight.intersectsSphere(this.reach) ? away : undefined;
  }

  private jet(seconds: number, { id, size, frame, flow }: Emitter, jet: ParticleJet, rank: number, part: number, near: number) {
    const look = PARTICLE_LOOKS[jet.kind], motion = MOTIONS[jet.kind];
    const amount = jet.amount ?? look.amount;
    const life = jet.life ?? look.life, speed = jet.speed ?? look.speed, spread = jet.spread ?? look.spread, area = jet.area ?? 0;
    // Fewer from afar, each larger: the jet keeps its body.
    const across = (jet.size ?? look.size) * Math.min(1.5, Math.sqrt(1 / near));
    const open = flow(jet);
    const key = `${id}/${rank}`;
    let slots = this.slots.get(key);
    if (!slots) this.slots.set(key, slots = []);
    while (slots.length < amount) slots.push({ life: NaN, live: false, at: new Vector3(), to: new Vector3() });
    const batch = jet.kind === 'sparks' ? this.glow : this.lit;
    const puff = jet.kind === 'steam' || jet.kind === 'smoke';
    for (let k = 0; k < amount; k++) {
      const slot = slots[k]!;
      const turn = seconds / life - k / amount;
      const number = Math.floor(turn);
      const seed = number * 7.13 + k * 3.7 + rank * 17.3;
      if (slot.life !== number) {
        slot.life = number;
        // Left out at birth, never on the way, and spread along the jet (golden ratio): no gap, nothing that blinks.
        slot.live = k * 0.618034 % 1 < part * near && open > 0 && chance(seed) < open;
        if (slot.live) {
          const [x, y, z] = wayOf(jet);
          // Straight ahead, or anywhere round as `spread` grows; the place of birth across the way it goes.
          slot.to.set(x + spread * 1.6 * (chance(seed + 1) - 0.5), y + spread * 1.6 * (chance(seed + 2) - 0.5), z + spread * 1.6 * (chance(seed + 3) - 0.5)).transformDirection(frame).multiplyScalar(speed * (0.7 + 0.6 * chance(seed + 4)));
          slot.at.set(jet.at[0] * size[0] + (x ? 0 : area * 2 * (chance(seed + 5) - 0.5)), jet.at[1] * size[1] + (y ? 0 : area * 2 * (chance(seed + 6) - 0.5)), jet.at[2] * size[2] + (z ? 0 : area * 2 * (chance(seed + 7) - 0.5))).applyMatrix4(frame);
        }
      }
      if (!slot.live || this.lit.count + this.glow.count >= MOST_PARTICLES) continue;
      const t = turn - number, age = t * life;
      const gone = motion.drag ? (1 - Math.exp(-motion.drag * age)) / motion.drag : age;
      const fall = motion.pull * age * age / 2;
      const sway = motion.sway * Math.min(1, age * 2);
      // It comes and goes by its size: nothing here is transparent.
      const grown = across * Math.min(1, t * 8, (1 - t) * 4) * (motion.from + (motion.to - motion.from) * t) * (0.7 + 0.6 * chance(seed + 8));
      if (grown <= across * 0.02) continue;
      const { right, above, back, up, axis } = this;
      if (motion.stretch > 1 && axis.copy(slot.to).setY(slot.to.y + motion.pull * age).lengthSq()) {
        // A streak: along the way it goes, as wide as it can be seen.
        axis.normalize();
        this.across.crossVectors(axis, back);
        if (this.across.lengthSq() < 1e-6) this.across.copy(right);
        this.across.normalize().multiplyScalar(grown);
        up.copy(axis).multiplyScalar(grown * motion.stretch);
      } else if (motion.stretch < 1) {
        // A flake that tumbles: a flat square, turned over when its back shows, lit as if it faced the eye.
        axis.set(Math.sin(age * 9 + k), Math.cos(age * 7 + k), Math.sin(age * 5 + 2 * k)).normalize();
        if (axis.dot(back) < 0) axis.negate();
        this.across.set(axis.z, 0, -axis.x);
        if (this.across.lengthSq() < 1e-6) this.across.set(1, 0, 0);
        this.across.normalize();
        up.crossVectors(axis, this.across).multiplyScalar(grown);
        this.across.multiplyScalar(grown);
      } else {
        // A picture turned to the eye, leaning its own way so that no two look alike.
        const lean = (chance(seed + 9) - 0.5) * 0.9, sine = Math.sin(lean) * grown, cosine = Math.cos(lean) * grown;
        this.across.copy(right).multiplyScalar(cosine).addScaledVector(above, sine);
        up.copy(above).multiplyScalar(cosine).addScaledVector(right, -sine);
      }
      const cell = puff ? (chance(seed + 10) < 0.5 ? 'cloud' : 'tuft') : motion.stretch < 1 ? 'flake' : 'ball';
      batch.add(slot.at.x + slot.to.x * gone + sway * Math.sin(age * 3 + k), slot.at.y + slot.to.y * gone + fall, slot.at.z + slot.to.z * gone + sway * Math.cos(age * 2.3 + k * 2), this.across, up, back, motion.stretch < 1 ? 0 : 0.8, cell, this.color(jet.color ?? (jet.kind === 'confetti' ? CONFETTI[k % CONFETTI.length]! : look.color)));
    }
  }

  private color(hex: string) {
    let known = this.colors.get(hex);
    if (!known) this.colors.set(hex, known = new Color(hex));
    return known;
  }

  dispose() {
    this.lit.dispose();
    this.glow.dispose();
    this.plain.dispose();
    this.glowing.dispose();
    this.picture.dispose();
  }
}
