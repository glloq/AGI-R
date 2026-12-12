import { isSoundSlab, soundPath } from '../../audio/occlusion';
import type { Entity } from '../../content/room';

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
  // Only what can stand on the way is asked: in reach on the ground, and between the two heights
  // (a wall of another storey, a slab that is not between the source and this floor, never are).
  const low = Math.min(y, floor);
  const high = Math.max(y, floor);
  const near: Entity[] = [];
  /** Per barrier of `near`, its footprint on the ground: x from, x to, z from, z to. */
  const footprints: number[] = [];
  for (const barrier of barriers) {
    if (barrier.id === source.id) continue;
    const [bx, by, bz] = barrier.position;
    const [sx, sy, sz] = barrier.size;
    if (Math.hypot(bx - x, bz - z) - Math.hypot(sx, sz) / 2 > radius) continue;
    if (isSoundSlab(barrier) ? by <= low || by >= high : by + sy / 2 < low || by - sy / 2 > high) continue;
    near.push(barrier);
    footprints.push(bx - sx / 2, bx + sx / 2, bz - sz / 2, bz + sz / 2);
  }
  const direct: number[] = [];
  const muffled: number[] = [];
  let leaks = false;
  let open = false;
  const step = radius / STEPS;
  const along: Entity[] = [];
  const listener: [number, number, number] = [x, floor, z];
  for (let ray = 0; ray < RAYS; ray++) {
    const angle = ray / RAYS * Math.PI * 2;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    // Only the barriers this direction meets on the ground are asked along it; `first`: how far
    // along it the nearest of them starts (nothing holds the sound back before).
    along.length = 0;
    let first = Infinity;
    for (let index = 0; index < near.length; index++) {
      const barrier = near[index]!;
      const from = barrier.angle ? 0 : enterAlong(x, z, cos * radius, sin * radius, footprints, index * 4);
      if (from > 1) continue;
      along.push(barrier);
      if (from < first) first = from;
    }
    if (!along.length) {
      // Nothing on the way: heard plainly as far as the reach goes.
      open = true;
      direct.push(x + cos * radius, z + sin * radius);
      muffled.push(x + cos * radius, z + sin * radius);
      continue;
    }
    const at = (distance: number) => {
      listener[0] = x + cos * distance;
      listener[2] = z + sin * distance;
      return soundPath(probe, listener, along, isOpen, position);
    };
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
    // The samples before the first barrier are clear, and heard while the reach alone allows it.
    const start = Math.min(STEPS - 1, Math.max(0, Math.floor(first * STEPS) - 1));
    let clearTo = start * step;
    let heardTo = clearTo;
    let isClear = true;
    let isHeard = start === 0 || heard(at(clearTo));
    for (let k = start + 1; k <= STEPS && (isClear || isHeard); k++) {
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

/**
 * How far along a ground ray (0 at its start, 1 at its end) it enters a footprint (`box` at
 * `offset`: x from, x to, z from, z to); over 1 when it does not reach it.
 */
function enterAlong(x: number, z: number, dx: number, dz: number, box: readonly number[], offset: number) {
  let near = 0;
  let far = Infinity;
  for (let axis = 0; axis < 2; axis++) {
    const origin = axis ? z : x;
    const d = axis ? dz : dx;
    const min = box[offset + axis * 2]!;
    const max = box[offset + axis * 2 + 1]!;
    if (Math.abs(d) < 1e-12) {
      if (origin < min || origin > max) return Infinity;
      continue;
    }
    const t1 = (min - origin) / d;
    const t2 = (max - origin) / d;
    near = Math.max(near, Math.min(t1, t2));
    far = Math.min(far, Math.max(t1, t2));
    if (near > far) return Infinity;
  }
  return near;
}

/** An SVG path of a zone's edge, in metres on the ground. */
export function zonePath(points: readonly number[]) {
  let path = '';
  for (let index = 0; index < points.length; index += 2) {
    path += `${index ? 'L' : 'M'}${points[index]!.toFixed(2)} ${points[index + 1]!.toFixed(2)}`;
  }
  return `${path}Z`;
}
