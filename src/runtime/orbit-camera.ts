import type { Room } from '../content/room';
import { keepsCameraOut } from './mesh-registry';

type Vec3 = [number, number, number];

/**
 * Orbit around the robot: yaw and pitch in radians, distance in metres. In play the yaw is
 * relative to the robot heading (third-person camera behind R-01); the editor uses it as is.
 */
export interface Orbit {
  yaw: number;
  pitch: number;
  distance: number;
  /**
   * Upward look (radians) once the camera is as low as it goes: the view tilts towards the ceiling
   * without leaving third person. Dragging down first lowers the camera, then raises the gaze.
   */
  tilt?: number;
}

export const ORBIT_LIMITS = {
  minPitch: -0.25,
  maxPitch: 1.45,
  /** Highest upward look: enough to see the ceiling of a 2.5 m room from the floor. */
  maxTilt: 1.2,
  /** R-01 is 38 cm tall in a 2.5 m human room: the camera stays close, at robot scale. */
  minDistance: 0.3,
  maxDistance: 3,
  /** Gap kept between the camera and walls, floor or ceiling (near plane is 0.1 m). */
  margin: 0.14,
} as const;

/**
 * Editor camera: free around the focus, outside the room if needed (walls and ceiling between the
 * camera and the focus are cut away by the view), from a grazing view to a plan view.
 */
export const EDITOR_LIMITS = { ...ORBIT_LIMITS, minPitch: -0.1, maxPitch: 1.55, minDistance: 0.4, maxDistance: 60 } as const;

/** Just behind and above the robot: about 0.85 m back, camera 0.55 m above the floor. */
export const defaultOrbit = (): Orbit => ({ yaw: 0, pitch: 0.25, distance: 0.85, tilt: 0 });

/** Sideways swings tried, in order, when rising is not enough to keep the distance. */
const SWINGS = [0.15, -0.15, 0.3, -0.3, 0.45, -0.45, 0.6, -0.6];
/** Highest pitch tried before swinging sideways (about 50°). */
const RISE = 0.9;

/** Shell thickness assumed when no wall data says otherwise (createClosedRoom uses 0.15 m). */
const SHELL = 0.15;

export interface Interior {
  readonly min: Vec3;
  readonly max: Vec3;
}

/**
 * Space the camera may occupy: the hull of the solid entities, minus the shell and a margin.
 * Rooms are closed boxes; this keeps the view inside even above low walls or without ceiling.
 */
export function roomInterior(room: Room): Interior | undefined {
  const min: Vec3 = [Infinity, Infinity, Infinity];
  const max: Vec3 = [-Infinity, -Infinity, -Infinity];
  for (const entity of room.entities) {
    if (!keepsCameraOut(entity)) continue;
    const { position, size } = entity;
    for (let axis = 0; axis < 3; axis++) {
      min[axis] = Math.min(min[axis]!, position[axis]! - size[axis]! / 2);
      max[axis] = Math.max(max[axis]!, position[axis]! + size[axis]! / 2);
    }
  }
  if (!Number.isFinite(min[0])) return undefined;
  const inset = SHELL + ORBIT_LIMITS.margin;
  const inner = { min: min.map(value => value + inset) as Vec3, max: max.map(value => value - inset) as Vec3 };
  // Rooms whose floor is not solid: never go below the spawn floor.
  inner.min[1] = Math.max(inner.min[1], room.spawn[1] + ORBIT_LIMITS.margin);
  return inner.min.every((value, axis) => value < inner.max[axis]!) ? inner : undefined;
}

export function orbitDirection({ yaw, pitch }: Pick<Orbit, 'yaw' | 'pitch'>): Vec3 {
  return [Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)];
}

/** Distance along `direction` before leaving the interior box, starting inside it. */
export function interiorReach(origin: Vec3, direction: Vec3, interior: Interior | undefined) {
  if (!interior) return Infinity;
  let reach = Infinity;
  for (let axis = 0; axis < 3; axis++) {
    const d = direction[axis]!;
    if (Math.abs(d) < 1e-9) continue;
    const bound = d > 0 ? interior.max[axis]! : interior.min[axis]!;
    reach = Math.min(reach, Math.max(0, (bound - origin[axis]!) / d));
  }
  return reach;
}

/**
 * Camera placement for an orbit around `target`. The requested distance is kept when possible:
 * first by rising (higher pitch, like sliding up a wall), then by swinging slightly sideways.
 * Only when nothing fits is the camera brought closer, in front of the first solid: it never
 * leaves the room nor crosses a wall. `obstruction` returns the free fraction of a segment.
 */
export function placeOrbit(
  target: Vec3, orbit: Orbit, interior: Interior | undefined,
  obstruction: (start: Vec3, end: Vec3, margin: number) => number,
) {
  const reachFor = (yaw: number, pitch: number) => {
    const direction = orbitDirection({ yaw, pitch });
    const inside = Math.min(orbit.distance, interiorReach(target, direction, interior));
    if (inside <= 0) return { direction, reach: 0 };
    const end: Vec3 = [target[0] + direction[0] * inside, target[1] + direction[1] * inside, target[2] + direction[2] * inside];
    // A target within the safety margin of a solid (just above a box) would block every
    // direction: measure without the margin then, and keep a small gap instead.
    let free = obstruction(target, end, 0.07);
    if (free < 0.02) free = Math.max(0, obstruction(target, end, 0) - 0.05 / inside);
    return { direction, reach: free < 1 ? Math.max(0, inside * free - 0.03) : inside };
  };
  // Candidates combine rising, swinging sideways and coming closer; the cheapest clear view
  // wins. Rising is the cheapest, then a small swing, then shortening; a top-down view is last.
  let best: { yaw: number; pitch: number; direction: Vec3; reach: number; cost: number } | undefined;
  for (const swing of [0, ...SWINGS]) {
    // At least the requested pitch is tried, even above the play limit (editor plan view).
    for (let pitch = orbit.pitch; pitch <= Math.max(ORBIT_LIMITS.maxPitch, orbit.pitch) + 1e-9; pitch += 0.05) {
      const cost = 0.6 * Math.max(0, Math.min(pitch, RISE) - orbit.pitch) + 1.6 * Math.max(0, pitch - Math.max(RISE, orbit.pitch)) +
        0.8 * Math.abs(swing);
      if (best && cost >= best.cost) continue;
      const yaw = orbit.yaw + swing;
      const { direction, reach } = reachFor(yaw, pitch);
      const total = cost + 2.2 * Math.max(0, orbit.distance - reach) / orbit.distance;
      if (!best || total < best.cost) best = { yaw, pitch, direction, reach, cost: total };
    }
  }
  const { yaw, pitch, direction, reach } = best!;
  const distance = Math.max(0.02, reach);
  return {
    distance,
    pitch,
    yaw,
    position: [target[0] + direction[0] * distance, target[1] + direction[1] * distance, target[2] + direction[2] * distance] as Vec3,
  };
}

/** How far the sides are looked at (m), and the free width from which a passage starts to be tight, then is. */
export const TIGHT = { reach: 1.2, from: 1.4, full: 0.9, closer: 0.22 } as const;
const AXES = [[1, 0], [Math.SQRT1_2, Math.SQRT1_2], [0, 1], [-Math.SQRT1_2, Math.SQRT1_2]] as const;

/**
 * JOUEUR-2: how tight the place round `target` is, 0 (open) to 1: the free width of its narrowest
 * axis, whichever way R-01 faces. A single wall beside it does not count: the other side is free.
 */
export function tightness([x, y, z]: Vec3, obstruction: (start: Vec3, end: Vec3, margin: number) => number) {
  const { reach, from, full } = TIGHT;
  let width = 2;
  for (const [dx, dz] of AXES) {
    let free = 0;
    for (const way of [reach, -reach]) free += obstruction([x, y, z], [x + dx * way, y, z + dz * way], 0);
    width = Math.min(width, free);
  }
  return Math.max(0, Math.min(1, (from - width * reach) / (from - full)));
}

/** Angle kept between the gaze and the robot when a wall forces the camera up (about 22°). */
const LEAD_ANGLE = 0.38;

/**
 * Where the camera looks. Normally at the target; when a wall forced the camera higher than
 * requested (backed against a wall or into a corner), the gaze leads ahead of the robot, along
 * the requested heading, so the player sees where R-01 goes instead of the top of its head.
 * The robot stays in view, about LEAD_ANGLE above the bottom of the gaze.
 */
export function orbitLook(target: Vec3, placed: { pitch: number; distance: number }, orbit: Pick<Orbit, 'yaw' | 'pitch'>): Vec3 {
  const forced = Math.max(0, Math.min(1, (placed.pitch - orbit.pitch) / 0.5));
  if (forced === 0 || placed.pitch <= 0.1) return [...target];
  const drop = placed.distance * Math.sin(placed.pitch);
  const behind = placed.distance * Math.cos(placed.pitch);
  const gaze = Math.max(0.05, placed.pitch - LEAD_ANGLE * forced);
  const lead = Math.max(0, drop / Math.tan(gaze) - behind);
  return [target[0] - Math.sin(orbit.yaw) * lead, target[1], target[2] - Math.cos(orbit.yaw) * lead];
}

/**
 * Applies user input to the orbit. Zooming out stops at the room: the request never grows past
 * what fits along the current direction, so zooming back in reacts immediately.
 */
export function adjustOrbit(
  orbit: Orbit, change: Partial<{ yaw: number; pitch: number; distance: number }>, fits: (orbit: Orbit) => number,
  limits: { minPitch: number; maxPitch: number; maxTilt: number; minDistance: number; maxDistance: number } = ORBIT_LIMITS,
): Orbit {
  // Pitch below the lowest camera turns into an upward look; raising the camera first lowers it.
  let tilt = orbit.tilt ?? 0;
  let pitch = orbit.pitch + (change.pitch ?? 0);
  if (pitch < limits.minPitch) {
    tilt = Math.min(limits.maxTilt, tilt + limits.minPitch - pitch);
    pitch = limits.minPitch;
  } else if (tilt > 0 && (change.pitch ?? 0) > 0) {
    const used = Math.min(tilt, change.pitch ?? 0);
    tilt -= used;
    pitch = orbit.pitch + (change.pitch ?? 0) - used;
  }
  const next: Orbit = {
    yaw: orbit.yaw + (change.yaw ?? 0),
    pitch: Math.max(limits.minPitch, Math.min(limits.maxPitch, pitch)),
    distance: orbit.distance,
    tilt,
  };
  if (change.distance) {
    const fit = Math.max(limits.minDistance, Math.min(limits.maxDistance, fits(next)));
    next.distance = Math.max(limits.minDistance, Math.min(fit, orbit.distance + change.distance));
  }
  return next;
}
