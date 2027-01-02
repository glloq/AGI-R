import * as T from 'three';
import { TRACK_SPAN } from './floor-wear';
import { particlePicture, PICTURE_CELLS } from './particles/picture';

/**
 * What R-01's tracks leave (GRAPHISME-5, docs/257), on demand, never in Éco:
 * - their print on the floor, which fades with the way driven since: standing still, nothing
 *   changes and no picture is drawn;
 * - puffs of dust when it pulls away or brakes, in the air for less than a second.
 * One draw call each, lit by the lamps like the floor.
 */

/** One print every so many metres (at R-01's size), and how many stay: about 7 m of tracks. */
const STEP = 0.075, PRINTS = 92;
/** Share of a step a print covers: the gap between two cleats. */
const PRINT = 0.62;
const TRACK_WIDE = 0.08;
const DARKEST = 0.34;
/** Above the floor (m), under the contact shadows. */
const LIFT = 0.003;
/** Further than this in one picture (a lift, a teleport), or higher, the track starts again. */
const JUMP = 0.5, RISE = 0.05;

export const PUFFS = 14;
const PUFF_LIFE = 0.75;
/** Track speed (m/s, at R-01's size): under `still` it stands, over `fast` a stop raises dust. */
const PACE = { still: 0.12, fast: 0.55 } as const;

export interface Tracks {
  readonly at: readonly [number, number, number];
  readonly heading: number;
  /** Speed of the tracks (m/s, signed). */
  readonly wheel: number;
  /** Its tracks are on a floor of the room: not in the air, nor on a belt, a crate or a lift. */
  readonly onFloor: boolean;
  readonly scale: number;
  readonly seconds: number;
}

interface Puff { born: number; readonly at: T.Vector3; readonly to: T.Vector3; size: number }

const quads = (count: number) => {
  const index = new Uint16Array(count * 6);
  for (let k = 0; k < count; k++) index.set([0, 1, 2, 0, 2, 3].map(corner => k * 4 + corner), k * 6);
  return new T.BufferAttribute(index, 1);
};
const always = (seed: number) => { const x = Math.sin(seed * 12.9898) * 43758.5453; return x - Math.floor(x); };

export class RobotDust {
  readonly group = new T.Group();
  private readonly picture = particlePicture();
  private readonly prints: T.Mesh<T.BufferGeometry, T.MeshLambertMaterial>;
  private readonly cloud: T.Mesh<T.BufferGeometry, T.MeshLambertMaterial>;
  private readonly puffs: Puff[] = Array.from({ length: PUFFS }, () => ({ born: -Infinity, at: new T.Vector3(), to: new T.Vector3(), size: 0 }));
  private nextPuff = 0;
  /** Rank of each print, the last laid first; those never laid are far behind. */
  private laid = 0;
  private last: { x: number; y: number; z: number } | undefined;
  private wheel = 0;
  /** Puffs in the last picture. */
  flying = 0;

  constructor() {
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
    for (const mesh of [this.prints, this.cloud]) {
      mesh.frustumCulled = false;
      mesh.raycast = () => undefined;
      mesh.visible = false;
    }
    this.group.name = 'robot-dust';
    this.group.add(this.prints, this.cloud);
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
    return this.fly(tracks.seconds, camera) || printed;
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

  private print({ at: [x, y, z], heading, onFloor, scale }: Tracks) {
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
        [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([across, along], corner) => {
          const side = ((track ? 1 : -1) * (TRACK_SPAN - TRACK_WIDE) + across! * TRACK_WIDE) / 2 * scale, length = along! * step * PRINT / 2;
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
    this.laid = this.flying = 0;
    this.last = undefined;
    this.prints.visible = this.cloud.visible = false;
    for (const puff of this.puffs) puff.born = -Infinity;
  }

  dispose() {
    this.group.removeFromParent();
    this.picture.dispose();
    for (const mesh of [this.prints, this.cloud]) {
      mesh.geometry.dispose();
      mesh.material.dispose();
    }
  }
}
