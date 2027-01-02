import * as T from 'three';
import { blows, swayings, type Swaying } from '../content/breeze';
import type { Entity } from '../content/room';
import { localSize, orientationMatrix } from '../content/room-edit';

/**
 * Air of the grilles (GRAPHISME-10, docs/257): plants, sheets on a wall and ribbons move a little
 * in front of them. On demand, only the rooms with a grille (`visuals.ts`). Nothing is computed
 * on the graphics card for it: an object is rocked whole about its foot or its top edge, and the
 * ribbons of a room are one small mesh. {@link PACE} poses a second, only while one is near and in
 * the picture: a room without any, or seen from elsewhere, stays at rest.
 */
export const PACE = 8;
/** Farther than this (m), the movement is under a dot or two: nothing is drawn again for it. */
const NEAR = 9;
/** A thing set apart from the merged decor costs a draw call: the closest to a grille only. */
export const MOST = 12;

const STRIPS = 5, BITS = 6, LENGTH = 0.42;

interface Ribbon { readonly root: T.Vector3; readonly out: T.Vector3; readonly side: T.Vector3; readonly phase: number }
type Posed = { readonly entity: Entity; readonly object: T.Object3D };

const phaseOf = ([x, y, z]: readonly number[]) => (x! * 2.7 + y! * 1.9 + z! * 3.3) % 6.283;
/** Between 0 and 1, never twice the same: two slow waves. */
const gust = (seconds: number, phase: number) => 0.5 + 0.32 * Math.sin(seconds * 2.1 + phase) + 0.18 * Math.sin(seconds * 5.3 + phase * 2);

export class Breeze {
  /** The objects it moves: drawn apart from the merged decor. */
  readonly moved: ReadonlyMap<string, Swaying>;
  readonly mesh?: T.Mesh<T.BufferGeometry, T.MeshLambertMaterial>;
  private readonly ribbons: Ribbon[] = [];
  private readonly spots: T.Sphere[] = [];
  private readonly sight = new T.Frustum();
  private readonly toClip = new T.Matrix4();
  private readonly axis = new T.Vector3();
  private readonly turn = new T.Quaternion();
  private readonly arm = new T.Vector3();
  private readonly point = new T.Vector3();
  private posed = Number.NaN;
  /** Something of it is in the picture: the view draws again at the next pose. */
  inSight = false;

  /** `free`: the decor that may be moved (fixed, named by nothing of the level). */
  constructor(entities: readonly Entity[], free: (entity: Entity) => boolean) {
    const all = [...swayings(entities.filter(entity => blows(entity) || free(entity)))].sort(([, a], [, b]) => b.force - a.force);
    this.moved = new Map(all.slice(0, MOST));
    for (const entity of entities) {
      if (this.moved.has(entity.id)) this.spots.push(new T.Sphere(new T.Vector3(...entity.position), Math.hypot(...entity.size) / 2));
      if (entity.breeze === 'ribbons' && blows(entity)) this.tie(entity);
    }
    if (!this.ribbons.length) return;
    const geometry = new T.BufferGeometry(), index: number[] = [], count = this.ribbons.length * (BITS + 1) * 2;
    for (let strip = 0; strip < this.ribbons.length; strip++) for (let bit = 0; bit < BITS; bit++) {
      const at = (strip * (BITS + 1) + bit) * 2;
      index.push(at, at + 1, at + 2, at + 1, at + 3, at + 2);
    }
    geometry.setIndex(index);
    geometry.setAttribute('position', new T.BufferAttribute(new Float32Array(count * 3), 3));
    geometry.setAttribute('normal', new T.BufferAttribute(new Float32Array(count * 3), 3));
    this.mesh = new T.Mesh(geometry, new T.MeshLambertMaterial({ color: 0xd8472f, side: T.DoubleSide }));
    this.mesh.name = 'ribbons';
    this.mesh.raycast = () => undefined;
    this.blow(0);
    geometry.computeBoundingSphere();
    geometry.boundingSphere!.radius += LENGTH;
  }

  /** Ribbons across the front of a grille. */
  private tie(entity: Entity) {
    const m = orientationMatrix(entity), size = localSize(entity), yaw = new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), (entity.angle ?? 0) * Math.PI / 180);
    const way = (x: number, y: number, z: number) => new T.Vector3(m[0]! * x + m[1]! * y + m[2]! * z, m[3]! * x + m[4]! * y + m[5]! * z, m[6]! * x + m[7]! * y + m[8]! * z).applyQuaternion(yaw);
    const out = way(0, 0, 1), side = way(1, 0, 0);
    this.spots.push(new T.Sphere(new T.Vector3(...entity.position), Math.hypot(...size) / 2 + LENGTH));
    for (let k = 0; k < STRIPS; k++) {
      const across = ((k + 0.5) / STRIPS - 0.5) * size[0] * 0.8;
      this.ribbons.push({ root: way(across, -size[1] * 0.22, size[2] / 2 + 0.004).add(new T.Vector3(...entity.position)), out, side, phase: k * 2.3 + phaseOf(entity.position) });
    }
  }

  private blow(seconds: number) {
    const { position, normal } = this.mesh!.geometry.attributes as { position: T.BufferAttribute; normal: T.BufferAttribute };
    const { point } = this;
    this.ribbons.forEach(({ root, out, side, phase }, strip) => {
      const force = 0.6 + 0.4 * gust(seconds, phase);
      for (let bit = 0; bit <= BITS; bit++) {
        // It hangs, pushed out by the air; the wave runs down it and grows towards its free end.
        const s = bit / BITS, wave = Math.sin(seconds * 8 - s * 3.5 + phase) * s;
        for (const edge of [0, 1]) {
          const at = (strip * (BITS + 1) + bit) * 2 + edge;
          point.copy(root).addScaledVector(out, LENGTH * (Math.sqrt(s) * 0.55 * force + wave * 0.14)).addScaledVector(side, (edge - 0.5) * 0.03 + wave * 0.02);
          point.y -= LENGTH * s * (1 - 0.35 * force);
          position.setXYZ(at, point.x, point.y, point.z);
          normal.setXYZ(at, out.x, 0.6 + wave * 0.5, out.z);
        }
      }
    });
    position.needsUpdate = normal.needsUpdate = true;
  }

  /** `on`: not in Éco, not « animations réduites »: everything back in its place, ribbons hanging still. */
  update(seconds: number, camera: T.Camera, things: readonly Posed[], on: boolean) {
    this.sight.setFromProjectionMatrix(this.toClip.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse), camera.coordinateSystem);
    this.inSight = on && this.spots.some(spot => spot.center.distanceTo(camera.position) < NEAR && this.sight.intersectsSphere(spot));
    const pose = on ? Math.floor(seconds * PACE) : -1;
    if (pose === this.posed || (on && !this.inSight)) return;
    this.posed = pose;
    const now = pose / PACE;
    if (this.mesh) this.blow(Math.max(0, now));
    for (const { entity, object } of things) {
      const sway = this.moved.get(entity.id);
      if (!sway) continue;
      const rest = object.userData.agiRest as T.Quaternion;
      const angle = on ? sway.angle * (0.35 + 0.65 * sway.force) * gust(now, phaseOf(entity.position)) : 0;
      // Bent away from the air; a sheet lifts off its wall instead, held by the top.
      const [x, z] = sway.off ?? [-sway.from[0], -sway.from[1]];
      this.axis.set(z, 0, -x);
      this.turn.setFromAxisAngle(this.axis, sway.pivot > 0 ? -angle : angle);
      this.arm.set(0, sway.pivot * entity.size[1], 0);
      object.position.set(...entity.position).add(this.arm).sub(this.arm.applyQuaternion(this.turn));
      object.quaternion.copy(rest).premultiply(this.turn);
    }
  }

  dispose() {
    this.mesh?.removeFromParent();
    this.mesh?.geometry.dispose();
    this.mesh?.material.dispose();
  }
}
