import { worldBox } from './collision-bodies';
import { legsOf, withLegs, type P2, type Router } from './floor-line-route';
import type { Entity, Room } from './room';
import { floorLinesOf, type FloorLine } from './route-schema';

/**
 * Avoidance of furniture for floor lines (docs/54 § 6, lot L2), in the Studio only: the game reads
 * the stored `points`. A leg between two anchors becomes the shortest path with the fewest corners
 * on a 10 cm grid, along the axes, round the large furniture and the walls, through the doorways.
 * Pure: entities in, points out, no GPU, no DOM.
 */

/** Grid step (m), cost of a corner (m of length), margin round the anchors (m). */
export const AVOID = { cell: 0.1, turn: 0.5, margin: 2, clearance: 0.05, near: 0.05 } as const;
/** An obstacle stands on the ground (bottom within 5 cm), is taller than 5 cm, covers 0.25 m² at least. */
export const OBSTACLE = { ground: 0.05, height: 0.05, area: 0.25 } as const;
/** Robot ground rules used here (copies of runtime/terrain.ts, kept equal by tests/floor-line-avoid.test.ts). */
export const GROUND = { floor: 0, step: 0.07 } as const;

export interface Rect { readonly minX: number; readonly maxX: number; readonly minZ: number; readonly maxZ: number }
export interface Obstacle extends Rect { readonly id: string; readonly label: string }
/** What a leg avoids and where it may go: obstacles, and the floor (undefined: anywhere). */
export interface Field { readonly obstacles: readonly Obstacle[]; readonly floors: readonly Rect[] | undefined }

const slope = (entity: Entity) => entity.shape === 'ramp' || entity.shape === 'stairs' || entity.shape === 'curve';

/**
 * Ids of the supports of the ground: ramps and stairs, and the solid props without a mechanism low
 * enough to be stepped onto from the floor, a ramp or another step (same rule as the floor lines'
 * relief, `terrainOf`). A line climbs them: they are never obstacles.
 */
export function supportIds(entities: readonly Entity[], { floor, step } = GROUND): Set<string> {
  const slopes = entities.filter(entity => slope(entity) && entity.slope);
  let reach = Math.max(floor, ...slopes.map(entity => entity.position[1] + entity.size[1] / 2)) + step;
  const solids = entities.filter(entity => entity.solid && !entity.mechanism && !entity.structure && !slope(entity))
    .map(entity => ({ entity, top: entity.position[1] + entity.size[1] / 2 }))
    .filter(item => item.top > floor + 1e-6)
    .sort((a, b) => a.top - b.top);
  const ids = new Set(slopes.map(entity => entity.id));
  for (const { entity, top } of solids) {
    if (top > reach + 1e-9) break;
    ids.add(entity.id);
    reach = Math.max(reach, top + step);
  }
  return ids;
}

const footprint = (entity: Entity): Rect => {
  const { position, size } = worldBox(entity);
  return { minX: position[0] - size[0] / 2, maxX: position[0] + size[0] / 2, minZ: position[2] - size[2] / 2, maxZ: position[2] + size[2] / 2 };
};

/**
 * Whether a line goes round this entity: solid and fixed (no mechanism, no round of its own, not
 * carried, not backstage), a wall, a pillar or a prop standing on the ground, taller than 5 cm, with a
 * footprint of 0.25 m² at least, a machine of a production line included (docs/172). Chairs, stools and boxes are not: the line passes under them.
 */
export function isObstacle(entity: Entity, supports: ReadonlySet<string>, floor: number = GROUND.floor) {
  if (!entity.solid || (entity.mechanism && entity.mechanism.type !== 'part-station') || entity.grippable || entity.backstage || entity.route || slope(entity) || supports.has(entity.id)) return false;
  if (entity.structure && entity.structure !== 'wall' && entity.structure !== 'pillar') return false;
  const bottom = entity.position[1] - entity.size[1] / 2;
  if (bottom > floor + OBSTACLE.ground || entity.size[1] <= OBSTACLE.height) return false;
  const rect = footprint(entity);
  return (rect.maxX - rect.minX) * (rect.maxZ - rect.minZ) >= OBSTACLE.area - 1e-9;
}

/**
 * The ground an obstacle covers. A structure made of several pieces (the skirting of a whole room)
 * covers its pieces only: its box is the room itself, which every line would cross.
 */
function covered(entity: Entity): Rect[] {
  const whole = footprint(entity);
  if (!entity.structure || !entity.colliders?.length) return [whole];
  const [width, depth] = [whole.maxX - whole.minX, whole.maxZ - whole.minZ];
  const bottom = entity.position[1] - entity.size[1] / 2;
  return entity.colliders.filter(({ min }) => bottom + min[1] * entity.size[1] <= GROUND.floor + OBSTACLE.ground)
    .map(({ min, max }) => ({ minX: whole.minX + min[0] * width, maxX: whole.minX + max[0] * width, minZ: whole.minZ + min[2] * depth, maxZ: whole.minZ + max[2] * depth }));
}

/** The field of a room: its obstacles, and its floors (the plan's, ramps, stairs and steps). */
export function fieldOf(entities: readonly Entity[]): Field {
  const supports = supportIds(entities);
  const obstacles = entities.filter(entity => isObstacle(entity, supports)).flatMap(entity => covered(entity).map(rect => ({ id: entity.id, label: entity.label, ...rect })));
  const floors = entities.filter(entity => entity.structure === 'floor' || supports.has(entity.id)).map(footprint);
  return { obstacles, floors: entities.some(entity => entity.structure === 'floor') ? floors : undefined };
}

const within = (rect: Rect, [x, z]: P2, grow = 0) => x > rect.minX - grow && x < rect.maxX + grow && z > rect.minZ - grow && z < rect.maxZ + grow;

/**
 * Where an anchor clicked at `point` goes: there when it is clear, else the nearest clear point
 * within 20 cm (just outside the obstacle and its clearance), else nowhere (with the obstacle).
 */
export function clearAnchor(field: Field, point: P2, width: number): { point?: P2; obstacle?: Obstacle } {
  const grow = width / 2 + AVOID.clearance;
  const hit = field.obstacles.find(item => within(item, point, grow));
  if (!hit) return { point };
  const [x, z] = point;
  const g = grow + 0.005;
  const candidates: P2[] = [[hit.minX - g, z], [hit.maxX + g, z], [x, hit.minZ - g], [x, hit.maxZ + g]];
  const best = candidates
    .filter(candidate => !field.obstacles.some(item => within(item, candidate, grow)))
    .map(candidate => ({ candidate, distance: Math.hypot(candidate[0] - x, candidate[1] - z) }))
    .sort((a, b) => a.distance - b.distance)[0];
  const inside = field.obstacles.find(item => within(item, point));
  if (best && best.distance <= 0.2 + grow) return { point: [Math.round(best.candidate[0] * 1000) / 1000, Math.round(best.candidate[1] * 1000) / 1000], obstacle: inside };
  return { obstacle: inside ?? hit };
}

/** Grid lines along one axis: every 10 cm from `a`, plus `b`, within [min, max]. */
function axisLines(min: number, max: number, a: number, b: number) {
  const lines: number[] = [];
  for (let v = a - Math.floor((a - min) / AVOID.cell) * AVOID.cell; v <= max + 1e-9; v += AVOID.cell) lines.push(Math.round(v * 1e4) / 1e4);
  if (!lines.some(v => Math.abs(v - a) < 1e-6)) lines.push(a);
  // `b` between two lattice lines closer than 1 cm to one of them: it replaces it.
  const near = lines.findIndex(v => Math.abs(v - b) < 0.01 && Math.abs(v - a) > 1e-6);
  if (near >= 0) lines[near] = b;
  else if (!lines.some(v => Math.abs(v - b) < 1e-6)) lines.push(b);
  return lines.sort((p, q) => p - q);
}

/** Index range of the lines strictly inside (lo, hi). */
function range(lines: readonly number[], lo: number, hi: number): [number, number] {
  let start = 0;
  while (start < lines.length && lines[start]! <= lo + 1e-9) start++;
  let end = lines.length - 1;
  while (end >= 0 && lines[end]! >= hi - 1e-9) end--;
  return [start, end];
}

/** A binary heap of state indices by cost. */
class Heap {
  private readonly items: number[] = [];
  private readonly keys: number[] = [];
  get size() { return this.items.length; }
  push(item: number, key: number) {
    const { items, keys } = this;
    let i = items.length;
    items.push(item);
    keys.push(key);
    while (i > 0) {
      const parent = (i - 1) >> 1;
      if (keys[parent]! <= key) break;
      items[i] = items[parent]!;
      keys[i] = keys[parent]!;
      i = parent;
    }
    items[i] = item;
    keys[i] = key;
  }
  pop(): number {
    const { items, keys } = this;
    const top = items[0]!;
    const item = items.pop()!;
    const key = keys.pop()!;
    if (items.length) {
      let i = 0;
      for (;;) {
        const left = 2 * i + 1;
        if (left >= items.length) break;
        const right = left + 1;
        const child = right < items.length && keys[right]! < keys[left]! ? right : left;
        if (keys[child]! >= key) break;
        items[i] = items[child]!;
        keys[i] = keys[child]!;
        i = child;
      }
      items[i] = item;
      keys[i] = key;
    }
    return top;
  }
}

const DX = [1, -1, 0, 0];
const DZ = [0, 0, 1, -1];

/** A* on the grid of one area; undefined when no path. */
function search(field: Field, from: P2, to: P2, grow: number, area: Rect, first?: 'x' | 'z'): P2[] | undefined {
  const xs = axisLines(area.minX, area.maxX, from[0], to[0]);
  const zs = axisLines(area.minZ, area.maxZ, from[1], to[1]);
  const nx = xs.length;
  const nz = zs.length;
  const count = nx * nz;
  // 0: free, 1: blocked; `near`: within a cell of an obstacle (a small extra cost).
  const blocked = new Uint8Array(count);
  const near = new Uint8Array(count);
  if (field.floors) {
    blocked.fill(1);
    for (const floor of field.floors) {
      const [i0, i1] = range(xs, floor.minX - 1e-6, floor.maxX + 1e-6);
      const [j0, j1] = range(zs, floor.minZ - 1e-6, floor.maxZ + 1e-6);
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) blocked[j * nx + i] = 0;
    }
  }
  for (const item of field.obstacles) {
    const [i0, i1] = range(xs, item.minX - grow, item.maxX + grow);
    const [j0, j1] = range(zs, item.minZ - grow, item.maxZ + grow);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) blocked[j * nx + i] = 1;
    const [n0, n1] = range(xs, item.minX - grow - AVOID.cell, item.maxX + grow + AVOID.cell);
    const [m0, m1] = range(zs, item.minZ - grow - AVOID.cell, item.maxZ + grow + AVOID.cell);
    for (let j = m0; j <= m1; j++) for (let i = n0; i <= n1; i++) near[j * nx + i] = 1;
  }
  const index = (lines: readonly number[], v: number) => lines.findIndex(line => Math.abs(line - v) < 1e-6);
  const start = index(zs, from[1]) * nx + index(xs, from[0]);
  const goal = index(zs, to[1]) * nx + index(xs, to[0]);
  if (start < 0 || goal < 0) return undefined;
  // The anchors themselves are always reachable (one may sit by a moved obstacle).
  blocked[start] = 0;
  blocked[goal] = 0;
  const gx = to[0];
  const gz = to[1];
  const states = count * 4;
  const cost = new Float64Array(states).fill(Infinity);
  const came = new Int32Array(states).fill(-1);
  const heap = new Heap();
  const estimate = (node: number) => {
    const dx = Math.abs(xs[node % nx]! - gx);
    const dz = Math.abs(zs[Math.floor(node / nx)]! - gz);
    return dx + dz + (dx > 1e-6 && dz > 1e-6 ? AVOID.turn : 0);
  };
  const step = (node: number, dir: number) => {
    const i = node % nx + DX[dir]!;
    const j = Math.floor(node / nx) + DZ[dir]!;
    if (i < 0 || j < 0 || i >= nx || j >= nz) return -1;
    const next = j * nx + i;
    return blocked[next] ? -1 : next;
  };
  const length = (a: number, b: number) => Math.abs(xs[a % nx]! - xs[b % nx]!) + Math.abs(zs[Math.floor(a / nx)]! - zs[Math.floor(b / nx)]!);
  // First moves: free along the axis the line arrives on, a corner across it.
  for (let dir = 0; dir < 4; dir++) {
    const next = step(start, dir);
    if (next < 0) continue;
    const turn = first && (first === 'x') !== (dir < 2) ? AVOID.turn : 0;
    const g = length(start, next) + turn + (near[next] ? AVOID.near : 0);
    const state = next * 4 + dir;
    if (g < cost[state]!) {
      cost[state] = g;
      came[state] = -2 - start;
      heap.push(state, g + estimate(next));
    }
  }
  let found = -1;
  while (heap.size) {
    const state = heap.pop();
    const node = state >> 2;
    const dir = state & 3;
    if (node === goal) {
      found = state;
      break;
    }
    const base = cost[state]!;
    for (let next = 0; next < 4; next++) {
      // No U-turn.
      if ((next ^ 1) === dir) continue;
      const to2 = step(node, next);
      if (to2 < 0) continue;
      const g = base + length(node, to2) + (next !== dir ? AVOID.turn : 0) + (near[to2] ? AVOID.near : 0);
      const target = to2 * 4 + next;
      if (g < cost[target]! - 1e-9) {
        cost[target] = g;
        came[target] = state;
        heap.push(target, g + estimate(to2));
      }
    }
  }
  if (found < 0) return undefined;
  // Back from the goal: keep the corners and the goal.
  const nodes: number[] = [];
  const dirs: number[] = [];
  for (let state = found; state >= 0; state = came[state]!) {
    nodes.push(state >> 2);
    dirs.push(state & 3);
  }
  nodes.reverse();
  dirs.reverse();
  const points: P2[] = [];
  for (let k = 0; k < nodes.length; k++) {
    const corner = k + 1 < nodes.length && dirs[k + 1] !== dirs[k];
    if (corner || k === nodes.length - 1) points.push([xs[nodes[k]! % nx]!, zs[Math.floor(nodes[k]! / nx)]!]);
  }
  points[points.length - 1] = to;
  return points;
}

/** The rectangle round two points, grown by `margin`, within `limit` if given. */
function areaOf(from: P2, to: P2, margin: number, limit?: Rect): Rect {
  const rect = { minX: Math.min(from[0], to[0]) - margin, maxX: Math.max(from[0], to[0]) + margin, minZ: Math.min(from[1], to[1]) - margin, maxZ: Math.max(from[1], to[1]) + margin };
  if (!limit) return rect;
  return { minX: Math.max(rect.minX, Math.min(limit.minX, from[0], to[0])), maxX: Math.min(rect.maxX, Math.max(limit.maxX, from[0], to[0])), minZ: Math.max(rect.minZ, Math.min(limit.minZ, from[1], to[1])), maxZ: Math.min(rect.maxZ, Math.max(limit.maxZ, from[1], to[1])) };
}

const bounds = (rects: readonly Rect[]): Rect | undefined => (rects.length ? {
  minX: Math.min(...rects.map(rect => rect.minX)), maxX: Math.max(...rects.map(rect => rect.maxX)),
  minZ: Math.min(...rects.map(rect => rect.minZ)), maxZ: Math.max(...rects.map(rect => rect.maxZ)),
} : undefined);

/**
 * The avoiding path of a leg (the points after `from`, ending at `to`): first within the
 * rectangle of the anchors grown by 2 m, then within the whole level; undefined when there is no
 * passage `width` wide (the caller keeps an L or a straight leg and says so).
 */
export function avoidLeg(field: Field, from: P2, to: P2, width: number, first?: 'x' | 'z'): P2[] | undefined {
  const grow = width / 2 + AVOID.clearance;
  const level = field.floors ? bounds(field.floors) : undefined;
  return search(field, from, to, grow, areaOf(from, to, AVOID.margin, level), first)
    ?? (level ? search(field, from, to, grow, areaOf(from, to, Infinity, level), first) : undefined);
}

/** A router for `withLegs`: avoiding legs of this width, `failed` counting the legs with no passage. */
export function avoidRouter(field: Field, width: number): Router & { failed: number } {
  const router = Object.assign((from: P2, to: P2, first?: 'x' | 'z') => {
    const path = avoidLeg(field, from, to, width, first);
    if (!path) router.failed++;
    return path;
  }, { failed: 0 });
  return router;
}

/**
 * Whether the middle of a line goes under a rectangle (a band that only brushes the foot of a
 * wall or of a cupboard is not under it).
 */
function crosses(points: readonly P2[], box: Rect) {
  for (let i = 1; i < points.length; i++) {
    const [ax, az] = points[i - 1]!;
    const [bx, bz] = points[i]!;
    // Liang–Barsky clipping of the segment against the grown box.
    let t0 = 0;
    let t1 = 1;
    const dx = bx - ax;
    const dz = bz - az;
    let hit = true;
    for (const [p, q] of [[-dx, ax - box.minX], [dx, box.maxX - ax], [-dz, az - box.minZ], [dz, box.maxZ - az]] as const) {
      if (Math.abs(p) < 1e-12) {
        if (q <= 0) hit = false;
      } else {
        const r = q / p;
        if (p < 0) t0 = Math.max(t0, r);
        else t1 = Math.min(t1, r);
      }
    }
    if (hit && t1 - t0 > 1e-6) return true;
  }
  return false;
}

/** Lines that pass under an obstacle: one entry per line and obstacle (the level checks warn). */
export function routeCrossings(room: Pick<Room, 'entities' | 'routes'>): { route: FloorLine; obstacle: Obstacle }[] {
  const lines = floorLinesOf(room.routes);
  if (!lines.length) return [];
  const field = fieldOf(room.entities);
  return lines.flatMap(route => {
    // An obstacle in several pieces is told once.
    const met = new Map(field.obstacles.filter(item => crosses(route.points, item)).map(item => [item.id, item]));
    return [...met.values()].map(obstacle => ({ route, obstacle }));
  });
}

const changedRects = (previous: readonly Entity[], next: readonly Entity[]) => {
  const before = new Map(previous.map(entity => [entity.id, entity]));
  const after = new Map(next.map(entity => [entity.id, entity]));
  const rects: Rect[] = [];
  for (const [id, entity] of after) {
    const old = before.get(id);
    if (old && JSON.stringify(old) === JSON.stringify(entity)) continue;
    rects.push(footprint(entity));
    if (old) rects.push(footprint(old));
  }
  for (const [id, entity] of before) if (!after.has(id)) rects.push(footprint(entity));
  return rects;
};

const overlap = (a: Rect, b: Rect) => a.minX < b.maxX && b.minX < a.maxX && a.minZ < b.maxZ && b.minZ < a.maxZ;

/**
 * After a change of the room's objects (moved, turned, resized, added, removed): its avoiding
 * lines whose legs could meet the changed objects are computed again, in the same change (docs/54
 * § 6.4). Straight legs never change. A leg with no passage any more keeps its path (the level
 * checks then warn that the line passes under the object). Returns `next` itself when nothing changed.
 */
export function reroute(previous: Pick<Room, 'entities'>, next: Room): Room {
  const lines = new Map(floorLinesOf(next.routes).filter(line => line.avoid).map(line => [line.id, line]));
  if (!next.routes || !lines.size || previous.entities === next.entities) return next;
  const changed = changedRects(previous.entities, next.entities);
  if (!changed.length) return next;
  const field = fieldOf(next.entities);
  let touched = false;
  const routes = next.routes.map(raw => {
    const route = lines.get(raw.id);
    if (!route) return raw;
    const legs = legsOf(route);
    // Where its legs may go: round its anchors and its current points, grown by the search margin.
    const all = bounds([...legs.anchors, ...route.points].map(([x, z]) => ({ minX: x, maxX: x, minZ: z, maxZ: z })))!;
    const reach = { minX: all.minX - AVOID.margin, maxX: all.maxX + AVOID.margin, minZ: all.minZ - AVOID.margin, maxZ: all.maxZ + AVOID.margin };
    if (!changed.some(rect => overlap(rect, reach))) return raw;
    const router = avoidRouter(field, route.width);
    // A leg with no passage keeps its current path: computed again, it would only go straight.
    const keep = (from: P2, to: P2, first?: 'x' | 'z') => router(from, to, first) ?? pathBetween(route, from, to);
    const rerouted = withLegs(route, legs, keep);
    if (JSON.stringify(rerouted.points) === JSON.stringify(route.points)) return raw;
    touched = true;
    return rerouted;
  });
  return touched ? { ...next, routes } : next;
}

/** The current points of a route after `from` up to `to` (two of its anchors, in order). */
function pathBetween(route: Pick<FloorLine, 'points'>, from: P2, to: P2): P2[] | undefined {
  const same = (a: P2, b: P2) => Math.hypot(a[0] - b[0], a[1] - b[1]) < 0.02;
  const start = route.points.findIndex(point => same(point, from));
  if (start < 0) return undefined;
  const end = route.points.findIndex((point, i) => i > start && same(point, to));
  return end < 0 ? undefined : route.points.slice(start + 1, end + 1);
}
