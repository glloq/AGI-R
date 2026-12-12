import { soundPath } from '../../audio/occlusion';
import type { Entity } from '../../content/room';
import { rayBox } from '../../runtime/editor-pick';

/**
 * Where a source is heard on a storey (lot SO-U9), for the plan: not a circle of its reach, but the
 * ground the game's own rule lets its sound reach. « Direct »: nothing held it back on the way.
 * « Muffled »: a wall or a closed door held part of it back and at least `AUDIBLE_FLOOR` of its
 * volume is left. Walls that let everything through give a full circle; walls that let nothing
 * through keep the sound in its room; in between, a smaller zone goes on behind the walls.
 */
export const AUDIBLE_FLOOR = 0.05;

/** Directions round the source, and samples along each: enough for a room's corners, cheap to redo while dragging. */
const RAYS = 144;
const STEPS = 40;

export interface AudibleZone {
  /**
   * Ground points (x, z, x, z…) round the source: the edge of where it is heard directly. Empty
   * when it is heard only through something (on another storey, through the floor).
   */
  readonly direct: readonly number[];
  /** The edge of where it is heard at all, through walls too; absent when no wall lets it further out. */
  readonly muffled?: readonly number[];
}

type Barriers = readonly Entity[];

/**
 * The zones of `source` for a listener on the floor at `floor` (the robot's height, on the storey
 * of the source or on another one), with `reach` and `position` as proposed (a reach being drawn, a
 * speaker being moved). Undefined when the source has no reach (heard everywhere), no volume, or is
 * not heard anywhere on that floor (too far above or below, or stopped by the slab).
 */
export function audibleZone(
  source: Entity, floor: number, barriers: Barriers, isOpen: (door: Entity) => boolean,
  reach = source.soundReach, position = source.position,
): AudibleZone | undefined {
  if (reach === undefined || source.soundGain === 0) return undefined;
  const [x, y, z] = position;
  const radius = Math.sqrt(Math.max(0, reach * reach - (y - floor) ** 2));
  if (radius < 0.05) return undefined;
  // The volume of the source does not shape the zone: it says where the sound goes, not how loud it starts.
  const probe: Entity = { ...source, soundGain: 1, soundReach: reach };
  const near = barriers.filter(barrier =>
    Math.hypot(barrier.position[0] - x, barrier.position[2] - z) - Math.hypot(barrier.size[0], barrier.size[2]) / 2 <= radius);
  const direct: number[] = [];
  const muffled: number[] = [];
  let leaks = false;
  let open = false;
  const step = radius / STEPS;
  for (let ray = 0; ray < RAYS; ray++) {
    const angle = ray / RAYS * Math.PI * 2;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    // Only the barriers this direction meets on the ground are asked along it.
    const along = near.filter(barrier => {
      if (barrier.angle) return true;
      const hit = rayBox([x, 0, z], [cos * radius, 0, sin * radius], [barrier.position[0], 0, barrier.position[2]], [barrier.size[0], 1, barrier.size[2]]);
      return hit !== undefined && hit <= 1;
    });
    const at = (distance: number) => soundPath(probe, [x + cos * distance, floor, z + sin * distance], along, isOpen, position);
    // The last distance where `holds`, between a sample where it did and the next where it did not.
    const edge = (inside: number, outside: number, holds: (path: ReturnType<typeof at>) => boolean) => {
      for (let pass = 0; pass < 5; pass++) {
        const middle = (inside + outside) / 2;
        if (holds(at(middle))) inside = middle;
        else outside = middle;
      }
      return inside;
    };
    const clear = (path: ReturnType<typeof at>) => path.gain > 0 && !path.muffled;
    const heard = (path: ReturnType<typeof at>) => path.gain >= AUDIBLE_FLOOR;
    let clearTo = 0;
    let heardTo = 0;
    let isClear = true;
    let isHeard = true;
    for (let k = 1; k <= STEPS && (isClear || isHeard); k++) {
      const distance = k * step;
      const path = at(distance);
      if (isClear) {
        if (clear(path)) clearTo = distance;
        else { isClear = false; clearTo = edge(clearTo, distance, clear); }
      }
      if (isHeard) {
        if (heard(path)) heardTo = distance;
        else { isHeard = false; heardTo = edge(heardTo, distance, heard); }
      }
    }
    const outer = Math.max(clearTo, heardTo);
    if (outer > clearTo + 0.05) leaks = true;
    if (clearTo > 0.05) open = true;
    direct.push(x + cos * clearTo, z + sin * clearTo);
    muffled.push(x + cos * outer, z + sin * outer);
  }
  if (!open && !leaks) return undefined;
  return leaks ? { direct: open ? direct : [], muffled } : { direct };
}

/** An SVG path of a zone's edge, in metres on the ground. */
export function zonePath(points: readonly number[]) {
  let path = '';
  for (let index = 0; index < points.length; index += 2) {
    path += `${index ? 'L' : 'M'}${points[index]!.toFixed(2)} ${points[index + 1]!.toFixed(2)}`;
  }
  return `${path}Z`;
}
