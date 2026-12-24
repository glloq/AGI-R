import { BufferAttribute, BufferGeometry, Color, DynamicDrawUsage, IcosahedronGeometry, Mesh, MeshBasicMaterial, Sphere, Vector3, type Material, type Matrix4, type Scene } from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { PARTICLE_LOOKS, wayOf } from '../../content/particle-looks';
import type { ParticleJet, ParticleKind } from '../../content/particles';

/*
 * The particles of a room (docs/175, ADR 0247): small opaque balls, stretched or flattened, all in
 * one geometry the processor writes, so one draw call whatever the number of jets (two with sparks,
 * which shine without the lamps). Where each one is follows from the clock alone; a slot keeps where
 * it was born, so that what comes out of something that moves stays behind it.
 */

/** In the air at once in a room; beyond, every jet gives up the same share. */
export const MOST_PARTICLES = 400;
/** Further than this from the camera (m), a jet is a dot: not drawn. */
const FAR = 25;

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

/** The ball every particle is made of. */
const BALL = (() => {
  const raw = new IcosahedronGeometry(0.5, 0);
  raw.deleteAttribute('normal');
  raw.deleteAttribute('uv');
  const merged = mergeVertices(raw, 1e-3);
  const points = merged.getAttribute('position').array as Float32Array, faces = [...merged.getIndex()!.array];
  raw.dispose();
  merged.dispose();
  return { points, faces, count: points.length / 3 };
})();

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

class Batch {
  readonly mesh: Mesh<BufferGeometry, Material>;
  private count = 0;

  constructor(name: string, private readonly most: number, material: Material) {
    const geometry = new BufferGeometry();
    for (const [key, array, normalized] of [['position', new Float32Array(most * BALL.count * 3), false], ['normal', new Int8Array(most * BALL.count * 3), true], ['color', new Float32Array(most * BALL.count * 3), false]] as const) {
      const attribute = new BufferAttribute(array, 3, normalized);
      attribute.setUsage(DynamicDrawUsage);
      geometry.setAttribute(key, attribute);
    }
    const index = new Uint16Array(most * BALL.faces.length);
    for (let k = 0; k < most; k++) for (let f = 0; f < BALL.faces.length; f++) index[k * BALL.faces.length + f] = k * BALL.count + BALL.faces[f]!;
    geometry.setIndex(new BufferAttribute(index, 1));
    geometry.setDrawRange(0, 0);
    // All over the room: never culled, so never measured.
    geometry.boundingSphere = new Sphere();
    this.mesh = new Mesh(geometry, material);
    this.mesh.name = name;
    this.mesh.frustumCulled = false;
    this.mesh.matrixAutoUpdate = false;
    // Never what the pointer finds: the author clicks what is behind.
    this.mesh.raycast = () => undefined;
  }

  /** A ball at (x, y, z), `size` across, `stretch` times as long along the unit vector `axis`. */
  add(x: number, y: number, z: number, size: number, axis: Vector3, stretch: number, color: Color) {
    if (this.count >= this.most) return;
    const { geometry } = this.mesh;
    const positions = geometry.getAttribute('position').array, normals = geometry.getAttribute('normal').array, colors = geometry.getAttribute('color').array;
    let out = this.count++ * BALL.count * 3;
    for (let k = 0; k < BALL.points.length; k += 3, out += 3) {
      const px = BALL.points[k]!, py = BALL.points[k + 1]!, pz = BALL.points[k + 2]!;
      const along = px * axis.x + py * axis.y + pz * axis.z;
      const more = along * (stretch - 1), less = along * (1 / stretch - 1);
      positions[out] = x + size * (px + axis.x * more);
      positions[out + 1] = y + size * (py + axis.y * more);
      positions[out + 2] = z + size * (pz + axis.z * more);
      const nx = px + axis.x * less, ny = py + axis.y * less, nz = pz + axis.z * less;
      const length = 127 / Math.hypot(nx, ny, nz);
      normals[out] = nx * length;
      normals[out + 1] = ny * length;
      normals[out + 2] = nz * length;
      colors[out] = color.r;
      colors[out + 1] = color.g;
      colors[out + 2] = color.b;
    }
  }

  /** Shows what was added since the last call; the number of particles. */
  end() {
    const { count, mesh: { geometry } } = this;
    this.count = 0;
    geometry.setDrawRange(0, count * BALL.faces.length);
    this.mesh.visible = count > 0;
    if (count) for (const name of ['position', 'normal', 'color']) {
      const attribute = geometry.getAttribute(name) as BufferAttribute;
      attribute.clearUpdateRanges();
      attribute.addUpdateRange(0, count * BALL.count * 3);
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
  private readonly lit: Batch;
  private readonly glow: Batch;
  private readonly glowing = new MeshBasicMaterial({ vertexColors: true });
  private readonly slots = new Map<string, Slot[]>();
  private readonly colors = new Map<string, Color>();
  private readonly origin = new Vector3();
  private readonly axis = new Vector3();
  /** Particles in the last picture. */
  drawn = 0;

  /** `material`: what the lamps light, coloured by its vertices. */
  constructor(scene: Scene, material: Material) {
    this.lit = new Batch('agi-particles', MOST_PARTICLES, material);
    this.glow = new Batch('agi-sparks', MOST_PARTICLES, this.glowing);
    scene.add(this.lit.mesh, this.glow.mesh);
  }

  /** The particles of this instant. `share`: less of them for a slow machine. True when the picture changes. */
  update(seconds: number, emitters: readonly Emitter[], camera: Vector3, share = 1): boolean {
    const near = emitters.filter(({ frame }) => this.origin.setFromMatrixPosition(frame).distanceToSquared(camera) < FAR * FAR);
    let asked = 0;
    for (const { jets } of near) for (const jet of jets) asked += jet.amount ?? PARTICLE_LOOKS[jet.kind].amount;
    const part = Math.min(share, MOST_PARTICLES / Math.max(1, asked));
    for (const emitter of near) emitter.jets.forEach((jet, rank) => this.jet(seconds, emitter, jet, rank, part));
    const before = this.drawn;
    this.drawn = this.lit.end() + this.glow.end();
    return this.drawn > 0 || before > 0;
  }

  private jet(seconds: number, { id, size, frame, flow }: Emitter, jet: ParticleJet, rank: number, part: number) {
    const look = PARTICLE_LOOKS[jet.kind], motion = MOTIONS[jet.kind];
    const amount = Math.max(1, Math.floor((jet.amount ?? look.amount) * part));
    const life = jet.life ?? look.life, speed = jet.speed ?? look.speed, spread = jet.spread ?? look.spread, area = jet.area ?? 0, across = jet.size ?? look.size;
    const open = flow(jet);
    const key = `${id}/${rank}`;
    let slots = this.slots.get(key);
    if (!slots) this.slots.set(key, slots = []);
    while (slots.length < amount) slots.push({ life: NaN, live: false, at: new Vector3(), to: new Vector3() });
    const batch = jet.kind === 'sparks' ? this.glow : this.lit;
    for (let k = 0; k < amount; k++) {
      const slot = slots[k]!;
      const turn = seconds / life - k / amount;
      const number = Math.floor(turn);
      const seed = number * 7.13 + k * 3.7 + rank * 17.3;
      if (slot.life !== number) {
        slot.life = number;
        slot.live = open > 0 && chance(seed) < open;
        if (slot.live) {
          const [x, y, z] = wayOf(jet);
          // Straight ahead, or anywhere round as `spread` grows; the place of birth across the way it goes.
          slot.to.set(x + spread * 1.6 * (chance(seed + 1) - 0.5), y + spread * 1.6 * (chance(seed + 2) - 0.5), z + spread * 1.6 * (chance(seed + 3) - 0.5)).transformDirection(frame).multiplyScalar(speed * (0.7 + 0.6 * chance(seed + 4)));
          slot.at.set(jet.at[0] * size[0] + (x ? 0 : area * 2 * (chance(seed + 5) - 0.5)), jet.at[1] * size[1] + (y ? 0 : area * 2 * (chance(seed + 6) - 0.5)), jet.at[2] * size[2] + (z ? 0 : area * 2 * (chance(seed + 7) - 0.5))).applyMatrix4(frame);
        }
      }
      if (!slot.live) continue;
      const t = turn - number, age = t * life;
      const gone = motion.drag ? (1 - Math.exp(-motion.drag * age)) / motion.drag : age;
      const fall = motion.pull * age * age / 2;
      const sway = motion.sway * Math.min(1, age * 2);
      // It comes and goes by its size: nothing here is transparent.
      const grown = Math.min(1, t * 8, (1 - t) * 4) * (motion.from + (motion.to - motion.from) * t) * (0.7 + 0.6 * chance(seed + 8));
      if (grown <= 0.02) continue;
      if (motion.stretch > 1) this.axis.copy(slot.to).setY(slot.to.y + motion.pull * age).normalize();
      else if (motion.stretch < 1) this.axis.set(Math.sin(age * 9 + k), Math.cos(age * 7 + k), Math.sin(age * 5 + 2 * k)).normalize();
      else this.axis.set(0, 1, 0);
      batch.add(slot.at.x + slot.to.x * gone + sway * Math.sin(age * 3 + k), slot.at.y + slot.to.y * gone + fall, slot.at.z + slot.to.z * gone + sway * Math.cos(age * 2.3 + k * 2), across * grown, this.axis.lengthSq() ? this.axis : this.axis.set(0, 1, 0), motion.stretch, this.color(jet.color ?? (jet.kind === 'confetti' ? CONFETTI[k % CONFETTI.length]! : look.color)));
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
    this.glowing.dispose();
  }
}
