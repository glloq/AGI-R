import type { ParticleWay } from './particles';
import type { Entity } from './room';
import { localSize, orientationMatrix } from './room-edit';

type Vec3 = readonly [number, number, number];

/** A point of the room in fractions of the box of an object, in its own frame, and the side it is on. */
export function localPoint(entity: Pick<Entity, 'position' | 'size' | 'yaw' | 'tilt' | 'angle'>, point: Vec3): { at: [number, number, number]; to: ParticleWay } {
  const angle = -(entity.angle ?? 0) * Math.PI / 180;
  const [dx, y, dz] = point.map((value, k) => value - entity.position[k]!) as [number, number, number];
  const from = [dx * Math.cos(angle) + dz * Math.sin(angle), y, dz * Math.cos(angle) - dx * Math.sin(angle)];
  const m = orientationMatrix(entity), size = localSize(entity);
  // The transpose of a turn undoes it.
  const at = [0, 1, 2].map(k => {
    const value = (m[k]! * from[0]! + m[3 + k]! * from[1]! + m[6 + k]! * from[2]!) / size[k]!;
    return Math.max(-1, Math.min(1, Math.round(value * 1000) / 1000));
  }) as [number, number, number];
  const axis = [0, 1, 2].reduce((best, k) => (Math.abs(at[k]!) > Math.abs(at[best]!) + 1e-3 ? k : best), 1);
  const ways = [['left', 'right'], ['down', 'up'], ['back', 'front']] as const;
  return { at, to: ways[axis]![at[axis]! < 0 ? 0 : 1] };
}
