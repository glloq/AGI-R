import type { Entity } from '../content/room';

type Vec3 = [number, number, number];
type Locate = (entity: Entity) => Vec3;

/** Highest ledge R-01 climbs without a ramp (tracks over a threshold), in metres. */
export const STEP_HEIGHT = 0.07;
export const GRAVITY = 9.81;
/** Height of R-01's hop (Space): with a step, it gets onto a ledge of 15 cm at most. */
export const JUMP_HEIGHT = 0.08;
/** Take-off speed (m/s) for that height under GRAVITY. */
export const JUMP_SPEED = Math.sqrt(2 * GRAVITY * JUMP_HEIGHT);
/**
 * Charged jump (Space held): the power grows from 0 (the short hop) to 1 over `full` seconds of
 * charge after a `tap` that still counts as a short press; at full power R-01 rises `max` metres.
 */
export const JUMP_CHARGE = { tap: 0.25, full: 3, max: 0.45 } as const;

/** Power of a jump (0..1, two decimals) after Space was held `seconds`. */
export function jumpPower(seconds: number) {
  const power = (seconds - JUMP_CHARGE.tap) / (JUMP_CHARGE.full - JUMP_CHARGE.tap);
  return Math.round(Math.min(1, Math.max(0, power)) * 100) / 100;
}

/** Height of a jump of that power (m): the hop, up to `JUMP_CHARGE.max`. */
export const jumpHeight = (power = 0) => JUMP_HEIGHT + (JUMP_CHARGE.max - JUMP_HEIGHT) * Math.min(1, Math.max(0, power));
/** Reference floor of every room: authored floors have their top at y = 0. */
export const BASE_FLOOR = 0;

/** Highest riser of stairs: below a step, so the robot climbs each one like a ledge. */
export const STAIR_RISER = 0.06;

/** Ramps and stairs: walkable surfaces that never block movement. */
export const isSlope = (entity: Pick<Entity, 'shape'>) => entity.shape === 'ramp' || entity.shape === 'stairs';

/** Number of steps of stairs `height` high (risers of 6 cm at most). */
export const stairSteps = (height: number) => Math.max(1, Math.ceil(height / STAIR_RISER - 1e-9));

/** Walkable top of an entity under a square footprint, or undefined when it does not support. */
export function surfaceUnder(entity: Entity, [cx, cy, cz]: Vec3, x: number, z: number, radius: number): number | undefined {
  const [w, h, d] = entity.size;
  if (Math.abs(x - cx) >= w / 2 + radius || Math.abs(z - cz) >= d / 2 + radius) return undefined;
  const bottom = cy - h / 2;
  if (isSlope(entity) && entity.slope) {
    // Highest point of the slope under the footprint (tracks rest on the upper edge).
    const axis = entity.slope[1] === 'x' ? 0 : 2;
    const rising = entity.slope[0] === '+' ? 1 : -1;
    const centre = axis === 0 ? cx : cz;
    const half = (axis === 0 ? w : d) / 2;
    const reach = (axis === 0 ? x : z) + rising * radius;
    const t = Math.max(0, Math.min(1, (Math.max(centre - half, Math.min(centre + half, reach)) - (centre - rising * half)) * rising / (2 * half)));
    if (entity.shape !== 'stairs') return bottom + t * h;
    // Stairs: the tread under the leading edge of the footprint. A riser stands at the foot of
    // the stairs and the last tread is flush with the top (like the drawn steps).
    const steps = stairSteps(h);
    return bottom + Math.min(steps, Math.floor(t * steps + 1e-9) + 1) * h / steps;
  }
  return entity.solid ? bottom + h : undefined;
}

/** True for solids low enough to be climbed onto instead of blocking (steps, plates, platforms). */
export function isStep(entity: Entity, [, cy]: Vec3, floor: number) {
  return entity.solid && cy + entity.size[1] / 2 <= floor + STEP_HEIGHT + 1e-9;
}

/**
 * Ground for a robot whose feet are at `floor`: the highest support reachable by stepping.
 * Supports higher than a step are walls for the movement test, never ground.
 */
export function groundAt(entities: readonly Entity[], locate: Locate, x: number, z: number, radius: number, floor: number) {
  let ground = BASE_FLOOR;
  for (const entity of entities) {
    if (!entity.solid && !isSlope(entity)) continue;
    const top = surfaceUnder(entity, locate(entity), x, z, radius);
    if (top !== undefined && top <= floor + STEP_HEIGHT + 1e-9 && top > ground) ground = top;
  }
  return ground;
}

/** Highest ramp or stairs surface under the footprint: a high edge must be climbed, not crossed sideways. */
export function rampTop(entities: readonly Entity[], locate: Locate, x: number, z: number, radius: number) {
  let top = -Infinity;
  for (const entity of entities) {
    if (!isSlope(entity)) continue;
    const surface = surfaceUnder(entity, locate(entity), x, z, radius);
    if (surface !== undefined) top = Math.max(top, surface);
  }
  return top;
}

/** Unit normal of the ground below the robot centre, for tilting the visual on slopes. */
export function groundNormal(entities: readonly Entity[], locate: Locate, x: number, z: number, floor: number): Vec3 {
  for (const entity of entities) {
    if (!isSlope(entity) || !entity.slope) continue;
    const top = surfaceUnder(entity, locate(entity), x, z, 0);
    if (top === undefined || Math.abs(top - floor) > STEP_HEIGHT) continue;
    const axis = entity.slope[1] === 'x' ? 0 : 2;
    const rising = entity.slope[0] === '+' ? 1 : -1;
    const run = entity.size[axis];
    const rise = entity.size[1];
    const length = Math.hypot(run, rise);
    const normal: Vec3 = [0, run / length, 0];
    normal[axis] = -rising * rise / length;
    return normal;
  }
  return [0, 1, 0];
}
