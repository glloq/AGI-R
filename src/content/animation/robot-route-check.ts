import { playedReactions } from '../reaction-blocks';
import { walkSteps, type Reaction, type Step } from '../reactions';
import type { AnimationTrack, Animations, RobotAction } from './schema';

type RobotTrack = Extract<AnimationTrack, { type: 'robot' }>;

/**
 * « Trajet barré » (docs/39 § 10.3 and § 10.5, remark `route-blocked`): in the game an « Aller à »
 * turns R-01 towards its destination and drives straight there (runtime/animation/engine.ts,
 * `robotGoal`). A solid object across that line stops it until the action's patience runs out.
 * This reads the route of a robot track on the floor of the start, with the robot's footprint,
 * against the room's fixed solids, as the world's collision does (`World.hits`): a box the robot
 * cannot step onto, between its feet and its head. Pure: numbers in, no DOM, no runtime.
 */

/** The robot's body, as the editor gives it (runtime/robot.ts and runtime/terrain.ts). */
export interface RouteBody {
  readonly radius: number;
  readonly height: number;
  /** Highest ledge climbed without a jump. */
  readonly step: number;
}

export interface SolidLike {
  readonly id: string;
  readonly label: string;
  readonly position: readonly number[];
  readonly size: readonly number[];
  readonly solid: boolean;
  readonly shape?: string | undefined;
  readonly mechanism?: { readonly type: string } | undefined;
  readonly mesh?: { readonly robot?: boolean | undefined } | undefined;
}

export interface RouteBlock {
  /** The « Aller à » that does not get through (its index in the track). */
  readonly index: number;
  readonly t: number;
  readonly entity: string;
  readonly label: string;
  /** Where on the floor the robot touches the object first (x, z). */
  readonly at: readonly [number, number];
  /** The destination itself is inside the object (not the object chosen as the destination). */
  readonly inside: boolean;
}

/** An « Aller à » written onto an object's place (« Objet sélectionné »), as advice.ts reads it. */
const ON_OBJECT = 0.006;
/**
 * The game takes a destination as reached within 0.1 m (`robotGoal`): an object met closer to it
 * than this does not stop the robot. A little less, to stay on the safe side.
 */
export const ARRIVED = 0.09;
/** Clearance kept from a corner when going round an object. */
export const DETOUR_MARGIN = 0.08;

/**
 * Objects that block a route: solid, a plain box (a ramp is walked, stairs are climbed), seen by
 * the robot, between a step and the robot's head above the start floor, and still: no mechanism
 * (doors open, blocks are pushed, lifts move) and moved by no animation or reaction.
 */
export function routeObstacles(entities: readonly SolidLike[], floor: number, body: RouteBody, moving: ReadonlySet<string>): SolidLike[] {
  return entities.filter(entity => entity.solid && !entity.shape && !entity.mechanism && entity.mesh?.robot !== false && !moving.has(entity.id)
    && entity.position[1]! - entity.size[1]! / 2 < floor + body.height
    && entity.position[1]! + entity.size[1]! / 2 > floor + body.step + 1e-9);
}

/** Objects some animation or reaction moves, turns, scales or hides: their place is not fixed. */
export function movingEntities(animations: Animations | undefined, reactionTargets: Iterable<string> = []): Set<string> {
  const moving = new Set<string>(reactionTargets);
  const moves = new Set(['motion.offset', 'transform.rotation', 'transform.scale', 'visible']);
  for (const clip of animations?.clips ?? []) {
    for (const track of clip.tracks) if ((track.type === 'keys' || track.type === 'behaviour') && moves.has(track.property)) for (const id of track.targets) moving.add(id);
  }
  return moving;
}

/** The objects the reactions move (any mouvement or behaviour played on an object). */
export function reactionTargets(reactions: readonly { readonly do: readonly Step[] }[] | undefined): string[] {
  const targets: string[] = [];
  for (const reaction of playedReactions((reactions ?? []) as readonly Reaction[]).reactions) {
    for (const { step } of walkSteps(reaction.do)) if (step.do === 'animate' || step.do === 'behave' || step.do === 'motion') targets.push(step.entity);
  }
  return targets;
}

/** The fixed solids of a room a route of R-01 may cross, on the floor of its start. */
export function roomObstacles(room: { readonly spawn: readonly number[]; readonly entities: readonly SolidLike[]; readonly animations?: Animations | undefined; readonly reactions?: readonly { readonly do: readonly Step[] }[] | undefined }, body: RouteBody): SolidLike[] {
  return routeObstacles(room.entities, room.spawn[1]!, body, movingEntities(room.animations, reactionTargets(room.reactions)));
}

/** Entry of the segment a→b into the box (x, z half-sizes grown by `grow`), as a fraction, or undefined. */
function entry(a: readonly [number, number], b: readonly [number, number], box: SolidLike, grow: number): number | undefined {
  let t0 = 0;
  let t1 = 1;
  for (const [axis, from, to] of [[0, a[0], b[0]], [2, a[1], b[1]]] as const) {
    const low = box.position[axis]! - box.size[axis]! / 2 - grow;
    const high = box.position[axis]! + box.size[axis]! / 2 + grow;
    const d = to - from;
    if (Math.abs(d) < 1e-12) {
      if (from <= low || from >= high) return undefined;
      continue;
    }
    let near = (low - from) / d;
    let far = (high - from) / d;
    if (near > far) [near, far] = [far, near];
    t0 = Math.max(t0, near);
    t1 = Math.min(t1, far);
    if (t0 >= t1) return undefined;
  }
  return t0;
}

const insideBox = (point: readonly [number, number], box: SolidLike, grow: number) =>
  Math.abs(point[0] - box.position[0]!) < box.size[0]! / 2 + grow && Math.abs(point[1] - box.position[2]!) < box.size[2]! / 2 + grow;

/**
 * The fixed solid R-01 would stand in at `at` (its body overlapping it by more than the arrival
 * margin), or undefined: a supposed start placed there cannot be (docs/39 § 10.3).
 */
export function standsIn(at: readonly [number, number], obstacles: readonly SolidLike[], radius: number): SolidLike | undefined {
  return obstacles.find(box => insideBox(at, box, radius - ARRIVED));
}

/** The object chosen as a destination (« Objet sélectionné » writes its place). */
const chosen = (to: readonly [number, number], box: SolidLike) => Math.abs(box.position[0]! - to[0]) <= ON_OBJECT && Math.abs(box.position[2]! - to[1]) <= ON_OBJECT;

/**
 * The first object across one leg, from `from` to `to`, or undefined. An object the robot already
 * stands against at `from` does not count (it backs away from it as it turns), nor the object
 * chosen as the destination (the robot stops against it).
 */
export function legBlock(from: readonly [number, number], to: readonly [number, number], obstacles: readonly SolidLike[], radius: number): { entity: SolidLike; at: readonly [number, number]; inside: boolean } | undefined {
  let best: { entity: SolidLike; at: readonly [number, number]; inside: boolean; t: number } | undefined;
  const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
  for (const box of obstacles) {
    if (insideBox(from, box, radius) || chosen(to, box)) continue;
    const t = entry(from, to, box, radius);
    if (t === undefined || (best && best.t <= t)) continue;
    // Met within the arrival distance: the robot has arrived first.
    if ((1 - t) * length <= ARRIVED) continue;
    best = { entity: box, at: [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t], inside: insideBox(to, box, radius - ARRIVED), t };
  }
  return best && { entity: best.entity, at: best.at, inside: best.inside };
}

/** Each « Aller à » of the track (in time order) whose straight line meets a fixed solid. */
export function routeBlocks(start: readonly number[], track: RobotTrack, obstacles: readonly SolidLike[], body: RouteBody): RouteBlock[] {
  const blocks: RouteBlock[] = [];
  let here: readonly [number, number] = [start[0]!, start[2]!];
  for (const [action, index] of track.actions.map((item, at) => [item, at] as const).sort(([a], [b]) => a.t - b.t)) {
    if (action.do !== 'goto') continue;
    const block = legBlock(here, action.to, obstacles, body.radius);
    if (block) blocks.push({ index, t: action.t, entity: block.entity.id, label: block.entity.label, at: block.at, inside: block.inside });
    here = action.to;
  }
  return blocks;
}

/** Floor grid of the detour search (m), and how far round the two ends it looks. */
const CELL = 0.1;
const AROUND = 3;
/** Most cells searched (the grid grows coarser past it). */
const MAX_CELLS = 90_000;
/** Most passing points a detour may add. */
export const DETOUR_POINTS = 4;

/**
 * A way round the fixed solids from `from` to `to` (both on the floor, x and z), as passing points
 * between them, or undefined when there is none near: A* on a floor grid (8 neighbours, no corner
 * cut), the solids grown by the robot's radius and a margin, then shortened to the fewest straight
 * legs that `legBlock` finds clear. The grid covers the two ends and every solid near them.
 */
export function findDetour(from: readonly [number, number], to: readonly [number, number], obstacles: readonly SolidLike[], radius: number): [number, number][] | undefined {
  const grow = radius + DETOUR_MARGIN;
  const low = [Math.min(from[0], to[0]) - AROUND, Math.min(from[1], to[1]) - AROUND];
  const high = [Math.max(from[0], to[0]) + AROUND, Math.max(from[1], to[1]) + AROUND];
  let cell = CELL;
  while (((high[0]! - low[0]!) / cell) * ((high[1]! - low[1]!) / cell) > MAX_CELLS) cell *= 1.5;
  const columns = Math.ceil((high[0]! - low[0]!) / cell) + 1;
  const rows = Math.ceil((high[1]! - low[1]!) / cell) + 1;
  const near = obstacles.filter(box => box.position[0]! + box.size[0]! / 2 + grow > low[0]! && box.position[0]! - box.size[0]! / 2 - grow < high[0]!
    && box.position[2]! + box.size[2]! / 2 + grow > low[1]! && box.position[2]! - box.size[2]! / 2 - grow < high[1]!);
  const blocked = new Uint8Array(columns * rows);
  for (const box of near) {
    // The cells whose centre is in the grown box (the margin is the safety, not the rounding).
    const x0 = Math.max(0, Math.ceil((box.position[0]! - box.size[0]! / 2 - grow - low[0]!) / cell - 1e-9));
    const x1 = Math.min(columns - 1, Math.floor((box.position[0]! + box.size[0]! / 2 + grow - low[0]!) / cell + 1e-9));
    const z0 = Math.max(0, Math.ceil((box.position[2]! - box.size[2]! / 2 - grow - low[1]!) / cell - 1e-9));
    const z1 = Math.min(rows - 1, Math.floor((box.position[2]! + box.size[2]! / 2 + grow - low[1]!) / cell + 1e-9));
    for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) blocked[z * columns + x] = 1;
  }
  const index = (point: readonly [number, number]) => Math.round((point[1] - low[1]!) / cell) * columns + Math.round((point[0] - low[0]!) / cell);
  const start = index(from);
  const goal = index(to);
  // The robot may stand against a solid at the start (it backs away as it turns), and stop close
  // to one at the goal (the margin is for the way between): the cells round both ends are free.
  // The goal itself must leave the robot room.
  if (near.some(box => insideBox(to, box, radius - ARRIVED))) return undefined;
  const free = Math.ceil((grow + cell) / cell);
  for (const end of [start, goal]) {
    for (let dz = -free; dz <= free; dz++) {
      for (let dx = -free; dx <= free; dx++) {
        const x = (end % columns) + dx;
        const z = Math.floor(end / columns) + dz;
        const centre = [low[0]! + x * cell, low[1]! + z * cell] as const;
        if (x >= 0 && z >= 0 && x < columns && z < rows && Math.hypot(dx, dz) * cell <= grow + cell && (end === start || !near.some(box => insideBox(centre, box, radius - ARRIVED)))) blocked[z * columns + x] = 0;
      }
    }
  }
  const cost = new Float64Array(columns * rows).fill(Infinity);
  const came = new Int32Array(columns * rows).fill(-1);
  const heap: number[] = [];
  const score = new Float64Array(columns * rows);
  const estimate = (at: number) => {
    const dx = Math.abs((at % columns) - (goal % columns));
    const dz = Math.abs(Math.floor(at / columns) - Math.floor(goal / columns));
    return (Math.max(dx, dz) + (Math.SQRT2 - 1) * Math.min(dx, dz)) * cell;
  };
  const push = (at: number) => {
    heap.push(at);
    for (let child = heap.length - 1; child > 0;) {
      const parent = (child - 1) >> 1;
      if (score[heap[parent]!]! <= score[at]!) break;
      heap[child] = heap[parent]!;
      heap[parent] = at;
      child = parent;
    }
  };
  const pop = () => {
    const top = heap[0]!;
    const last = heap.pop()!;
    if (heap.length) {
      heap[0] = last;
      for (let parent = 0; ;) {
        const left = parent * 2 + 1;
        if (left >= heap.length) break;
        const right = left + 1;
        const child = right < heap.length && score[heap[right]!]! < score[heap[left]!]! ? right : left;
        if (score[heap[child]!]! >= score[heap[parent]!]!) break;
        [heap[child], heap[parent]] = [heap[parent]!, heap[child]!];
        parent = child;
      }
    }
    return top;
  };
  cost[start] = 0;
  score[start] = estimate(start);
  push(start);
  const done = new Uint8Array(columns * rows);
  while (heap.length) {
    const at = pop();
    if (done[at]) continue;
    done[at] = 1;
    if (at === goal) break;
    const x = at % columns;
    const z = Math.floor(at / columns);
    for (let dz = -1; dz <= 1; dz++) {
      for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dz) continue;
        const nx = x + dx;
        const nz = z + dz;
        if (nx < 0 || nz < 0 || nx >= columns || nz >= rows) continue;
        const next = nz * columns + nx;
        // No cutting a corner between two blocked cells.
        if (blocked[next] || (dx && dz && (blocked[z * columns + nx] || blocked[nz * columns + x]))) continue;
        const step = cost[at]! + (dx && dz ? Math.SQRT2 : 1) * cell;
        if (step >= cost[next]!) continue;
        cost[next] = step;
        came[next] = at;
        score[next] = step + estimate(next);
        push(next);
      }
    }
  }
  if (!done[goal]) return undefined;
  const cells: [number, number][] = [];
  for (let at = goal; at !== -1; at = came[at]!) cells.push([low[0]! + (at % columns) * cell, low[1]! + Math.floor(at / columns) * cell]);
  cells.reverse();
  cells[0] = [from[0], from[1]];
  cells[cells.length - 1] = [to[0], to[1]];
  // Fewest straight legs: from each point, the furthest point of the path in clear sight.
  const points: [number, number][] = [];
  let here: readonly [number, number] = from;
  let at = 0;
  while (at < cells.length - 1) {
    let next = cells.length - 1;
    while (next > at + 1 && legBlock(here, cells[next]!, near, radius)) next--;
    if (next === cells.length - 1) break;
    const point: [number, number] = [Math.round(cells[next]![0] * 100) / 100, Math.round(cells[next]![1] * 100) / 100];
    if (legBlock(here, point, near, radius)) return undefined;
    points.push(point);
    here = point;
    at = next;
  }
  return legBlock(here, to, near, radius) ? undefined : points;
}

/**
 * « Contourner » (remark `route-blocked`): R-01 drives round what is in the way by a few passing
 * « Aller à » (`findDetour`), placed evenly in time between the action before and the blocked one.
 * Refused, with a reason, when the destination is inside an object, when no way round is found
 * near, when the way needs more than four passing points, when there is no time before the
 * action, or when the track would be too long.
 */
export function detourBefore(start: readonly number[], track: RobotTrack, index: number, obstacles: readonly SolidLike[], body: RouteBody, limit: number): RobotTrack | string {
  const action = track.actions[index];
  if (action?.do !== 'goto') return 'Cette action n’est pas « Aller à ».';
  // Where the robot is when this action comes: the last destination before it, or the start.
  const earlier = track.actions.filter(other => other.t < action.t - 1e-9);
  const before = earlier.filter((other): other is Extract<RobotAction, { do: 'goto' }> => other.do === 'goto').sort((a, b) => a.t - b.t).at(-1);
  const from: readonly [number, number] = before ? before.to : [start[0]!, start[2]!];
  const block = legBlock(from, action.to, obstacles, body.radius);
  if (!block) return 'Ce trajet est déjà libre.';
  if (block.inside) return `La destination est dans « ${block.entity.label} » : déplacez-la hors de l’objet.`;
  const way = findDetour(from, action.to, obstacles, body.radius);
  if (!way) return `Pas de passage trouvé autour de « ${block.entity.label} » : déplacez la destination.`;
  if (way.length > DETOUR_POINTS) return `Le détour autour de « ${block.entity.label} » demanderait ${way.length} passages : posez des destinations à la main.`;
  if (track.actions.length + way.length > limit) return `Une piste « Robot » a au plus ${limit} actions.`;
  const previous = earlier.length ? Math.max(...earlier.map(other => other.t)) : 0;
  const times = way.map((_, at) => Math.round((previous + (action.t - previous) * (at + 1) / (way.length + 1)) * 1000) / 1000);
  if (action.t - times.at(-1)! < 0.002 || times[0]! - previous < (earlier.length ? 0.002 : 0) || new Set(times).size < times.length) return '« Aller à » n’a pas de place avant lui : décalez-le d’abord un peu plus tard.';
  const detour = way.map((to, at): RobotAction => ({ t: times[at]!, do: 'goto', to, timeout: 12, otherwise: 'continue' }));
  return { ...track, actions: [...track.actions, ...detour].sort((a, b) => a.t - b.t) };
}
