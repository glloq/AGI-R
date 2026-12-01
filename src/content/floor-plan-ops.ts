import { checkFloorPlan, OPENING_DEFAULTS, planSegments, roomAt, type OpeningKind, type Segment } from './floor-plan';
import { floorPlanSchema, type FloorPlan, type FloorPlanInput } from './room';

/**
 * Gestures of the plan editor (docs/24, § 3), pure. The pen does not ask what to build: where a
 * stroke starts and ends decides it — a room in the void, a room against a wall, a partition
 * across a room, an opening on a wall. The hand moves (floor-plan.ts) and deletes (here).
 */

type PlanRoom = FloorPlan['rooms'][number];
type Point = readonly [number, number];
type Rect = { readonly x: number; readonly z: number; readonly width: number; readonly depth: number };

const EPS = 1e-6;
const round = (value: number) => Math.round(value * 1000) / 1000;
const snap = (value: number, step: number) => (step > 0 ? round(Math.round(value / step) * step) : round(value));

export interface StrokeOptions {
  /** Grid step (m; 0 = free). */
  readonly step: number;
  /** Distance to a wall that still counts as « on the wall » (m; from a few pixels on screen). */
  readonly reach: number;
  /** Below this length a stroke is a click (m). */
  readonly click: number;
  /** Kind and width of the openings the pen makes. */
  readonly opening: OpeningKind;
  readonly width: number;
  /** Finishes and theme of a new room (the chosen room, or the last one). */
  readonly model?: PlanRoom;
}

/** What a stroke of the pen does, with the plan it gives (valid) or why it cannot (invalid). */
export type Stroke =
  | { readonly kind: 'room'; readonly rect: Rect; readonly plan: FloorPlan; readonly id: string }
  | { readonly kind: 'partition'; readonly room: string; readonly axis: 'x' | 'z'; readonly at: number; readonly plan: FloorPlan; readonly id: string }
  | { readonly kind: 'opening'; readonly segment: { axis: 'x' | 'z'; line: number; from: number; to: number }; readonly plan: FloorPlan; readonly id: string }
  | { readonly kind: 'invalid'; readonly reason: string; readonly rect?: Rect; readonly segment?: { axis: 'x' | 'z'; line: number; from: number; to: number } }
  | { readonly kind: 'none' };

/** The first id `prefix-n` not used yet. */
export function nextId(prefix: string, used: readonly { id: string }[]) {
  let n = used.length + 1;
  while (used.some(item => item.id === `${prefix}-${n}`)) n++;
  return `${prefix}-${n}`;
}

/** The piece of wall (or opening) under a ground point, within `reach` of its line. */
export function segmentAt(plan: FloorPlan, [x, z]: Point, reach: number): Segment | undefined {
  let best: { segment: Segment; distance: number } | undefined;
  for (const segment of planSegments(plan)) {
    const across = segment.axis === 'x' ? z : x;
    const along = segment.axis === 'x' ? x : z;
    const distance = Math.abs(across - segment.line);
    if (distance <= reach && along >= segment.from - EPS && along <= segment.to + EPS && (!best || distance < best.distance)) best = { segment, distance };
  }
  return best?.segment;
}

/** The first problem of a candidate plan, or undefined when it is valid. */
function problemOf(plan: FloorPlan) {
  return checkFloorPlan(plan)[0];
}

function opening(plan: FloorPlan, segment: Segment, centre: number, width: number, kind: OpeningKind): Stroke {
  const shown = { axis: segment.axis, line: segment.line, from: centre - width / 2, to: centre + width / 2 };
  if (!segment.before || !segment.after) return { kind: 'invalid', reason: 'Une ouverture relie deux pièces : ce mur donne sur l’extérieur.', segment: shown };
  const id = nextId('porte', plan.doors);
  const height = kind === 'arch' ? plan.height : Math.min(OPENING_DEFAULTS[kind].height, round(plan.height - 0.2));
  const at = segment.axis === 'x' ? { x: centre, z: segment.line } : { x: segment.line, z: centre };
  const next = floorPlanSchema.parse({ ...plan, doors: [...plan.doors, { id, ...at, kind, width, height }] });
  const problem = problemOf(next);
  return problem ? { kind: 'invalid', reason: problem.replace(/^La porte \d+/, 'L’ouverture'), segment: shown } : { kind: 'opening', segment: shown, plan: next, id };
}

/** Splits a room in two along the line `axis` = `at` (x: a cut at x = at). */
export function splitRoom(input: FloorPlanInput, roomId: string, axis: 'x' | 'z', at: number): FloorPlan {
  const plan = floorPlanSchema.parse(input);
  const room = plan.rooms.find(item => item.id === roomId);
  if (!room) throw new Error('Pièce introuvable.');
  const [start, size] = axis === 'x' ? [room.x, room.width] : [room.z, room.depth];
  if (at - start < 1 - EPS || start + size - at < 1 - EPS) throw new Error('Chaque partie doit faire au moins 1 m.');
  const id = nextId(roomId.replace(/-\d+$/, '') || 'piece', plan.rooms);
  const first = axis === 'x' ? { ...room, width: round(at - room.x) } : { ...room, depth: round(at - room.z) };
  const second = axis === 'x'
    ? { ...room, id, label: `${room.label} (2)`.slice(0, 40), x: round(at), width: round(room.x + room.width - at) }
    : { ...room, id, label: `${room.label} (2)`.slice(0, 40), z: round(at), depth: round(room.z + room.depth - at) };
  return floorPlanSchema.parse({ ...plan, rooms: plan.rooms.flatMap(item => item.id === roomId ? [first, second] : [item]) });
}

/**
 * Removes the wall between two rooms when together they make a rectangle: they become one room
 * (the first keeps its name and finishes) and the openings of that wall go. Refused otherwise.
 */
export function mergeRooms(input: FloorPlanInput, a: string, b: string): FloorPlan {
  const plan = floorPlanSchema.parse(input);
  const first = plan.rooms.find(item => item.id === a);
  const second = plan.rooms.find(item => item.id === b);
  if (!first || !second) throw new Error('Pièce introuvable.');
  const same = (u: number, v: number) => Math.abs(u - v) < EPS;
  const sideBySide = same(first.z, second.z) && same(first.depth, second.depth) && (same(first.x + first.width, second.x) || same(second.x + second.width, first.x));
  const stacked = same(first.x, second.x) && same(first.width, second.width) && (same(first.z + first.depth, second.z) || same(second.z + second.depth, first.z));
  if (!sideBySide && !stacked) throw new Error(`« ${first.label} » et « ${second.label} » ne forment pas un rectangle : le mur reste.`);
  const x = Math.min(first.x, second.x);
  const z = Math.min(first.z, second.z);
  const merged = { ...first, x, z, width: sideBySide ? round(first.width + second.width) : first.width, depth: stacked ? round(first.depth + second.depth) : first.depth };
  // The shared line: openings on it (between the two rooms) disappear with the wall.
  const line = sideBySide ? Math.max(first.x, second.x) : Math.max(first.z, second.z);
  const onShared = (door: FloorPlan['doors'][number]) => sideBySide
    ? Math.abs(door.x - line) < 0.05 && door.z > z && door.z < z + merged.depth
    : Math.abs(door.z - line) < 0.05 && door.x > x && door.x < x + merged.width;
  return floorPlanSchema.parse({
    ...plan,
    rooms: plan.rooms.filter(item => item.id !== b).map(item => item.id === a ? merged : item),
    doors: plan.doors.filter(door => !onShared(door)),
  });
}

/**
 * Reads a stroke of the pen from `a` to `b` (ground points) and returns what it builds:
 * - a click on a wall between two rooms: an opening of the current kind and width;
 * - a drag along a wall: an opening as wide as the drag;
 * - a drag from one wall of a room to the opposite one: a partition that splits it;
 * - any other drag: a room (starting on a wall, it is set against it).
 */
export function interpretStroke(input: FloorPlanInput, a: Point, b: Point, options: StrokeOptions): Stroke {
  const plan = floorPlanSchema.parse(input);
  const { step, reach } = options;
  const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const start = segmentAt(plan, a, reach);
  const half = step > 0 ? step / 2 : 0.05;
  if (length < options.click) {
    if (!start) return { kind: 'none' };
    const along = start.axis === 'x' ? a[0] : a[1];
    return opening(plan, start, snap(along, half), options.width, options.opening);
  }
  // Along the wall it started on: the opening is as wide as the stroke.
  if (start) {
    const [alongA, alongB] = start.axis === 'x' ? [a[0], b[0]] : [a[1], b[1]];
    const acrossB = start.axis === 'x' ? b[1] : b[0];
    if (Math.abs(acrossB - start.line) <= reach && Math.abs(alongB - alongA) >= 0.4) {
      const width = Math.max(0.4, snap(Math.abs(alongB - alongA), half));
      return opening(plan, start, snap((alongA + alongB) / 2, half), width, options.opening);
    }
  }
  // From one wall of a room to the opposite one: a partition.
  const middle: Point = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const across = roomAt(plan, middle[0], middle[1]);
  if (across) {
    const near = (value: number, edge: number) => Math.abs(value - edge) <= reach;
    const northSouth = (near(a[1], across.z) && near(b[1], across.z + across.depth)) || (near(b[1], across.z) && near(a[1], across.z + across.depth));
    const westEast = (near(a[0], across.x) && near(b[0], across.x + across.width)) || (near(b[0], across.x) && near(a[0], across.x + across.width));
    if (northSouth || westEast) {
      const axis = northSouth ? 'x' : 'z';
      const at = snap(axis === 'x' ? middle[0] : middle[1], step);
      try {
        const next = splitRoom(plan, across.id, axis, at);
        const problem = problemOf(next);
        if (problem) return { kind: 'invalid', reason: problem };
        return { kind: 'partition', room: across.id, axis, at, plan: next, id: next.rooms.at(-1)!.id };
      } catch (error) {
        return { kind: 'invalid', reason: error instanceof Error ? error.message : String(error) };
      }
    }
  }
  // Otherwise a room; started on a wall, its side lies exactly on that wall (shared, no gap).
  let x0 = snap(a[0], step);
  let z0 = snap(a[1], step);
  if (start) {
    if (start.axis === 'x') z0 = start.line;
    else x0 = start.line;
  }
  const x1 = snap(b[0], step);
  const z1 = snap(b[1], step);
  const rect = { x: Math.min(x0, x1), z: Math.min(z0, z1), width: round(Math.abs(x1 - x0)), depth: round(Math.abs(z1 - z0)) };
  if (rect.width < 1 - EPS || rect.depth < 1 - EPS) return { kind: 'invalid', reason: 'Pièce trop petite : 1 m de côté au moins.', rect };
  const overlapped = plan.rooms.find(item => Math.min(rect.x + rect.width, item.x + item.width) - Math.max(rect.x, item.x) > EPS &&
    Math.min(rect.z + rect.depth, item.z + item.depth) - Math.max(rect.z, item.z) > EPS);
  if (overlapped) return { kind: 'invalid', reason: `La pièce chevaucherait « ${overlapped.label} ».`, rect };
  const model = options.model ?? plan.rooms.at(-1)!;
  const id = nextId('piece', plan.rooms);
  const next = floorPlanSchema.parse({ ...plan, rooms: [...plan.rooms, { ...model, id, label: `Pièce ${plan.rooms.length + 1}`, ...rect }] });
  const problem = problemOf(next);
  return problem ? { kind: 'invalid', reason: problem, rect } : { kind: 'room', rect, plan: next, id };
}
