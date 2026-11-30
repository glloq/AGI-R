import type { Room } from '../content/room';

type Vec3 = [number, number, number];

/** Orbit around the robot: yaw and pitch in radians, distance in metres. */
export interface Orbit {
  yaw: number;
  pitch: number;
  distance: number;
}

export const ORBIT_LIMITS = {
  minPitch: -0.12,
  maxPitch: 1.45,
  minDistance: 0.55,
  maxDistance: 4.5,
  /** Gap kept between the camera and walls, floor or ceiling (near plane is 0.1 m). */
  margin: 0.14,
} as const;

export const defaultOrbit = (): Orbit => ({ yaw: 0, pitch: Math.atan2(1.35, 2), distance: Math.hypot(2, 1.35) });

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
  for (const { position, size, solid } of room.entities) {
    if (!solid) continue;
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
 * Camera placement for an orbit around `target`: the requested distance, shortened so the
 * camera stays inside the room and in front of the first solid along the way.
 * `obstruction` returns the free fraction of a segment (World.obstruction).
 */
export function placeOrbit(
  target: Vec3, orbit: Orbit, interior: Interior | undefined,
  obstruction: (start: Vec3, end: Vec3, margin: number) => number,
) {
  // Near a wall the requested distance may not fit: slide the camera up the wall (higher pitch)
  // until it does, like a third-person camera, instead of collapsing onto the robot.
  let pitch = orbit.pitch;
  let best = { pitch, reach: interiorReach(target, orbitDirection(orbit), interior) };
  for (let candidate = orbit.pitch; best.reach < orbit.distance && candidate <= ORBIT_LIMITS.maxPitch + 1e-9; candidate += 0.05) {
    const reach = interiorReach(target, orbitDirection({ yaw: orbit.yaw, pitch: candidate }), interior);
    if (reach > best.reach + 1e-6) best = { pitch: candidate, reach };
  }
  pitch = best.pitch;
  const direction = orbitDirection({ yaw: orbit.yaw, pitch });
  const wanted = Math.min(orbit.distance, best.reach);
  const end: Vec3 = [target[0] + direction[0] * wanted, target[1] + direction[1] * wanted, target[2] + direction[2] * wanted];
  const free = wanted > 0 ? obstruction(target, end, 0.07) : 1;
  const distance = Math.max(0.02, wanted * free - (free < 1 ? 0.03 : 0));
  return {
    distance,
    pitch,
    position: [target[0] + direction[0] * distance, target[1] + direction[1] * distance, target[2] + direction[2] * distance] as Vec3,
  };
}

/**
 * Applies user input to the orbit. Zooming out stops at the room: the request never grows past
 * what fits along the current direction, so zooming back in reacts immediately.
 */
export function adjustOrbit(
  orbit: Orbit, change: Partial<{ yaw: number; pitch: number; distance: number }>, fits: (orbit: Orbit) => number,
): Orbit {
  const next: Orbit = {
    yaw: orbit.yaw + (change.yaw ?? 0),
    pitch: Math.max(ORBIT_LIMITS.minPitch, Math.min(ORBIT_LIMITS.maxPitch, orbit.pitch + (change.pitch ?? 0))),
    distance: orbit.distance,
  };
  if (change.distance) {
    const fit = Math.max(ORBIT_LIMITS.minDistance, Math.min(ORBIT_LIMITS.maxDistance, fits(next)));
    next.distance = Math.max(ORBIT_LIMITS.minDistance, Math.min(fit, orbit.distance + change.distance));
  }
  return next;
}
