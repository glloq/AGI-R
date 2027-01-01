import type * as Curves from '../content/belt-curve';
import { turnedOf } from '../content/collision-bodies';
import type { Entity } from '../content/room';
import { stairSteps, STEP_HEIGHT } from '../content/steps';

export { STAIR_RISER, stairSteps, STEP_HEIGHT } from '../content/steps';

type Vec3 = [number, number, number];
type Locate = (entity: Entity) => Vec3;

export const GRAVITY = 9.81;
/**
 * Height of R-01's jump on a mere press of Space (greg, 2026-12-26): enough to go from a platform
 * to a higher one. With a step, it gets onto a ledge of 40 cm.
 */
export const JUMP_HEIGHT = 0.35;
/** Free height over the head a jump needs to start at all (m); a ceiling then stops it lower. */
export const JUMP_ROOM = 0.08;
/**
 * Charged jump (Space held): the power grows from 0 (the press) to 1 over `full` seconds of
 * charge after a `tap` that still counts as a short press, most of it at the beginning; at full
 * power R-01 rises `max` metres.
 */
export const JUMP_CHARGE = { tap: 0.25, full: 2, max: 0.45 } as const;

/** Power of a jump (0..1, two decimals) after Space was held `seconds`. */
export function jumpPower(seconds: number) {
  const charge = Math.min(1, Math.max(0, (seconds - JUMP_CHARGE.tap) / (JUMP_CHARGE.full - JUMP_CHARGE.tap)));
  return Math.round((1 - (1 - charge) ** 2) * 100) / 100;
}

/** A throw charges from nothing to full in `swing` seconds, stays there for `stay`, and comes back the same way. */
const THROW_CHARGE = { swing: 1.4, stay: 0.4 } as const;
/** Power of a throw (0..1, two decimals) after G was held `seconds` (MAINS-8); nothing: a tap, which puts the thing down. */
export const throwPower = (seconds: number) => {
  if (seconds < 0.25) return undefined;
  // It goes up and down for as long as G is held: every strength comes back.
  const { swing, stay } = THROW_CHARGE, t = (seconds - 0.25) % (2 * (swing + stay));
  return Math.round(Math.max(0, Math.min(1, t <= swing + stay ? t / swing : 1 - (t - swing - stay) / swing)) * 100) / 100;
};

/** Height of a jump of that power (m): `JUMP_HEIGHT` for a press, up to `JUMP_CHARGE.max`. */
export const jumpHeight = (power = 0) => JUMP_HEIGHT + (JUMP_CHARGE.max - JUMP_HEIGHT) * Math.min(1, Math.max(0, power));
/** Reference floor of every room: authored floors have their top at y = 0. */
export const BASE_FLOOR = 0;

/** Ramps and stairs: walkable surfaces that never block movement. */
export const isSlope = (entity: Pick<Entity, 'shape'>) => entity.shape === 'ramp' || entity.shape === 'stairs' || entity.shape === 'curve';

/** Curved belts (docs/223): what the machines' family brings when a level has some (runtime/machine-kit.ts). */
export const curves: { belt?: Pick<typeof Curves, 'curveHeight' | 'curveLean' | 'curveStep' | 'slipSpeed'> } = {};

/**
 * What R-01 climbs on a slope over a step (lot ES-2, greg 2026-12-10): human steps (`riser` over a
 * step) only standing up (`tall`, the humanoid); every other slope, nothing more than a step.
 */
export const extraClimb = (entity: Pick<Entity, 'shape' | 'riser'>, tall: boolean) =>
  tall && entity.shape === 'stairs' && entity.riser !== undefined && entity.riser > STEP_HEIGHT ? entity.riser - STEP_HEIGHT + 0.005 : 0;

/** Thickness under the nosing line of a flight open underneath (lot ES-1): its sloped underside. */
export const OPEN_UNDERSIDE = 0.12;

/**
 * Lowest point of the underside of an open ramp or stairs over a footprint (lot ES-1): at the low
 * edge of the footprint, its surface line less the flight's thickness; 0 where it meets the floor.
 */
export function slopeUnderside(entity: Entity, at: Vec3, x: number, z: number, radius: number) {
  const h = entity.size[1];
  const axis = entity.slope![1] === 'x' ? 0 : 2;
  const rising = entity.slope![0] === '+' ? 1 : -1;
  const centre = axis === 0 ? at[0] : at[2];
  const half = entity.size[axis] / 2;
  const low = (axis === 0 ? x : z) - rising * radius;
  const t = Math.max(0, Math.min(1, (low - (centre - rising * half)) * rising / (2 * half)));
  return at[1] - h / 2 + Math.max(0, t * h - OPEN_UNDERSIDE);
}

/** The deck of a platform on jacks (docs/195) as it lies now: the height of its centre, its rise per metre along x and z. */
export interface Deck { y: number; gx: number; gz: number }
/** The decks of the worlds that play, by their body (each world has its own bodies). None: a flat box like any other. */
export const decks = new WeakMap<Entity, Deck>();
/** Height of a leaning deck at the point of it nearest to (x, z): R-01 lies along it, its centre on it. */
function deckSurface(entity: Entity, deck: Deck, at: Vec3, x: number, z: number) {
  const near = (value: number, centre: number, half: number) => Math.max(-half, Math.min(half, value - centre));
  return deck.y + deck.gx * near(x, at[0], entity.size[0] / 2) + deck.gz * near(z, at[2], entity.size[2] / 2);
}

/** Walkable top of an entity under a square footprint, or undefined when it does not support. */
export function surfaceUnder(entity: Entity, at: Vec3, x: number, z: number, radius: number): number | undefined {
  // Read by index: this runs for every body at every tick, and a destructured array allocates
  // an iterator there until the optimising compiler removes it.
  const size = entity.size;
  if (Math.abs(x - at[0]) >= size[0] / 2 + radius || Math.abs(z - at[2]) >= size[2] / 2 + radius) return undefined;
  const deck = entity.jacks && decks.get(entity);
  if (deck) return deckSurface(entity, deck, at, x, z);
  // A solid an animation makes lean (docs/224): R-01 lies along its face, its centre on it.
  const turned = turnedOf(entity);
  if (turned?.lean) return turned.top(x, z);
  if (entity.shape === 'curve') return curves.belt?.curveHeight(entity, at, x, z, radius, radius);
  const bottom = at[1] - size[1] / 2;
  if (isSlope(entity) && entity.slope) return slopeSurface(entity, at[0], at[2], bottom, x, z, radius, radius);
  return entity.solid ? bottom + size[1] : undefined;
}

/** The same under a rectangular footprint (half extents along X and Z): a pushed block (ADR 0132). */
export function surfaceUnderRect(entity: Entity, at: Vec3, x: number, z: number, halfX: number, halfZ: number): number | undefined {
  const size = entity.size;
  if (Math.abs(x - at[0]) >= size[0] / 2 + halfX || Math.abs(z - at[2]) >= size[2] / 2 + halfZ) return undefined;
  const deck = entity.jacks && decks.get(entity);
  if (deck) return deckSurface(entity, deck, at, x, z);
  const turned = turnedOf(entity);
  if (turned?.lean) return turned.top(x, z, halfX, halfZ);
  if (entity.shape === 'curve') return curves.belt?.curveHeight(entity, at, x, z, halfX, halfZ);
  const bottom = at[1] - size[1] / 2;
  if (isSlope(entity) && entity.slope) return slopeSurface(entity, at[0], at[2], bottom, x, z, halfX, halfZ);
  return entity.solid ? bottom + size[1] : undefined;
}

/**
 * Top of a ramp where R-01's hull, lying on it with its centre at (x, z), is under a body (`over`, of
 * size `size`) that covers a part of it: the upper end of that part, the ramp's foot before it.
 */
export function rampUnder(ramp: Entity, at: Vec3, x: number, z: number, radius: number, over: Vec3, size: Vec3) {
  const axis = ramp.slope![1] === 'x' ? 0 : 2;
  const rising = ramp.slope![0] === '+' ? 1 : -1;
  const length = ramp.size[axis];
  const end = Math.min((axis === 0 ? x : z) * rising + radius, over[axis] * rising + size[axis] / 2);
  const along = Math.max(0, Math.min(length, end - (at[axis] * rising - length / 2)));
  return at[1] - ramp.size[1] / 2 + along * ramp.size[1] / length;
}

/** Highest point of a ramp or stairs under a footprint that overlaps it (tracks rest on the upper edge). */
function slopeSurface(entity: Entity, cx: number, cz: number, bottom: number, x: number, z: number, halfX: number, halfZ: number) {
  const h = entity.size[1];
  const axis = entity.slope![1] === 'x' ? 0 : 2;
  const rising = entity.slope![0] === '+' ? 1 : -1;
  const centre = axis === 0 ? cx : cz;
  const half = entity.size[axis] / 2;
  const reach = (axis === 0 ? x : z) + rising * (axis === 0 ? halfX : halfZ);
  const t = Math.max(0, Math.min(1, (Math.max(centre - half, Math.min(centre + half, reach)) - (centre - rising * half)) * rising / (2 * half)));
  if (entity.shape !== 'stairs') return bottom + t * h;
  // Stairs: the tread under the leading edge of the footprint. A riser stands at the foot of
  // the stairs and the last tread is flush with the top (like the drawn steps).
  const steps = stairSteps(h, entity.riser);
  return bottom + Math.min(steps, Math.floor(t * steps + 1e-9) + 1) * h / steps;
}

/**
 * Solids that may not be climbed onto by driving (v60, `physics.support: false`), or undefined
 * when the room has none: such a solid is an obstacle however low, and still catches what lands on
 * it from above. A set made once per room, so that rooms without any pay nothing.
 */
export type Barred = ReadonlySet<Entity> | undefined;

/**
 * Ground for a robot whose feet are at `floor`: the highest support reachable by stepping.
 * Supports higher than a step are walls for the movement test, never ground.
 */
export function groundAt(entities: readonly Entity[], locate: Locate, x: number, z: number, radius: number, floor: number, barred?: Barred, tall = false) {
  let ground = BASE_FLOOR;
  for (const entity of entities) {
    if (!entity.solid && !isSlope(entity)) continue;
    const top = surfaceUnder(entity, locate(entity), x, z, radius);
    if (top !== undefined && top <= floor + (barred !== undefined && barred.has(entity) ? 0 : STEP_HEIGHT + extraClimb(entity, tall)) + 1e-9 && top > ground) ground = top;
  }
  return ground;
}

/** What `groundContact` found: the ground height and the body that gives it (undefined: the base floor). */
export interface GroundContact {
  height: number;
  entity: Entity | undefined;
}

/**
 * `groundAt`, also naming the support (ADR 0132): the body whose top is the ground, so that its
 * physical material and its motion are known without another search. Between bodies of the same
 * height (floor tiles, a tile flush with the base floor), the one under (x, z) itself is kept.
 * Writes into `out` (no allocation); the height is the one `groundAt` returns.
 */
export function groundContact(entities: readonly Entity[], locate: Locate, x: number, z: number, radius: number, floor: number, out: GroundContact, barred?: Barred, tall = false): GroundContact {
  let ground = BASE_FLOOR;
  let support: Entity | undefined;
  let centred = false;
  for (const entity of entities) {
    if (!entity.solid && !isSlope(entity)) continue;
    const at = locate(entity);
    const top = surfaceUnder(entity, at, x, z, radius);
    if (top === undefined || top > floor + (barred !== undefined && barred.has(entity) ? 0 : STEP_HEIGHT + extraClimb(entity, tall)) + 1e-9 || top < ground) continue;
    const under = Math.abs(x - at[0]) <= entity.size[0] / 2 && Math.abs(z - at[2]) <= entity.size[2] / 2;
    if (top > ground || !support || (under && !centred)) {
      support = entity;
      centred = under;
    }
    ground = top;
  }
  out.height = ground;
  out.entity = support;
  return out;
}

/**
 * A ramp or stairs whose foot is this far above the robot's floor is on another storey (storeys
 * are 2 m apart at least): neither ground nor an edge to climb for it (Complexe, 2026-12-10: the
 * steps inside a duct upstairs stopped R-01 in a duct of the ground storey under them).
 */
export const OTHER_STOREY = 2;

/**
 * Highest ramp or stairs surface under the footprint: a high edge must be climbed, not crossed sideways. Slopes of a storey above `floor` (when given) are left out;
 * so is an open flight whose underside clears `head` (lot ES-1: R-01 passes under it). Human steps
 * count a riser lower for a `tall` robot (the humanoid climbs them, lot ES-2).
 */
export function rampTop(entities: readonly Entity[], locate: Locate, x: number, z: number, radius: number, floor = Infinity, head = Infinity, tall = false) {
  let top = -Infinity;
  for (const entity of entities) {
    if (!isSlope(entity) && !entity.jacks) continue;
    const at = locate(entity);
    if (at[1] - entity.size[1] / 2 > floor + OTHER_STOREY) continue;
    const surface = surfaceUnder(entity, at, x, z, radius);
    if (surface === undefined) continue;
    if (entity.open && entity.slope && slopeUnderside(entity, at, x, z, radius) >= head) continue;
    // Under a curved belt in the air, between its legs.
    if (entity.shape === 'curve' && at[1] - entity.size[1] / 2 >= head) continue;
    top = Math.max(top, surface - extraClimb(entity, tall));
  }
  return top;
}

/** Unit normal of a leaning deck, written into `out`. */
export function deckNormal({ gx, gz }: Deck, out: Vec3): Vec3 {
  const length = Math.hypot(gx, 1, gz);
  out[0] = -gx / length; out[1] = 1 / length; out[2] = -gz / length;
  return out;
}

/** Unit normal of a curved belt at a point of it, written into `out`. */
export function curveNormal(entity: Entity, at: Vec3, x: number, z: number, out: Vec3): Vec3 {
  const [gx, gz] = curves.belt?.curveLean(entity, at, x, z) ?? [0, 0];
  return deckNormal({ y: 0, gx, gz }, out);
}

/** Unit normal of the ground below the robot centre, for tilting the visual on slopes. */
export function groundNormal(entities: readonly Entity[], locate: Locate, x: number, z: number, floor: number): Vec3 {
  for (const entity of entities) {
    const deck = entity.jacks && decks.get(entity);
    const curved = entity.shape === 'curve';
    if (!deck && !curved && (!isSlope(entity) || !entity.slope)) continue;
    const top = surfaceUnder(entity, locate(entity), x, z, 0);
    if (top === undefined || Math.abs(top - floor) > STEP_HEIGHT) continue;
    if (deck) return deckNormal(deck, [0, 1, 0]);
    if (curved) return curveNormal(entity, locate(entity), x, z, [0, 1, 0]);
    if (!entity.slope) continue;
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

/**
 * Unit normal of one slope (a ramp or stairs), written into `out`: the body under the robot is
 * known from `groundContact`, so the slope is not searched again (ADR 0132).
 */
export function slopeNormal(entity: Entity, out: Vec3): Vec3 {
  const axis = entity.slope?.[1] === 'x' ? 0 : 2;
  const rising = entity.slope?.[0] === '+' ? 1 : -1;
  const run = entity.size[axis];
  const rise = entity.size[1];
  const length = Math.hypot(run, rise);
  out[0] = 0; out[1] = run / length; out[2] = 0;
  out[axis] = -rising * rise / length;
  return out;
}
