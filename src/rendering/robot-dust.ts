import * as T from 'three';
import { TRACK_SPAN } from './floor-wear';
import type { Entity } from '../content/room';
import { FloorStrokes } from './floor-strokes';
import { particlePicture, PICTURE_CELLS } from './particles/picture';

/** In the same download: they come with the warm-up of a level, never in Éco. */
export { Glint } from './glint';
export { Presses } from './presses';
export { Sway } from './sway';

/**
 * What R-01's tracks leave (GRAPHISME-5, docs/257), on demand, never in Éco:
 * - their print on the floor, which fades with the way driven since: standing still, nothing
 *   changes and no picture is drawn;
 * - puffs of dust when it pulls away or brakes, in the air for less than a second.
 * - sparks where it knocks metal (GRAPHISME-8), out in half a second.
 * - a breath of dust all round when it unfolds or comes down hard, and a small jolt of the picture
 *   (GRAPHISME-9).
 * - wet prints after a puddle (GRAPHISME-20): those of water dry, those of oil stay longer.
 * One draw call each; prints and dust are lit by the lamps like the floor, the sparks shine alone.
 */

/**
 * The mark of one grouser of R-01 (`robot-tracks.ts`), at its size (m): at 45° across the belt, its outer end
 * ahead, mirrored on the other track. One for each that touches the floor; about 7 m of them stay.
 */
const STEP = 0.0586, PRINTS = 120;
export const PRINT = { middle: 0.123, wide: 0.068, thick: 0.008 } as const;
const TRACK_WIDE = 0.08;
const DARKEST = 0.42;
/** Above the floor (m), under the contact shadows. */
const LIFT = 0.003;
/** Further than this in one picture (a lift, a teleport), or higher, the track starts again. */
const JUMP = 0.5, RISE = 0.05;

export const PUFFS = 20;
const PUFF_LIFE = 0.75;
/** Track speed (m/s, at R-01's size): under `still` it stands, over `fast` a stop raises dust. */
const PACE = { still: 0.12, fast: 0.55 } as const;

/** Sparks in the air at once; how long one lasts (s), its half-width and the pull on it (m/s²). */
export const SPARKS = 24;
const SPARK = { life: 0.45, half: 0.002, pull: -5 } as const;

/** R-01 ran into something: what the world counts and how (`World.bumps`). */
export interface Knock {
  readonly count: number;
  /** What it met rings like metal. */
  readonly metal: boolean;
  /** 0.3 grazing … 1 head-on. */
  readonly strength: number;
  readonly backward: boolean;
  /** At speed: the picture of its own eyes shakes (GRAPHISME-30). */
  readonly fierce?: boolean;
}

export interface Tracks {
  readonly at: readonly [number, number, number];
  readonly heading: number;
  /** Speed of the tracks (m/s, signed). */
  readonly wheel: number;
  /** Its tracks are on a floor of the room: not in the air, nor on a belt, a crate or a lift. */
  readonly onFloor: boolean;
  /** It falls or jumps. */
  readonly air?: boolean;
  readonly scale: number;
  readonly seconds: number;
  readonly knock?: Knock;
  /** What makes it weigh on the floor: each change of `count` is one, `force` from 0 to 1. */
  readonly thump?: { readonly count: string; readonly force: number };
}

/** The jolt: how long (s), how far the camera goes (m, at most), how fast it swings (rad/s). */
const JOLT = { lasts: 0.3, far: 0.016, swing: 62 } as const;

/** Seen by its own eyes, a fierce shock: the picture sways like a jelly, sideways then up and down. */
const RIPPLE = { lasts: 0.55, far: 0.075, swing: 34 } as const;
/** In the air longer than this (s), coming down raises a ring of dust (GRAPHISME-31). */
const AIR = 0.18;

interface Spark { born: number; readonly at: T.Vector3; readonly to: T.Vector3 }
interface Puff { born: number; readonly at: T.Vector3; readonly to: T.Vector3; size: number }

const quads = (count: number) => {
  const index = new Uint16Array(count * 6);
  for (let k = 0; k < count; k++) index.set([0, 1, 2, 0, 2, 3].map(corner => k * 4 + corner), k * 6);
  return new T.BufferAttribute(index, 1);
};
const always = (seed: number) => { const x = Math.sin(seed * 12.9898) * 43758.5453; return x - Math.floor(x); };

/** After a puddle: how far its tracks stay wet (m), and how long the marks last (s). */
const WET = { water: { far: 1.3, lasts: 14, strength: 0.34, tint: [0.03, 0.035, 0.04] }, oil: { far: 2, lasts: 60, strength: 0.6, tint: [0.012, 0.01, 0.008] } } as const;
/** The edge of the film of a puddle, about (puddles.ts): its share of the half sides. */
const FILM_EDGE = 0.72;

/** The puddle at a place of the floor. */
export function puddleAt(pools: readonly Entity[], x: number, y: number, z: number) {
  return pools.find(({ position: [px, py, pz], size: [w, , d], angle = 0 }) => {
    if (Math.abs(py - y) > 0.06) return false;
    const turn = angle * Math.PI / 180, dx = x - px, dz = z - pz;
    return Math.hypot((dx * Math.cos(turn) - dz * Math.sin(turn)) / w, (dx * Math.sin(turn) + dz * Math.cos(turn)) / d) * 2 < FILM_EDGE;
  });
}

export class RobotDust {
  readonly group = new T.Group();
  private readonly wet = new FloorStrokes(130, 'wet-prints');
  /** How wet each track still is (0 to 1), and with what. */
  private readonly soaked = [{ left: 0, oil: false }, { left: 0, oil: false }];
  private readonly picture = particlePicture();
  private readonly prints: T.Mesh<T.BufferGeometry, T.MeshLambertMaterial>;
  private readonly cloud: T.Mesh<T.BufferGeometry, T.MeshLambertMaterial>;
  private readonly puffs: Puff[] = Array.from({ length: PUFFS }, () => ({ born: -Infinity, at: new T.Vector3(), to: new T.Vector3(), size: 0 }));
  private nextPuff = 0;
  /** Rank of each print, the last laid first; those never laid are far behind. */
  private laid = 0;
  private last: { x: number; y: number; z: number } | undefined;
  private wheel = 0;
  private readonly glints: T.Mesh<T.BufferGeometry, T.MeshBasicMaterial>;
  private readonly sparks: Spark[] = Array.from({ length: SPARKS }, () => ({ born: -Infinity, at: new T.Vector3(), to: new T.Vector3() }));
  private nextSpark = 0;
  private knocks: number | undefined;
  private thumps: string | undefined;
  private jolted = { at: -Infinity, force: 0 };
  private shaken = { at: -Infinity, force: 0 };
  private up: number | undefined;
  /** Puffs in the last picture, and sparks. */
  flying = 0;
  shining = 0;

  constructor(private readonly pools: readonly Entity[] = []) {
    const ground = new T.BufferGeometry();
    ground.setAttribute('position', new T.BufferAttribute(new Float32Array(PRINTS * 24), 3).setUsage(T.DynamicDrawUsage));
    ground.setAttribute('normal', new T.BufferAttribute(new Float32Array(PRINTS * 24).map((_, k) => (k % 3 === 1 ? 1 : 0)), 3));
    ground.setAttribute('color', new T.BufferAttribute(new Float32Array(PRINTS * 32), 4).setUsage(T.DynamicDrawUsage));
    ground.setIndex(quads(PRINTS * 2));
    this.prints = new T.Mesh(ground, new T.MeshLambertMaterial({ color: 0x2b241d, vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }));
    this.prints.material.name = 'track-prints';
    this.prints.renderOrder = 1;
    const air = new T.BufferGeometry();
    air.setAttribute('position', new T.BufferAttribute(new Float32Array(PUFFS * 12), 3).setUsage(T.DynamicDrawUsage));
    air.setAttribute('normal', new T.BufferAttribute(new Float32Array(PUFFS * 12).map((_, k) => (k % 3 === 1 ? 1 : 0)), 3));
    air.setAttribute('color', new T.BufferAttribute(new Float32Array(PUFFS * 16).fill(1), 4).setUsage(T.DynamicDrawUsage));
    const [left, right] = PICTURE_CELLS.tuft;
    air.setAttribute('uv', new T.BufferAttribute(new Float32Array(PUFFS * 8).map((_, k) => [left, 0, right, 0, right, 1, left, 1][k % 8]!), 2));
    air.setIndex(quads(PUFFS));
    this.cloud = new T.Mesh(air, new T.MeshLambertMaterial({ color: 0x93836a, map: this.picture, vertexColors: true, transparent: true, depthWrite: false }));
    this.cloud.material.name = 'track-dust';
    this.cloud.renderOrder = 2;
    const fire = new T.BufferGeometry();
    fire.setAttribute('position', new T.BufferAttribute(new Float32Array(SPARKS * 12), 3).setUsage(T.DynamicDrawUsage));
    fire.setAttribute('color', new T.BufferAttribute(new Float32Array(SPARKS * 12), 3).setUsage(T.DynamicDrawUsage));
    fire.setIndex(quads(SPARKS));
    this.glints = new T.Mesh(fire, new T.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, blending: T.AdditiveBlending, fog: false, side: T.DoubleSide, toneMapped: false }));
    this.glints.material.name = 'knock-sparks';
    this.glints.renderOrder = 3;
    for (const mesh of [this.prints, this.cloud, this.glints]) {
      mesh.frustumCulled = false;
      mesh.raycast = () => undefined;
      mesh.visible = false;
    }
    this.group.name = 'robot-dust';
    this.group.add(this.prints, this.wet.mesh, this.cloud, this.glints);
  }

  /** Follows the tracks; true when something drawn changed. */
  update(tracks: Tracks, camera: T.Camera) {
    const printed = this.print(tracks);
    const pace = Math.abs(tracks.wheel) / tracks.scale, before = Math.abs(this.wheel) / tracks.scale;
    if (tracks.onFloor) {
      // Pulling away throws dust behind, a stop throws it ahead.
      if (before < PACE.still && pace >= PACE.still) this.burst(tracks, -Math.sign(tracks.wheel));
      else if (before >= PACE.fast && pace < PACE.fast) this.burst(tracks, Math.sign(this.wheel));
    }
    this.wheel = tracks.wheel;
    const { knock } = tracks;
    if (knock && this.knocks !== undefined && knock.count !== this.knocks && knock.metal) this.strike(tracks, knock);
    if (knock?.fierce && this.knocks !== undefined && knock.count !== this.knocks) this.shaken = { at: tracks.seconds, force: knock.strength };
    this.knocks = knock?.count;
    const { thump } = tracks, came = this.thumps !== undefined && thump?.count !== this.thumps;
    if (came && thump!.force >= 0.6) this.shaken = { at: tracks.seconds, force: thump!.force };
    // Down again from a jump: a small ring, wide with the time it was up.
    if (tracks.air) this.up ??= tracks.seconds;
    else if (this.up !== undefined) {
      const aloft = tracks.seconds - this.up;
      this.up = undefined;
      if (aloft > AIR && tracks.onFloor && !came) this.ring(tracks, Math.min(0.5, aloft * 0.6), 8);
    }
    if (thump && this.thumps !== undefined && thump.count !== this.thumps && tracks.onFloor) {
      this.ring(tracks, thump.force);
      this.jolted = { at: tracks.seconds, force: thump.force };
    }
    this.thumps = thump?.count;
    // All three: each has to go on whatever the others do.
    const dried = this.wet.update(tracks.seconds), dust = this.fly(tracks.seconds, camera), sparks = this.shine(tracks.seconds, camera);
    return dust || sparks || printed || dried;
  }

  /** Dust pushed out all round it. */
  private ring({ at, scale, seconds }: Tracks, force: number, puffs = 12) {
    for (let k = 0; k < puffs; k++) {
      const puff = this.puffs[this.nextPuff]!, chance = (n: number) => always(this.nextPuff * 7 + n + seconds), angle = (k + chance(1) * 0.7) * Math.PI * 2 / puffs;
      this.nextPuff = (this.nextPuff + 1) % PUFFS;
      const way = [Math.cos(angle), Math.sin(angle)] as const, speed = (0.35 + 0.35 * force + 0.2 * chance(2)) * scale;
      puff.born = seconds + chance(3) * 0.05;
      puff.at.set(at[0] + way[0] * 0.17 * scale, at[1] + 0.03 * scale, at[2] + way[1] * 0.17 * scale);
      puff.to.set(way[0] * speed, (0.08 + 0.1 * chance(4)) * scale, way[1] * speed);
      puff.size = (0.13 + 0.07 * force + 0.06 * chance(5)) * scale;
    }
  }

  /** How far up or down the picture is jolted now (m). */
  jolt(seconds: number) {
    const age = (seconds - this.jolted.at) / JOLT.lasts;
    return age >= 0 && age < 1 ? -JOLT.far * this.jolted.force * (1 - age) * (1 - age) * Math.cos(age * JOLT.lasts * JOLT.swing) : 0;
  }

  /** How its own view is bent now: how far sideways at the top, how much taller. Undefined at rest. */
  ripple(seconds: number): readonly [number, number] | undefined {
    const age = (seconds - this.shaken.at) / RIPPLE.lasts;
    if (age < 0 || age >= 1) return undefined;
    const far = RIPPLE.far * this.shaken.force * (1 - age) ** 2, turn = age * RIPPLE.lasts * RIPPLE.swing;
    return [far * Math.sin(turn), 1 + far * 0.6 * Math.sin(turn * 1.3)];
  }

  /** Sparks where its front (or its rear) met the metal, thrown back from it. */
  private strike({ at, heading, scale, seconds }: Tracks, { strength, backward }: Knock) {
    const way = backward ? -1 : 1, ahead = [-Math.sin(heading) * way, -Math.cos(heading) * way] as const;
    for (let k = Math.round(6 + 8 * strength); k > 0; k--) {
      const spark = this.sparks[this.nextSpark]!, chance = (n: number) => always(this.nextSpark * 5 + n + seconds);
      this.nextSpark = (this.nextSpark + 1) % SPARKS;
      const aside = chance(1) - 0.5;
      spark.born = seconds;
      spark.at.set(at[0] + (ahead[0] * 0.2 - ahead[1] * aside * 0.24) * scale, at[1] + (0.08 + 0.1 * chance(2)) * scale, at[2] + (ahead[1] * 0.2 + ahead[0] * aside * 0.24) * scale);
      const back = -(0.3 + 0.9 * chance(3)), spread = aside * 1.8;
      spark.to.set(ahead[0] * back - ahead[1] * spread, 0.5 + 1.3 * chance(4), ahead[1] * back + ahead[0] * spread).multiplyScalar((0.6 + 0.5 * strength) * scale);
    }
  }

  private shine(seconds: number, camera: T.Camera) {
    const before = this.shining;
    const { position, color } = this.glints.geometry.attributes as Record<'position' | 'color', T.BufferAttribute>;
    const [head, tail, side] = [new T.Vector3(), new T.Vector3(), new T.Vector3()];
    const where = (spark: Spark, age: number, out: T.Vector3) => out.copy(spark.at).addScaledVector(spark.to, age).setY(spark.at.y + spark.to.y * age + SPARK.pull * age * age / 2);
    this.shining = 0;
    for (const spark of this.sparks) {
      const age = seconds - spark.born;
      if (!(age >= 0 && age < SPARK.life)) continue;
      where(spark, age, head);
      where(spark, Math.max(0, age - 0.025), tail);
      side.subVectors(head, tail).cross(tail.clone().sub(camera.position)).normalize().multiplyScalar(SPARK.half * (1 + head.distanceTo(camera.position) * 0.4));
      const first = this.shining++ * 4, heat = 1 - age / SPARK.life;
      [[tail, -1], [tail, 1], [head, 1], [head, -1]].forEach(([end, way], corner) => {
        const from = end as T.Vector3, glow = (corner > 1 ? 1 : 0.2) * heat;
        position.setXYZ(first + corner, from.x + side.x * (way as number), from.y + side.y * (way as number), from.z + side.z * (way as number));
        color.setXYZ(first + corner, glow, glow * (0.35 + 0.5 * heat), glow * 0.35 * heat);
      });
    }
    this.glints.visible = this.shining > 0;
    this.glints.geometry.setDrawRange(0, this.shining * 6);
    if (this.shining) position.needsUpdate = color.needsUpdate = true;
    return this.shining > 0 || before > 0;
  }

  /** A puff at each track, towards `way` along the heading. */
  private burst({ at, heading, scale, seconds }: Tracks, way: number) {
    const ahead = [-Math.sin(heading), -Math.cos(heading)] as const;
    for (let k = 0; k < 6; k++) {
      const puff = this.puffs[this.nextPuff]!, chance = (n: number) => always(this.nextPuff * 7 + n + seconds);
      this.nextPuff = (this.nextPuff + 1) % PUFFS;
      const side = (k % 2 ? 1 : -1) * (TRACK_SPAN - TRACK_WIDE) / 2 * scale, along = way * 0.17 * scale;
      puff.born = seconds + k * 0.03;
      puff.at.set(at[0] + ahead[0] * along - ahead[1] * side, at[1] + 0.03 * scale, at[2] + ahead[1] * along + ahead[0] * side);
      // Out to its side as much as along the way: seen from behind R-01 too.
      const speed = (0.15 + 0.25 * chance(1)) * scale, aside = (k % 2 ? 1 : -1) * (0.15 + 0.3 * chance(2)) * scale;
      puff.to.set(ahead[0] * way * speed - ahead[1] * aside, (0.12 + 0.16 * chance(3)) * scale, ahead[1] * way * speed + ahead[0] * aside);
      puff.size = (0.14 + 0.1 * chance(5)) * scale;
    }
  }

  /** What a track that went through a puddle leaves further on. */
  private soak(track: number, x: number, y: number, z: number, corners: () => number[], step: number, seconds: number) {
    const state = this.soaked[track]!, pool = puddleAt(this.pools, x, y, z);
    if (pool) {
      state.left = 1;
      state.oil = pool.liquid === 'oil';
      return;
    }
    if (state.left < 0.06) return;
    const { far, lasts, strength, tint } = WET[state.oil ? 'oil' : 'water'];
    this.wet.lay(corners(), { tint, strength: strength * Math.min(1, state.left * 1.3), lasts: lasts * (0.5 + 0.5 * state.left) }, seconds);
    state.left *= Math.exp(-step / far);
  }

  private print({ at: [x, y, z], heading, onFloor, scale, seconds }: Tracks) {
    if (!onFloor) {
      this.last = undefined;
      return false;
    }
    const last = this.last;
    const way = last ? Math.hypot(x - last.x, z - last.z) : Infinity;
    if (!last || way > JUMP || Math.abs(y - last.y) > RISE) {
      this.last = { x, y, z };
      return false;
    }
    const step = STEP * scale;
    if (way < step) return false;
    const { position } = this.prints.geometry.attributes as { position: T.BufferAttribute };
    const ahead = [-Math.sin(heading), -Math.cos(heading)] as const;
    for (let run = 1; run * step <= way; run++) {
      const share = run * step / way, slot = this.laid++ % PRINTS;
      const px = last.x + (x - last.x) * share, py = last.y + (y - last.y) * share + LIFT, pz = last.z + (z - last.z) * share;
      for (let track = 0; track < 2; track++) {
        const aside = (track ? 1 : -1) * PRINT.middle * scale;
        // The whole belt is wet: a wide bar, its slant still seen between two.
        if (this.pools.length) this.soak(track, px - ahead[1] * aside, y, pz + ahead[0] * aside, () => [[-1, -1], [1, -1], [1, 1], [-1, 1]].flatMap(([across, along]) => {
          const way = track ? 1 : -1, out = across! * way * PRINT.wide / 2, side = way * (PRINT.middle + out) * scale, length = (along! * STEP * 0.36 + out) * scale;
          return [px + ahead[0] * length - ahead[1] * side, py + 0.0005, pz + ahead[1] * length + ahead[0] * side];
        }), step, seconds);
        [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([across, along], corner) => {
          // `across`: from its inner end to its outer one; the left is turned over, its corners too.
          const way = track ? 1 : -1, out = across! * way * PRINT.wide / 2;
          const side = way * (PRINT.middle + out) * scale, length = (along! * PRINT.thick * Math.SQRT1_2 + out) * scale;
          position.setXYZ((slot * 2 + track) * 4 + corner, px + ahead[0] * length - ahead[1] * side, py, pz + ahead[1] * length + ahead[0] * side);
        });
      }
    }
    const left = way % step / way;
    this.last = { x: x - (x - last.x) * left, y: y - (y - last.y) * left, z: z - (z - last.z) * left };
    const color = this.prints.geometry.getAttribute('color');
    const many = Math.min(this.laid, PRINTS);
    for (let rank = 0; rank < many; rank++) {
      const slot = (this.laid - 1 - rank) % PRINTS, strength = DARKEST * (1 - rank / PRINTS);
      for (let corner = 0; corner < 8; corner++) color.setXYZW(slot * 8 + corner, 1, 1, 1, strength);
    }
    position.needsUpdate = color.needsUpdate = true;
    this.prints.geometry.setDrawRange(0, many * 12);
    this.prints.visible = true;
    return true;
  }

  private fly(seconds: number, camera: T.Camera) {
    const before = this.flying;
    const { position, color } = this.cloud.geometry.attributes as Record<'position' | 'color', T.BufferAttribute>;
    const [right, up] = [new T.Vector3().setFromMatrixColumn(camera.matrixWorld, 0), new T.Vector3().setFromMatrixColumn(camera.matrixWorld, 1)];
    this.flying = 0;
    let waiting = false;
    for (const { born, at, to, size } of this.puffs) {
      const age = (seconds - born) / PUFF_LIFE;
      if (age < 0) waiting = true;
      if (!(age >= 0 && age < 1)) continue;
      const first = this.flying++ * 4, gone = PUFF_LIFE * age * (1 - age / 2), half = size * (0.5 + age * 0.9) / 2;
      [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([u, v], corner) => {
        position.setXYZ(first + corner, at.x + to.x * gone + (right.x * u! + up.x * v!) * half, at.y + to.y * gone + (right.y * u! + up.y * v!) * half, at.z + to.z * gone + (right.z * u! + up.z * v!) * half);
        color.setW(first + corner, 0.8 * (1 - age) * Math.min(1, age * 8));
      });
    }
    this.cloud.visible = this.flying > 0;
    this.cloud.geometry.setDrawRange(0, this.flying * 6);
    if (this.flying) position.needsUpdate = color.needsUpdate = true;
    return this.flying > 0 || before > 0 || waiting;
  }

  /** Nothing of it (Éco, another level). */
  clear() {
    this.wet.clear();
    this.laid = this.flying = this.shining = 0;
    this.last = undefined;
    this.prints.visible = this.cloud.visible = this.glints.visible = false;
    for (const piece of [...this.puffs, ...this.sparks]) piece.born = -Infinity;
  }

  dispose() {
    this.group.removeFromParent();
    this.picture.dispose();
    this.wet.dispose();
    for (const mesh of [this.prints, this.cloud, this.glints]) {
      mesh.geometry.dispose();
      mesh.material.dispose();
    }
  }
}
