import * as T from 'three';
import type { Entity } from '../content/room';
import { surfaceUnder } from '../runtime/terrain';
import { bodyStrips, LIFT, ownPatches, patchGeometry, roams, shadesMoving } from './contact-shadows';

/** Where something is drawn now: the centre of its box, and its turn about the vertical since the room was made. */
export interface MovingPose { readonly x: number; readonly y: number; readonly z: number; readonly yaw: number }

/** Height over the ground where the shadow of what flies or is carried has faded out (m). */
const FADE = 1.5;
/** What stands within this of a surface rests on it (m). */
const REST = 0.03;
/** Mechanisms that may sink into the ground: their shadow stays at its level until they are gone. */
const SINKS = new Set(['door', 'elevator', 'slider']);

interface Mover {
  readonly entity: Entity;
  /** Its corners in the mesh: the first one, their number, and their places around its centre. */
  readonly first: number;
  readonly count: number;
  readonly shades: Float32Array;
  readonly around: Float32Array;
  x: number; y: number; z: number; yaw: number;
  shown: boolean;
  stale: boolean;
}

/**
 * The contact shadows of what moves (docs/244): characters, slimes, what R-01 carries or pushes,
 * what an animation moves and, in the Lab, what the author drags. A shadow merged with those of
 * the decor would stay where its object started. All of them share one mesh, one draw call and the
 * material of the still ones; only the corners of what moved are written again. Each lies on what
 * is under its object there (floor, table, ramp, platform), fainter as the object rises.
 */
export class MovingContacts {
  readonly group = new T.Group();
  private mesh: T.Mesh | undefined;
  private movers: Mover[] = [];
  private strips: ReturnType<typeof bodyStrips> = new Map();

  constructor(private readonly material: T.Material) {}

  /** `still`: what stays in place, the ground of the others. */
  set(moving: readonly Entity[], still: readonly Entity[]) {
    this.clear();
    const candidates = moving.filter(shadesMoving);
    if (!candidates.length) return;
    this.strips = bodyStrips(still);
    const patches: ReturnType<typeof ownPatches>['parts'] = [];
    for (const entity of candidates) {
      const [x, y, z] = entity.position;
      const bottom = y - entity.size[1] / 2;
      // Hung on a wall, or laid on something that moves with it (the books of a shelf): none of its own.
      if (!roams(entity) && !(bottom - this.under(x, z, bottom).height <= REST)) continue;
      const { shade, parts } = ownPatches(entity);
      const own = shade ? [shade, ...parts] : parts;
      this.movers.push({ entity, first: patches.length * 4, count: own.length * 4, shades: Float32Array.from(own, patch => patch.opacity), around: new Float32Array(own.length * 8), x: NaN, y: NaN, z: NaN, yaw: NaN, shown: false, stale: true });
      patches.push(...own);
    }
    if (!patches.length) return;
    this.mesh = new T.Mesh(patchGeometry(patches), this.material);
    const place = this.mesh.geometry.getAttribute('position');
    for (const mover of this.movers) for (let i = 0; i < mover.count; i++) {
      mover.around[i * 2] = place.getX(mover.first + i);
      mover.around[i * 2 + 1] = place.getZ(mover.first + i);
    }
    this.mesh.name = 'contact:moving';
    this.mesh.renderOrder = 1;
    this.mesh.frustumCulled = false;
    this.group.add(this.mesh);
  }

  /** Lays the shadows under their objects (`pose`: undefined for one not drawn); returns whether one changed. */
  follow(pose: (id: string) => MovingPose | undefined) {
    let changed = false;
    for (const mover of this.movers) {
      const at = pose(mover.entity.id);
      if (at ? mover.shown && at.x === mover.x && at.y === mover.y && at.z === mover.z && at.yaw === mover.yaw : !mover.shown && !mover.stale) continue;
      mover.shown = at !== undefined;
      if (at) ({ x: mover.x, y: mover.y, z: mover.z, yaw: mover.yaw } = at);
      mover.stale = changed = true;
    }
    if (!changed || !this.mesh) return false;
    // Once all are in place: what stands on a moving platform lies on it where it is now.
    const place = this.mesh.geometry.getAttribute('position') as T.BufferAttribute;
    const shade = this.mesh.geometry.getAttribute('shade') as T.BufferAttribute;
    for (const mover of this.movers) if (mover.stale) this.lay(mover, place, shade);
    place.needsUpdate = shade.needsUpdate = true;
    return true;
  }

  private lay(mover: Mover, place: T.BufferAttribute, shade: T.BufferAttribute) {
    mover.stale = false;
    const { x, y, z, entity } = mover;
    const half = entity.size[1] / 2;
    const bottom = y - half;
    const rest = entity.position[1] - half;
    const gone = SINKS.has(entity.mechanism?.type ?? '') && y + half <= rest + REST;
    const ground = mover.shown && !gone ? this.under(x, z, SINKS.has(entity.mechanism?.type ?? '') ? Math.max(bottom, rest) : bottom, mover) : undefined;
    const light = ground ? Math.max(0, 1 - Math.max(0, bottom - ground.height) / FADE) : 0;
    const cos = Math.cos(mover.yaw);
    const sin = Math.sin(mover.yaw);
    for (let i = 0; i < mover.count; i++) {
      const ax = mover.around[i * 2]!;
      const az = mover.around[i * 2 + 1]!;
      const dx = ax * cos + az * sin;
      const dz = az * cos - ax * sin;
      shade.setX(mover.first + i, mover.shades[i >> 2]! * light);
      // Not seen: its corners meet, nothing is filled.
      if (light > 0) place.setXYZ(mover.first + i, x + dx, ground!.height + ground!.gx * dx + ground!.gz * dz + LIFT, z + dz);
      else place.setXYZ(mover.first + i, 0, 0, 0);
    }
  }

  /** What is under (x, z), at `limit` or a little above: its height and, on a ramp, how it climbs. */
  private under(x: number, z: number, limit: number, self?: Mover) {
    const ground = { height: -Infinity, gx: 0, gz: 0 };
    for (const body of this.strips.get(Math.floor(x)) ?? []) {
      const top = surfaceUnder(body, body.position, x, z, 0);
      if (top === undefined || top > limit + REST || top <= ground.height) continue;
      ground.height = top;
      const climb = body.shape === 'ramp' && body.slope ? (body.slope[0] === '+' ? 1 : -1) * body.size[1] / body.size[body.slope[1] === 'x' ? 0 : 2] : 0;
      ground.gx = body.slope?.[1] === 'x' ? climb : 0;
      ground.gz = body.slope?.[1] === 'x' ? 0 : climb;
    }
    if (self) for (const other of this.movers) {
      const { entity: { solid, size } } = other;
      if (other === self || !other.shown || !solid || Math.abs(x - other.x) >= size[0] / 2 || Math.abs(z - other.z) >= size[2] / 2) continue;
      const top = other.y + size[1] / 2;
      if (top <= limit + REST && top > ground.height) Object.assign(ground, { height: top, gx: 0, gz: 0 });
    }
    return ground;
  }

  /** How many objects have a shadow that follows them. */
  get count() {
    return this.movers.length;
  }

  private clear() {
    this.mesh?.geometry.dispose();
    this.mesh?.removeFromParent();
    this.mesh = undefined;
    this.movers = [];
    this.strips = new Map();
  }

  dispose() {
    this.clear();
  }
}
