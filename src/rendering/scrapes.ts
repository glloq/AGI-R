import type { Object3D } from 'three';
import type { Entity } from '../content/room';
import { FloorStrokes } from './floor-strokes';

/**
 * Scratches a pushed crate leaves on the floor (GRAPHISME-21, docs/257): thin, broken lines under
 * its edges, gone in half a minute. On demand, in a level with something to push. They come after
 * the push only: nothing tells beforehand that a thing can be pushed (greg, 2026-12-22).
 */
const STEP = 0.03, LASTS = 30;
/** Where its underside scratches, in shares of its half sides. */
const POINTS = [[-0.93, -0.9], [0.92, 0.94], [-0.35, 0.55], [0.5, -0.2]] as const;
/** Further in one picture: put there, not pushed. */
const JUMP = 0.5;

export interface Slider { readonly entity: Entity; readonly object: Object3D }
const chance = (seed: number) => { const x = Math.sin(seed * 12.9898) * 43758.5453; return x - Math.floor(x); };

export class Scrapes {
  private readonly strokes = new FloorStrokes(480, 'scrapes');
  readonly mesh = this.strokes.mesh;
  private readonly last = new Map<string, { x: number; z: number; yaw: number }>();
  private laid = 0;

  get count() { return this.strokes.count; }

  /** `floor`: the height of the floor R-01 pushes on, undefined when it stands on something else. */
  update(sliders: readonly Slider[], floor: number | undefined, seconds: number) {
    for (const { entity, object: { position: { x, y, z }, rotation } } of sliders) {
      const last = this.last.get(entity.id), yaw = rotation.y;
      const way = last ? Math.hypot(x - last.x, z - last.z) : Infinity;
      const laid = floor !== undefined && Math.abs(y - entity.size[1] / 2 - floor) < 0.02;
      if (!last || !laid || way > JUMP) {
        if (!last || way > 0) this.last.set(entity.id, { x, z, yaw });
        continue;
      }
      if (way < STEP) continue;
      const flip = (entity.yaw ?? 0) % 2 ? 1 : 0, turn = yaw - (entity.yaw ?? 0) * Math.PI / 2;
      POINTS.forEach(([u, v], point) => {
        const seed = ++this.laid;
        // It catches and lets go: no line goes on without a break.
        if (chance(seed) < 0.25) return;
        const at = (cx: number, cz: number, angle: number) => {
          const [p, q] = [(flip ? v : u) * entity.size[0] / 2, (flip ? u : v) * entity.size[2] / 2];
          return [cx + p * Math.cos(angle) + q * Math.sin(angle), cz - p * Math.sin(angle) + q * Math.cos(angle)] as const;
        };
        const [ax, az] = at(last.x, last.z, turn - (yaw - last.yaw)), [bx, bz] = at(x, z, turn), long = Math.hypot(bx - ax, bz - az) || 1;
        const half = 0.0018 + 0.002 * chance(seed * 3 + point), px = -(bz - az) / long * half, pz = (bx - ax) / long * half, h = floor + 0.003;
        this.strokes.lay([ax - px, h, az - pz, ax + px, h, az + pz, bx + px, h, bz + pz, bx - px, h, bz - pz], // Two dark lines, two pale ones: seen on any floor.
          { tint: point % 2 ? [0.02, 0.018, 0.015] : [0.7, 0.66, 0.6], strength: 0.3 + 0.35 * chance(seed * 7), lasts: LASTS }, seconds);
      });
      this.last.set(entity.id, { x, z, yaw });
    }
    return this.strokes.update(seconds);
  }

  clear() { this.strokes.clear(); }
  dispose() { this.strokes.dispose(); }
}
