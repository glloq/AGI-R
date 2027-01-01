import { isDuctTube } from './duct-tubes';
import { worldBox } from './collision-bodies';
import type { Room } from './room';
import { routesOf, isTube, type Tube } from './route-schema';
import { fieldOf, GROUND, type Rect } from './floor-line-avoid';

/**
 * « Un tube sur le trajet du robot » (docs/55 § 6, lot T2): tubes are decor, the robot drives
 * through them. A tube that crosses the open floor low enough to meet the robot looks like an
 * obstacle that is not one: the level check warns about it. Pure.
 *
 * A part of a tube is in the way when, at some point of it:
 * - its top is over 2.5 cm above the floor (a thin cable on the floor, a machine’s too, is driven over) and its bottom
 *   under the robot's height (38 cm);
 * - it is over the floor (a floor of the plan, if the room has one), and more than the robot's
 *   radius plus a margin away from every large object and wall (a pipe along a wall is not where
 *   the robot goes).
 */
/** Height and radius of the robot (copies of runtime/robot.ts, kept equal by tests/tube-checks.test.ts). */
export const ROBOT = { height: 0.38, radius: 0.2 } as const;
export const TUBE_IN_WAY = { above: 0.025, below: ROBOT.height, clear: ROBOT.radius + 0.1, step: 0.1 } as const;

const within = (rect: Rect, x: number, z: number, margin = 0) => x >= rect.minX - margin && x <= rect.maxX + margin && z >= rect.minZ - margin && z <= rect.maxZ + margin;

/** Where along a tube it first meets the robot's way (x, z), if anywhere. */
function inTheWay(tube: Tube, obstacles: readonly Rect[], floors: readonly Rect[] | undefined, scale: number): readonly [number, number] | undefined {
  // A busbar is as tall as its radius around its centre on a wall, twice that flat in the air: the radius is a fair bound.
  const r = tube.radius;
  for (let index = 0; index < tube.points.length - 1; index++) {
    const a = tube.points[index]!;
    const b = tube.points[index + 1]!;
    const span = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const steps = Math.max(1, Math.ceil(span / TUBE_IN_WAY.step));
    for (let k = 0; k <= steps; k++) {
      const t = k / steps;
      const x = a[0] + (b[0] - a[0]) * t;
      const y = a[1] + (b[1] - a[1]) * t;
      const z = a[2] + (b[2] - a[2]) * t;
      if (y + r <= GROUND.floor + TUBE_IN_WAY.above || y - r >= GROUND.floor + ROBOT.height * scale) continue;
      if (floors && !floors.some(rect => within(rect, x, z))) continue;
      if (obstacles.some(rect => within(rect, x, z, ROBOT.radius * scale + 0.1 + r))) continue;
      return [x, z];
    }
  }
  return undefined;
}

/** The tubes of a room that cross the robot's way, each with a point of it. */
export function tubesInTheWay(room: Pick<Room, 'entities' | 'routes' | 'robotScale'>): { tube: Tube; at: readonly [number, number] }[] {
  // A solid pipe (lot T3c) stops the robot: it is an obstacle the author wanted, not decor in the way.
  // A floor cable protector (lot TR-10) is a ramp made to be driven over.
  const tubes = routesOf(room.routes).filter(isTube).filter(tube => !isDuctTube(tube) && tube.profile !== 'glow' && (tube.profile === 'cable' ? tube.look !== 'protector' : !tube.solid));
  if (!tubes.length) return [];
  const field = fieldOf(room.entities);
  return tubes.flatMap(tube => {
    // Along what it is laid on or plugged in, whatever its size, it is in nobody's way.
    const own = (tube.attach ?? []).flatMap(({ to }) => room.entities.filter(entity => entity.id === to && entity.solid)).map(entity => {
      const { position: [x, , z], size: [w, , d] } = worldBox(entity);
      return { minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2 };
    });
    const at = inTheWay(tube, own.length ? [...field.obstacles, ...own] : field.obstacles, field.floors, room.robotScale ?? 1);
    return at ? [{ tube, at }] : [];
  });
}
