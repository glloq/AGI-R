import type { Room } from '../content/room';
import { surfaceHit, type SurfaceHit } from '../runtime/placement';

type Vec3 = [number, number, number];
type Entities = Pick<Room, 'entities'>;

/** How far (m) a wall may be from the floor point a wall element is let go over. */
const WALL_REACH = 2;

/**
 * CONTROLE-2 (greg 2026-12-31: « tous les ajouts simples »): a cupboard let go over a wall was
 * refused, though the floor it stands on is just below. The floor at the foot of that wall, as far
 * from it as the element is deep; undefined when there is none (the outside of a level).
 */
export function footOfWall(room: Entities, hit: SurfaceHit, size: readonly number[], grid: number): SurfaceHit | undefined {
  const axis = hit.normal[0] ? 0 : 2;
  const away = size[axis]! / 2 + 0.01;
  const from = [...hit.point] as Vec3;
  // On the grid already, away from the wall: snapped later, it would go back into it.
  const step = hit.normal[axis]! / grid;
  from[axis] = Math.ceil((from[axis]! + hit.normal[axis]! * away) * step - 1e-6) / step;
  const found = surfaceHit(room, from, [0, -1, 0]);
  return found && found.normal[1] > 0.5 ? found : undefined;
}

/**
 * The wall nearest to a floor point, for what hangs: a poster let go just in front of a wall goes on
 * it, at `height` over that floor. Undefined when no wall is close.
 */
export function wallBeside(room: Entities, hit: SurfaceHit, height: number): SurfaceHit | undefined {
  const from: Vec3 = [hit.point[0], hit.point[1] + height, hit.point[2]];
  return ([[0, 0, -1], [-1, 0, 0], [0, 0, 1], [1, 0, 0]] as Vec3[])
    .flatMap(direction => surfaceHit(room, from, direction) ?? [])
    .filter(found => found.entity.structure === 'wall')
    .map(found => ({ found, far: Math.hypot(found.point[0] - from[0], found.point[2] - from[2]) }))
    .filter(item => item.far <= WALL_REACH)
    .sort((a, b) => a.far - b.far)[0]?.found;
}
