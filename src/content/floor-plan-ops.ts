import { checkFloorPlan, ductSurroundings, doorLook, doorMotionsFor, type DoorMotion, doorPlacement, lampProblem, mayLeadNowhere, OPENING_DEFAULTS, OPENING_FRAMES, partitionProblem, partitionRoom, planSegments, roomAt, roomRects, withRects, type DoorLook, type LampLook, type OpeningKind, type Segment } from './floor-plan';
import { area, closePath, connected, contains, cut, intersection, narrowest, polygonProblem, polygonRects, regions, subtractAll, touching, type Barrier, type Point, type Rect } from './plan-rects';
import { followedPoints } from './points-3d';
import { ductName } from './duct-name';
import type { DuctFill } from './duct-fill';
import { DUCT, ductElevation, ductFootprint, ductHeight, ductLevels, ductSides, ductSpan, junctionAt, levelAlong, type DuctLook } from './floor-plan-ducts';

const grown = (rect: Rect, by: number): Rect => ({ x: rect.x - by, z: rect.z - by, width: rect.width + by * 2, depth: rect.depth + by * 2 });
import { floorPlanSchema, type FloorPlan, type FloorPlanInput } from './room';
import { parsedPlan } from './parsed-plan';
import { storeyElevation, storeyFall, storeyPlan } from './floor-plan-storeys';

/**
 * Gestures of the plan editor (docs/24, § 3), pure. The pen does not ask what to build: where a
 * stroke starts and ends decides it — a room in the void, a room against a wall, a partition
 * across a room, an opening on a wall, a room grown from inside it or notched from outside — and
 * clicking corners one by one draws a room of any orthogonal shape. The hand moves
 * (floor-plan.ts) and deletes (here).
 */

type PlanRoom = FloorPlan['rooms'][number];
type Line = { axis: 'x' | 'z'; line: number; from: number; to: number };

const EPS = 1e-6;
/** The narrowest piece of room a gesture may leave or add (m). */
const NARROWEST = 0.5;
const round = (value: number) => Math.round(value * 1000) / 1000;
const snap = (value: number, step: number) => (step > 0 ? round(Math.round(value / step) * step) : round(value));

/** The settings of a window put in a wall (`windows.ts`). */
export type WindowPick = Partial<Pick<FloorPlan['doors'][number], 'height' | 'sill' | 'pane' | 'view' | 'tint' | 'frame'>>;

export interface StrokeOptions {
  /** Grid step (m; 0 = free). */
  readonly step: number;
  /** Distance to a wall that still counts as « on the wall » (m; from a few pixels on screen). */
  readonly reach: number;
  /** Below this length a stroke is a click (m). */
  readonly click: number;
  /** Kind and width of the openings the pen makes. */
  readonly opening: OpeningKind;
  /** Look of the new opening (ADR 0084): kept when it fits its kind and its place. */
  readonly look?: DoorLook | undefined;
  /** How the new door opens (AC-1, docs/93), kept when its look allows it; `flip` the other way. */
  readonly motion?: DoorMotion | undefined;
  readonly flip?: boolean | undefined;
  readonly width: number;
  /** What a new window is given (docs/259). */
  readonly window?: WindowPick;
  /** Finishes and theme of a new room (the chosen room, or the last one). */
  readonly model?: PlanRoom;
}

/** What a stroke of the pen does, with the plan it gives (valid) or why it cannot (invalid). */
export type Stroke =
  | { readonly kind: 'room'; readonly rects: readonly Rect[]; readonly plan: FloorPlan; readonly id: string }
  | { readonly kind: 'grow'; readonly room: string; readonly rects: readonly Rect[]; readonly plan: FloorPlan }
  | { readonly kind: 'notch'; readonly room: string; readonly rects: readonly Rect[]; readonly plan: FloorPlan }
  | { readonly kind: 'partition'; readonly room: string; readonly axis: 'x' | 'z'; readonly at: number; readonly plan: FloorPlan; readonly id: string }
  | { readonly kind: 'opening'; readonly segment: Line; readonly plan: FloorPlan; readonly id: string; readonly note?: string }
  | { readonly kind: 'interior'; readonly points: readonly Point[]; readonly plan: FloorPlan; readonly id: string }
  /** A ventilation duct (PL-10), with the low passages it needed where it crosses walls. */
  | { readonly kind: 'duct'; readonly points: readonly Point[]; readonly plan: FloorPlan; readonly id: string; readonly passages: number }
  /** A wall drawn with the walls tool that closes part of a room off: the room becomes two or more (PL-9). */
  | { readonly kind: 'split'; readonly points: readonly Point[]; readonly room: string; readonly rooms: readonly string[]; readonly plan: FloorPlan; readonly id: string }
  | { readonly kind: 'invalid'; readonly reason: string; readonly rects?: readonly Rect[]; readonly segment?: Line; readonly points?: readonly Point[] }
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
function problemOf(plan: FloorPlan, alone = !plan.storeys?.length) {
  // The plan's window edits one storey at a time (PL-5): its stairs lead to a storey that is not in
  // this plan, so they are checked with the whole building, not here (else every change of a
  // storey with stairs was refused: « il n'y a pas d'étage au-dessus », greg 2026-12-10).
  return checkFloorPlan(plan.storeys?.length ? plan : { ...plan, stairs: [] }, alone)[0];
}

/** Openings that no longer stand on a wall after a change of shape go. */
function keepPlacedDoors(plan: FloorPlan): FloorPlan {
  // Lamps left out of every room by the change go too.
  return { ...plan, doors: plan.doors.filter(door => doorPlacement(plan, door)), lamps: plan.lamps.filter(lamp => roomAt(plan, lamp.x, lamp.z)) };
}

/**
 * A ceiling lamp placed at a ground point (ADR 0085), in a look (undefined: the lamp of its room's
 * style), or why it may not hang there. Returns the plan and the lamp's entity id.
 */
export function placeLamp(input: FloorPlanInput, [x, z]: Point, look?: LampLook, turn = false): { plan: FloorPlan; entity: string } | { reason: string } {
  const plan = parsedPlan(input);
  const problem = lampProblem(plan, { x, z });
  if (problem) return { reason: `La lampe ${problem}` };
  const id = nextId('lampe', plan.lamps);
  const lamps = [...plan.lamps, { id, x: round(x), z: round(z), ...(look ? { look } : {}), ...(turn ? { turn } : {}) }];
  return { plan: floorPlanSchema.parse({ ...plan, lamps }), entity: `plan-lamp-${id}` };
}

/** A candidate plan with the new rooms, or the reason it cannot be (a refusal of withRects…). */
function attempt(make: () => FloorPlan): { plan: FloorPlan } | { reason: string } {
  try {
    const plan = floorPlanSchema.parse(keepPlacedDoors(make()));
    const problem = problemOf(plan);
    return problem ? { reason: problem } : { plan };
  } catch (error) {
    return { reason: error instanceof Error ? error.message : String(error) };
  }
}

/** A plan with a duct laid or changed, checked as the whole building it is (lot CONDUITS-15), or why it cannot be. */
function checked(make: () => FloorPlan): { plan: FloorPlan } | { reason: string } {
  try {
    const plan = floorPlanSchema.parse(make());
    const problem = problemOf(plan, false);
    return problem ? { reason: problem } : { plan };
  } catch (error) {
    return { reason: error instanceof Error ? error.message : String(error) };
  }
}

function opening(plan: FloorPlan, segment: Segment, centre: number, width: number, wanted: OpeningKind, look?: DoorLook, motion?: DoorMotion, flip?: boolean, window?: WindowPick): Stroke {
  const shown = { axis: segment.axis, line: segment.line, from: centre - width / 2, to: centre + width / 2 };
  // On an outside wall nothing is behind: a passage or an arch is posed as a door, shut until a
  // room is added behind it (a hole would let R-01 out of the level); a low passage keeps its
  // kind, shut by a robot flap.
  const outside = !segment.before || !segment.after;
  const kind: OpeningKind = outside && !mayLeadNowhere({ kind: wanted }) ? 'door' : wanted;
  const note = !outside ? undefined : kind === 'window' ? 'Aucune pièce derrière : la fenêtre montre la vue choisie' : kind === 'crawl' ? 'Chatière fermée : aucune pièce derrière' : kind === wanted ? 'Porte fermée : aucune pièce derrière' : 'Mur extérieur : posée en porte fermée (aucune pièce derrière)';
  const id = nextId(kind === 'window' ? 'fenetre' : 'porte', plan.doors);
  const height = kind === 'arch' ? plan.height : Math.min(OPENING_DEFAULTS[kind].height, round(plan.height - 0.2));
  const at = segment.axis === 'x' ? { x: centre, z: segment.line } : { x: segment.line, z: centre };
  // The chosen look, when it fits (a flap needs a low passage leading nowhere; a bricked doorway too).
  const fits = look && doorLook({ kind, look }, outside) === look;
  const next = floorPlanSchema.parse({ ...plan, doors: [...plan.doors, { id, ...at, kind, width, height, ...(fits ? { look } : {}), ...(motion && (kind === 'door' || kind === 'sliding' || (kind === 'crawl' && fits)) && doorMotionsFor(fits ? look : undefined).includes(motion) ? { motion } : {}), ...(flip && (kind !== 'crawl' || fits) ? { flip: true as const } : {}), ...(OPENING_FRAMES[kind] !== 'none' ? { frame: OPENING_FRAMES[kind] } : {}), ...(kind === 'window' ? window : {}) }] });
  const problem = problemOf(next);
  if (problem) return { kind: 'invalid', reason: problem.replace(/^La porte \d+/, 'L’ouverture').replace(/^La fenêtre \d+/, 'La fenêtre'), segment: shown };
  return note ? { kind: 'opening', segment: shown, plan: next, id, note } : { kind: 'opening', segment: shown, plan: next, id };
}

/**
 * An interior wall from the corners clicked with the walls tool (docs/24 § 3): an open path whose
 * sides run along X or Z, inside one room; the room stays one room. Corners repeated in a row
 * are dropped; two sides in line make one.
 */
export function interpretPartition(input: FloorPlanInput, corners: readonly Point[]): Stroke {
  const plan = parsedPlan(input);
  const points: Point[] = [];
  for (const corner of corners) {
    const last = points.at(-1);
    if (last && Math.abs(last[0] - corner[0]) < EPS && Math.abs(last[1] - corner[1]) < EPS) continue;
    const before = points.at(-2);
    // In line with the side before (same direction): the middle corner goes.
    if (before && last && ((Math.abs(before[0] - last[0]) < EPS && Math.abs(last[0] - corner[0]) < EPS && (last[1] - before[1]) * (corner[1] - last[1]) > 0) ||
      (Math.abs(before[1] - last[1]) < EPS && Math.abs(last[1] - corner[1]) < EPS && (last[0] - before[0]) * (corner[0] - last[0]) > 0))) points.pop();
    points.push([round(corner[0]), round(corner[1])]);
  }
  if (points.length < 2) return { kind: 'invalid', reason: 'Mur intérieur : cliquez au moins deux points.', points };
  const id = nextId('mur', plan.partitions);
  const partition = { id, points: points as [number, number][] };
  const problem = partitionProblem(plan, partition);
  if (problem) return { kind: 'invalid', reason: `Le mur intérieur ${problem}`, points };
  const split = splitByWall(plan, points);
  if (split) return 'reason' in split ? { kind: 'invalid', reason: split.reason, points } : { kind: 'split', points, room: split.room, rooms: split.rooms, plan: split.plan, id: split.rooms[1]! };
  const result = attempt(() => ({ ...plan, partitions: [...plan.partitions, partition] }));
  return 'plan' in result ? { kind: 'interior', points, plan: result.plan, id } : { kind: 'invalid', reason: result.reason, points };
}

/**
 * A wall drawn across a room (PL-9): when it closes part of the room off — from one wall to
 * another, or round a corner back to a wall — the room becomes as many rooms as pieces, with walls
 * where the line was drawn. The largest piece keeps the room (its id, name and contents); each
 * other piece is a new room with the same finishes. Undefined when the wall closes nothing (it
 * stays an interior wall). A free end within half a wall of a wall of the room reaches it.
 */
export function splitByWall(input: FloorPlanInput, points: readonly Point[]): { plan: FloorPlan; room: string; rooms: readonly string[] } | { reason: string } | undefined {
  const plan = parsedPlan(input);
  if (points.length < 2) return undefined;
  const room = partitionRoom(plan, { points: points as [number, number][] });
  if (!room) return undefined;
  const reach = plan.wall / 2 + 0.05;
  const barriers: Barrier[] = points.slice(1).map((to, index) => {
    const from = points[index]!;
    const axis = Math.abs(from[1] - to[1]) < EPS ? 'x' as const : 'z' as const;
    const [a, b] = axis === 'x' ? [from[0], to[0]] : [from[1], to[1]];
    const direction = Math.sign(b - a);
    // The free ends of the line go on by half a wall, so a click on (or near) a wall reaches it.
    const first = index === 0 ? a - direction * reach : a;
    const last = index === points.length - 2 ? b + direction * reach : b;
    return { axis, line: axis === 'x' ? from[1] : from[0], from: Math.min(first, last), to: Math.max(first, last) };
  });
  // The interior walls already in the room close spaces with it (decision of 2026-12-08).
  const inside = plan.partitions.filter(item => partitionRoom(plan, item) === room);
  const walls = inside.flatMap(item => item.points.slice(1).map((to, index) => {
    const from = item.points[index]!;
    const axis = Math.abs(from[1] - to[1]) < EPS ? 'x' as const : 'z' as const;
    const [a, b] = axis === 'x' ? [from[0], to[0]] : [from[1], to[1]];
    return { axis, line: axis === 'x' ? from[1] : from[0], from: Math.min(a, b), to: Math.max(a, b) };
  }));
  const pieces = regions(roomRects(room), [...barriers, ...walls]);
  if (pieces.length < 2) return undefined;
  if (pieces.some(piece => narrowest(piece) < NARROWEST - EPS)) return { reason: 'Le mur laisserait une pièce de moins de 50 cm.' };
  const sorted = [...pieces].sort((a, b) => b.reduce((sum, item) => sum + area(item), 0) - a.reduce((sum, item) => sum + area(item), 0));
  const ids: string[] = [room.id];
  const result = attempt(() => {
    const rooms: PlanRoom[] = [withRects(room, sorted[0]!, true)];
    sorted.slice(1).forEach(piece => {
      const id = nextId('piece', [...plan.rooms, ...rooms]);
      ids.push(id);
      rooms.push(withRects({ ...room, id, label: neutralLabel([...plan.rooms, ...rooms]) }, piece, true));
    });
    // What of the interior walls now stands between two rooms becomes their wall: it goes.
    const pieceAt = (x: number, z: number) => sorted.findIndex(piece => piece.some(rect => contains(rect, x, z)));
    const partitions = plan.partitions.flatMap(item => inside.includes(item) ? keptOf(item, pieceAt, [...plan.partitions]) : [item]);
    return { ...plan, rooms: plan.rooms.flatMap(item => item.id === room.id ? rooms : [item]), partitions };
  });
  if ('reason' in result) return result;
  return { plan: result.plan, room: room.id, rooms: ids };
}

/** « Pièce N », the first number no room is named with (a room made by a split, 2026-12-08). */
function neutralLabel(rooms: readonly { label: string }[]) {
  let n = rooms.length;
  while (rooms.some(item => item.label === `Pièce ${n}`)) n++;
  return `Pièce ${n}`;
}

/**
 * The pieces of an interior wall that are not between two of the new rooms, as interior walls
 * (the first keeps its id). A side is cut at every point where it passes from one to the other.
 */
function keptOf(partition: FloorPlan['partitions'][number], pieceAt: (x: number, z: number) => number, used: { id: string }[]): FloorPlan['partitions'] {
  const runs: [number, number][][] = [];
  let run: [number, number][] = [];
  const close = () => {
    if (run.length >= 2) runs.push(run);
    run = [];
  };
  partition.points.slice(1).forEach((to, index) => {
    const from = partition.points[index]!;
    const axis = Math.abs(from[1] - to[1]) < EPS ? 'x' : 'z';
    const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
    const steps = Math.max(1, Math.round(length / 0.05));
    for (let i = 0; i < steps; i++) {
      const t0 = i / steps;
      const t1 = (i + 1) / steps;
      const a: [number, number] = [round(from[0] + (to[0] - from[0]) * t0), round(from[1] + (to[1] - from[1]) * t0)];
      const b: [number, number] = [round(from[0] + (to[0] - from[0]) * t1), round(from[1] + (to[1] - from[1]) * t1)];
      const [mx, mz] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      const [left, right] = axis === 'x' ? [pieceAt(mx, mz - 0.01), pieceAt(mx, mz + 0.01)] : [pieceAt(mx - 0.01, mz), pieceAt(mx + 0.01, mz)];
      if (left !== right) {
        close();
        continue;
      }
      const last = run.at(-1);
      if (!last) run.push(a, b);
      else {
        // In line with the last step: it grows; else a corner.
        const before = run.at(-2)!;
        const inLine = Math.abs((last[0] - before[0]) * (b[1] - last[1]) - (last[1] - before[1]) * (b[0] - last[0])) < EPS;
        if (inLine) run[run.length - 1] = b;
        else run.push(b);
      }
    }
  });
  close();
  return runs.map((points, index) => {
    const id = index ? nextId('mur', used) : partition.id;
    if (index) used.push({ id });
    return { id, points };
  });
}

/**
 * Splits a room in two along the line `axis` = `at` (x: a cut at x = at), whatever its shape: what
 * lies on the low side keeps the room, the high side becomes a new room with the same finishes.
 */
export function splitRoom(input: FloorPlanInput, roomId: string, axis: 'x' | 'z', at: number): FloorPlan {
  const plan = parsedPlan(input);
  const room = plan.rooms.find(item => item.id === roomId);
  if (!room) throw new Error('Pièce introuvable.');
  const [low, high] = cut(roomRects(room), axis, at);
  if (!low.length || !high.length || narrowest([...low, ...high]) < 1 - EPS) throw new Error('Chaque partie doit faire au moins 1 m.');
  const id = nextId(roomId.replace(/-\d+$/, '') || 'piece', plan.rooms);
  const first = withRects(room, low, true);
  const second = withRects({ ...room, id, label: neutralLabel(plan.rooms) }, high, true);
  return floorPlanSchema.parse({ ...plan, rooms: plan.rooms.flatMap(item => item.id === roomId ? [first, second] : [item]) });
}

/**
 * Removes the walls between two rooms that touch: they become one room of their joint shape
 * (the first keeps its name and finishes) and the openings between them go.
 */
export function mergeRooms(input: FloorPlanInput, a: string, b: string): FloorPlan {
  const plan = parsedPlan(input);
  const first = plan.rooms.find(item => item.id === a);
  const second = plan.rooms.find(item => item.id === b);
  if (!first || !second) throw new Error('Pièce introuvable.');
  if (!roomRects(first).some(item => roomRects(second).some(other => touching(item, other)))) throw new Error(`« ${first.label} » et « ${second.label} » ne se touchent pas : le mur reste.`);
  const between = new Set(planSegments(plan).filter(item => item.door && ((item.before === first && item.after === second) || (item.before === second && item.after === first))).map(item => item.door!.id));
  const merged = withRects(first, [...roomRects(first), ...roomRects(second)], true);
  return floorPlanSchema.parse({
    ...plan,
    rooms: plan.rooms.filter(item => item.id !== b).map(item => item.id === a ? merged : item),
    doors: plan.doors.filter(door => !between.has(door.id)),
  });
}

/** A new room of these rectangles, with the finishes of the model room. */
function newRoom(plan: FloorPlan, rects: readonly Rect[], model: PlanRoom | undefined): Stroke {
  const overlapped = plan.rooms.find(item => roomRects(item).some(part => rects.some(piece => intersection(part, piece))));
  if (overlapped) return { kind: 'invalid', reason: `La pièce chevaucherait « ${overlapped.label} ».`, rects };
  if (narrowest(rects) < 1 - EPS && rects.length === 1) return { kind: 'invalid', reason: 'Pièce trop petite : 1 m de côté au moins.', rects };
  if (narrowest(rects) < NARROWEST - EPS) return { kind: 'invalid', reason: 'Partie trop étroite : 50 cm au moins.', rects };
  const id = nextId('piece', plan.rooms);
  const like = model ?? plan.rooms.filter(item => !item.core).at(-1) ?? plan.rooms.at(-1)!;
  // A room whose lamps were edited one by one (PIECES-22) no longer has its grid: the new one, like it, is lit all the same.
  const lit = !like.lights && !like.fixtures && plan.lamps.some(lamp => roomAt(plan, lamp.x, lamp.z)?.id === like.id);
  const base = { ...like, ...(lit || like.open ? { lights: true } : {}), id, label: `Pièce ${plan.rooms.length + 1}` };
  delete (base as { parts?: unknown }).parts;
  delete (base as { ziaZones?: unknown }).ziaZones;
  // On its storey's floor, under a ceiling of its storey, whatever the room it takes its look from (PIECES-23).
  delete (base as { open?: unknown }).open;
  delete (base as { elevation?: unknown }).elevation;
  if (like.open || (like.height ?? 0) > plan.height * 1.6) delete (base as { height?: unknown }).height;
  // LIENS-12: drawn beside a lift or a stairwell, it is not a part of it (removed with it, lit like a shaft).
  if (like.core) { delete (base as { core?: unknown }).core; delete (base as { fixtures?: unknown }).fixtures; }
  const result = attempt(() => ({ ...plan, rooms: [...plan.rooms, withRects(base, rects)] }));
  return 'plan' in result ? { kind: 'room', rects, plan: result.plan, id } : { kind: 'invalid', reason: result.reason, rects };
}

/** A new room of these rectangles (lot PIECES-6: a room drawn beside another in the view), checked like a stroke's room. */
export function roomOfRects(input: FloorPlanInput, rects: readonly Rect[], model?: PlanRoom): Stroke {
  return newRoom(parsedPlan(input), rects, model);
}

/** The rectangle between two snapped points, or undefined when it is flat. */
function between(a: Point, b: Point): Rect | undefined {
  const rect = { x: Math.min(a[0], b[0]), z: Math.min(a[1], b[1]), width: round(Math.abs(b[0] - a[0])), depth: round(Math.abs(b[1] - a[1])) };
  return rect.width > EPS && rect.depth > EPS ? rect : undefined;
}

/**
 * Reads a stroke of the pen from `a` to `b` (ground points) and returns what it builds:
 * - a click on a wall between two rooms: an opening of the current kind and width;
 * - a drag along a wall: an opening as wide as the drag;
 * - a drag from one wall of a room to the opposite one: a partition that splits it;
 * - a drag from inside a room to outside it: the room grows by that rectangle;
 * - a drag from outside a room (or its wall) into it: the rectangle is cut out of the room;
 * - any other drag: a room (starting on a wall, it is set against it).
 */
export function interpretStroke(input: FloorPlanInput, a: Point, b: Point, options: StrokeOptions): Stroke {
  const plan = parsedPlan(input);
  const { step, reach } = options;
  const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const start = segmentAt(plan, a, reach);
  const half = step > 0 ? step / 2 : 0.05;
  if (length < options.click) {
    if (!start) return { kind: 'none' };
    const along = start.axis === 'x' ? a[0] : a[1];
    return opening(plan, start, snap(along, half), options.width, options.opening, options.look, options.motion, options.flip, options.window);
  }
  // Along the wall it started on: the opening is as wide as the stroke.
  if (start) {
    const [alongA, alongB] = start.axis === 'x' ? [a[0], b[0]] : [a[1], b[1]];
    const acrossB = start.axis === 'x' ? b[1] : b[0];
    if (Math.abs(acrossB - start.line) <= reach && Math.abs(alongB - alongA) >= 0.4) {
      const width = Math.max(0.4, snap(Math.abs(alongB - alongA), half));
      return opening(plan, start, snap((alongA + alongB) / 2, half), width, options.opening, options.look, options.motion, options.flip, options.window);
    }
  }
  // From one wall of a room to an opposite wall of the same room: a partition across it.
  const end = segmentAt(plan, b, reach);
  const middle: Point = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const across = roomAt(plan, middle[0], middle[1]);
  const borders = (segment: Segment | undefined) => segment && across && (segment.before === across || segment.after === across);
  if (across && start && end && start.axis === end.axis && Math.abs(start.line - end.line) > EPS && borders(start) && borders(end)) {
    const axis = start.axis === 'x' ? 'x' : 'z';
    const at = snap(axis === 'x' ? middle[0] : middle[1], step);
    try {
      const next = splitRoom(plan, across.id, axis, at);
      const problem = problemOf(next);
      if (problem) return { kind: 'invalid', reason: problem };
      return { kind: 'partition', room: across.id, axis, at, plan: next, id: next.rooms.find(item => !plan.rooms.some(old => old.id === item.id))!.id };
    } catch (error) {
      return { kind: 'invalid', reason: error instanceof Error ? error.message : String(error) };
    }
  }
  let x0 = snap(a[0], step);
  let z0 = snap(a[1], step);
  const x1 = snap(b[0], step);
  const z1 = snap(b[1], step);
  const from = start ? undefined : roomAt(plan, a[0], a[1]);
  const to = roomAt(plan, b[0], b[1]);
  // From inside a room to outside it: the room grows by the rectangle of the stroke.
  if (from && to !== from) {
    const rect = between([x0, z0], [x1, z1]);
    if (!rect) return { kind: 'invalid', reason: 'Tracez un rectangle pour agrandir la pièce.' };
    const added = subtractAll([rect], roomRects(from));
    if (!added.length) return { kind: 'none' };
    if (narrowest(added) < NARROWEST - EPS) return { kind: 'invalid', reason: 'Agrandissement trop étroit : 50 cm au moins.', rects: added };
    const other = plan.rooms.find(item => item !== from && roomRects(item).some(part => added.some(piece => intersection(part, piece))));
    if (other) return { kind: 'invalid', reason: `« ${from.label} » chevaucherait « ${other.label} ».`, rects: added };
    const result = attempt(() => ({ ...plan, rooms: plan.rooms.map(item => item === from ? withRects(item, [...roomRects(item), ...added]) : item) }));
    return 'plan' in result ? { kind: 'grow', room: from.id, rects: added, plan: result.plan } : { kind: 'invalid', reason: result.reason, rects: added };
  }
  // Started on a wall: the side of the new room (or of the notch) lies exactly on that wall.
  if (start) {
    if (start.axis === 'x') z0 = start.line;
    else x0 = start.line;
  }
  // From outside a room, or from its wall, into it: the rectangle is cut out of the room.
  if (to && from !== to) {
    const rect = between([x0, z0], [x1, z1]);
    if (!rect) return { kind: 'none' };
    const removed = roomRects(to).map(part => intersection(part, rect)).filter((piece): piece is Rect => Boolean(piece));
    const left = subtractAll(roomRects(to), [rect]);
    if (!left.length) return { kind: 'invalid', reason: `« ${to.label} » disparaîtrait : supprimez-la avec la Main.`, rects: removed };
    if (narrowest(left) < NARROWEST - EPS) return { kind: 'invalid', reason: 'L’entaille laisserait une partie de moins de 50 cm.', rects: removed };
    if (!connected(left)) return { kind: 'invalid', reason: `L’entaille couperait « ${to.label} » en deux : tracez une cloison.`, rects: removed };
    const result = attempt(() => ({ ...plan, rooms: plan.rooms.map(item => item === to ? withRects(item, left) : item) }));
    return 'plan' in result ? { kind: 'notch', room: to.id, rects: removed, plan: result.plan } : { kind: 'invalid', reason: result.reason, rects: removed };
  }
  // Otherwise a room.
  const rect = { x: Math.min(x0, x1), z: Math.min(z0, z1), width: round(Math.abs(x1 - x0)), depth: round(Math.abs(z1 - z0)) };
  if (rect.width < 1 - EPS || rect.depth < 1 - EPS) return { kind: 'invalid', reason: 'Pièce trop petite : 1 m de côté au moins.', rects: [rect] };
  return newRoom(plan, [rect], options.model);
}

/**
 * A room of any orthogonal shape from the corners clicked with the pen (closed on the first one,
 * with the corner it needs): the shape is cut into rectangles, checked like any new room.
 */
export function interpretPolygon(input: FloorPlanInput, corners: readonly Point[], options: Pick<StrokeOptions, 'model'>): Stroke {
  const plan = parsedPlan(input);
  const path = closePath(corners);
  const problem = polygonProblem(path);
  if (problem) return { kind: 'invalid', reason: problem };
  return newRoom(plan, polygonRects(path), options.model);
}

/**
 * A ventilation duct from the corners clicked with the ducts tool (PL-10, docs/57 § 2.2): an
 * open path along X or Z, inside rooms. Where it crosses a wall straight through, a low passage
 * as wide as the duct is put in that wall (or one already there is used); corners repeated or in
 * line are dropped. `hatches` shuts its ends (a leaf that opens on a signal). On a building of
 * several storeys, `style.storey` is the one its heights are measured from (lot CONDUITS-15): it may
 * go up to the rooms of the storeys above.
 */
export function interpretDuct(input: FloorPlanInput, corners: readonly Point[], hatches?: readonly [boolean, boolean], height: number = DUCT.height, elevation = 0, style: { readonly look?: DuctLook | undefined; readonly light?: boolean | undefined; readonly levels?: readonly number[] | undefined; readonly fans?: readonly number[] | undefined; readonly capped?: readonly [boolean, boolean] | undefined; readonly incline?: boolean | undefined; readonly rampless?: readonly [boolean, boolean] | undefined; readonly width?: number | undefined; readonly storey?: number | undefined } = {}): Stroke {
  const whole = parsedPlan(input);
  const storey = style.storey ?? 0;
  const plan = whole.storeys?.length ? storeyPlan(whole, storey) : whole;
  // Its width (lot CONDUITS-11): the usual one unless chosen.
  const wide = style.width !== undefined && Math.abs(style.width - DUCT.width) > EPS ? { width: round(style.width) } : {};
  const { HALF, OUTER } = ductSpan(wide);
  const points: Point[] = [];
  for (const corner of corners) {
    const last = points.at(-1);
    if (last && Math.abs(last[0] - corner[0]) < EPS && Math.abs(last[1] - corner[1]) < EPS) continue;
    // A point between two sides along one axis stays (PL-14a): the duct may change height there.
    points.push([round(corner[0]), round(corner[1])]);
  }
  if (points.length < 2) return { kind: 'invalid', reason: 'Conduit : cliquez au moins deux points.', points };
  // An end clicked on another duct (PL-14c): a branch, its end brought onto that duct's middle line.
  for (const end of [0, points.length - 1]) {
    const point = points[end]!;
    const next = points[end ? end - 1 : 1]!;
    const axis = Math.abs(point[1] - next[1]) < EPS ? 'x' : 'z';
    // Already on a duct's middle line where it can be joined (lot CONDUITS-17: at a corner too).
    if (junctionAt({ points: points as [number, number][], ...wide, height, elevation, levels: style.levels?.length === points.length ? style.levels : undefined }, end ? 1 : 0, plan.ducts)) continue;
    for (const other of plan.ducts) {
      // A click a little beside the other duct counts too (PL-16).
      const side = ductSides(other).find((item, index) => item.axis !== axis && ductFootprint(other)[index] !== undefined &&
        contains(grown(ductFootprint(other)[index]!, 0.15), point[0], point[1]));
      if (!side) continue;
      points[end] = axis === 'x' ? [side.from[0], point[1]] : [point[0], side.from[1]];
      // Well over or under it (lot CONDUITS-15): not a branch.
      if (junctionAt({ points: points as [number, number][], ...wide }, end ? 1 : 0, [other]) && !junctionAt({ points: points as [number, number][], ...wide, height, elevation, levels: style.levels?.length === points.length ? style.levels : undefined }, end ? 1 : 0, [other])) {
        points[end] = point;
        continue;
      }
      if (!junctionAt({ points: points as [number, number][], ...wide }, end ? 1 : 0, [other])) {
        return { kind: 'invalid', reason: `Embranchement trop près d’un bout du conduit ${ductName(other.id)} : posez-le à ${Math.round(OUTER * 100)} cm au moins de ses bouts.`, points };
      }
      break;
    }
  }
  // An end clicked on a wall or just before it (PL-16): carried through the wall into the room
  // behind, so that the duct opens there (its mouth, open unless it has a hatch).
  // Its dead ends (PL-14d): kept; an end drawn away from every room becomes one (greg 2026-12-10:
  // « faire un conduit vers un cul-de-sac »), a mouth needs a room.
  const segments = planSegments(plan);
  const around = ductSurroundings(plan, segments, { whole, storey });
  const capped: [boolean, boolean] = [style.capped?.[0] === true, style.capped?.[1] === true];
  for (const end of [0, points.length - 1]) {
    const point = points[end]!;
    if (capped[end ? 1 : 0]) continue;
    const inside = style.levels?.length === points.length ? style.levels[end]! : elevation;
    if (around.inRoom(point[0], point[1], inside) || plan.ducts.some(other => ductFootprint(other).some(item => contains(item, point[0], point[1])))) continue;
    let reached = false;
    const next = points[end ? end - 1 : 1]!;
    const axis = Math.abs(point[1] - next[1]) < EPS ? 'x' : 'z';
    const way = Math.sign(axis === 'x' ? point[0] - next[0] : point[1] - next[1]);
    for (let reach = 0.05; reach <= plan.wall + 0.5 + EPS; reach += 0.05) {
      const probe: Point = axis === 'x' ? [point[0] + way * reach, point[1]] : [point[0], point[1] + way * reach];
      if (!around.inRoom(probe[0], probe[1], inside)) continue;
      reached = true;
      // A plain wall there (PL-25): the end stops on its face, a wall mouth (only the framed hole
      // shows from the room); through an opening, carried on into the room as before.
      const [along, ahead] = axis === 'x' ? [point[0], probe[0]] : [point[1], probe[1]];
      const across = axis === 'x' ? point[1] : point[0];
      const wall = around.walls.find(item => !item.door && item.axis !== axis && (item.bottom ?? 0) < inside + height - EPS && (item.top ?? Infinity) > inside + EPS &&
        item.line >= Math.min(along, ahead) - plan.wall / 2 - EPS && item.line <= Math.max(along, ahead) + EPS &&
        across - OUTER >= item.from - EPS && across + OUTER <= item.to + EPS);
      if (wall) {
        const face = round(wall.line + way * plan.wall / 2);
        points[end] = axis === 'x' ? [face, point[1]] : [point[0], face];
        break;
      }
      const into = Math.ceil((reach + 0.3) / 0.05) * 0.05;
      points[end] = axis === 'x' ? [round(point[0] + way * into), point[1]] : [point[0], round(point[1] + way * into)];
      break;
    }
    if (!reached) capped[end ? 1 : 0] = true;
  }
  // Its heights at each point (PL-14a): kept when they still match its points; one height everywhere is its elevation.
  const levels = style.levels && style.levels.length === points.length && new Set(style.levels.map(round)).size > 1 ? style.levels.map(round) : undefined;
  if (style.levels && style.levels.length === points.length && !levels) elevation = round(style.levels[0]!);
  const shape = { ...wide, points: points as [number, number][], elevation: elevation > EPS ? elevation : undefined, levels, ...(style.incline && levels ? { incline: true as const } : {}) };
  // The walls it crosses straight through: a low passage there, unless one already spans the duct;
  // it opens from the floor to the top of its inside there.
  const doors = [...plan.doors];
  const passages = 0;
  for (const [index, to] of points.slice(1).entries()) {
    const from = points[index]!;
    const axis = Math.abs(from[1] - to[1]) < EPS ? 'x' : 'z';
    const [a, b] = axis === 'x' ? [from[0], to[0]] : [from[1], to[1]];
    const across = axis === 'x' ? from[1] : from[0];
    const crossed = new Set<number>();
    for (const segment of segments) {
      if (segment.axis === axis || segment.line <= Math.min(a, b) + EPS || segment.line >= Math.max(a, b) - EPS) continue;
      if (across < segment.from - EPS || across > segment.to + EPS || crossed.has(segment.line)) continue;
      crossed.add(segment.line);
      const top = round(levelAlong(shape, index, segment.line) + height);
      const spanned = segment.door?.kind === 'crawl' && segment.door.height >= top - EPS && segments.some(item => item.door === segment.door && item.from <= across - HALF + EPS && item.to >= across + HALF - EPS);
      if (spanned) continue;
      if (segment.door?.kind === 'crawl') {
        // Over it, through the wall above (lot CONDUITS-15): the passage stays as it is.
        if (levelAlong(shape, index, segment.line) >= segment.door.height + 1) continue;
        // A low passage too low for this duct: raised to its height.
        const raised = segment.door;
        doors.splice(doors.findIndex(item => item.id === raised.id), 1, { ...raised, height: top });
        continue;
      }
      // A plain wall or an opening: the duct makes its own hole (PL-16), no door to add.
    }
  }
  const id = nextId('conduit', whole.ducts);
  const duct = { id, ...(storey ? { storey } : {}), ...wide, points: points as [number, number][], ...(hatches?.some(Boolean) ? { hatch: [hatches[0], hatches[1]] as [boolean, boolean] } : {}), ...(Math.abs(height - DUCT.height) > EPS ? { height: round(height) } : {}), ...(elevation > EPS && !levels ? { elevation: round(elevation) } : {}), ...(levels ? { levels } : {}), ...(style.incline && levels ? { incline: true as const } : {}), ...(style.rampless?.some(Boolean) ? { rampless: [style.rampless[0], style.rampless[1]] as [boolean, boolean] } : {}), ...(style.fans?.length ? { fans: [...style.fans] } : {}), ...(capped.some(Boolean) ? { capped } : {}),
    ...(style.look && style.look !== 'alu' ? { look: style.look } : {}), ...(style.light ? { light: true } : {}) };
  const raised = new Map(doors.map(door => [door.id, door.height] as const));
  const result = checked(() => ({ ...whole, doors: whole.doors.map(door => ((door.storey ?? 0) === storey && raised.has(door.id) && raised.get(door.id) !== door.height ? { ...door, height: raised.get(door.id)! } : door)), ducts: [...whole.ducts, duct] }));
  if ('reason' in result) return { kind: 'invalid', reason: result.reason.replace(/^(?:.{1,40} : )?Le conduit \d+/, 'Le conduit'), points };
  return { kind: 'duct', points, plan: result.plan, id, passages };
}

/**
 * A duct at another inside height (PL-10b-1) or laid at another height (PL-10b-2): the low
 * passages it crosses are raised to it when needed; the duct keeps its id, place in the list,
 * hatches and teleports.
 */
export function setDuctLayout(input: FloorPlanInput, id: string, change: DuctLayoutChange): { plan: FloorPlan } | { reason: string } {
  const plan = parsedPlan(input);
  if (!plan.ducts.some(item => item.id === id)) return { reason: 'Ce conduit n’existe plus.' };
  // The ducts joined to it by a teleport must keep its height (the jump would show): they take
  // its new inside height and height of laying too (greg 2026-12-10, « les boutons ne marchent
  // pas » on the twin ducts of Complexe), but a fall keeps its drop.
  const shared = { ...(change.height !== undefined ? { height: change.height } : {}), ...(change.elevation !== undefined ? { elevation: change.elevation } : {}) };
  const others = Object.keys(shared).length ? linkedDucts(plan, id, change.elevation === undefined).filter(item => item !== id) : [];
  // Each one is drawn again without the teleports, which are checked once all have changed.
  let current: FloorPlan = others.length ? { ...plan, portals: [] } : plan;
  for (const [duct, wanted] of [[id, change], ...others.map(item => [item, shared] as const)] as const) {
    const made = layoutDuct(current, duct, wanted);
    if ('reason' in made) return made;
    current = made.plan;
  }
  return others.length ? checked(() => ({ ...current, portals: plan.portals })) : { plan: current };
}

/**
 * The ducts joined to `id` by teleports, itself first, near or far (a teleport's arrival is
 * joined in turn to its own); `falls`: through falls between storeys too (PL-6c).
 */
export function linkedDucts(input: FloorPlanInput, id: string, falls = true): string[] {
  const plan = parsedPlan(input);
  const found = [id];
  for (let at = 0; at < found.length; at++) {
    for (const portal of plan.portals) {
      const other = portal.from === found[at] ? portal.to : portal.to === found[at] ? portal.from : undefined;
      if (!other || found.includes(other) || (!falls && storeyFall(plan, portal))) continue;
      found.push(other);
    }
  }
  return found;
}

/** A duct's look or light (PL-10c), and the same for the ducts joined to it by a teleport. */
export function restyleDuct(input: FloorPlanInput, id: string, patch: { readonly look?: DuctLook; readonly light?: boolean; readonly fill?: DuctFill | 'none'; readonly leds?: boolean }): FloorPlan {
  const plan = parsedPlan(input);
  const ids = new Set(linkedDucts(plan, id));
  return { ...plan, ducts: plan.ducts.map(item => {
    if (!ids.has(item.id)) return item;
    const next = { ...item, ...patch };
    if (next.look === 'alu') delete next.look;
    if (!next.light) delete next.light;
    if (next.fill === 'none') delete next.fill;
    if (next.leds !== true) delete next.leds;
    return next as typeof item;
  }) };
}

/**
 * A duct taken out of the plan (lot CD-6): its teleports go with it, and a hole of another duct
 * that fell into it now falls into the room or the dark below (its target forgotten).
 */
export function removeDuct(input: FloorPlanInput, id: string): FloorPlan {
  const plan = parsedPlan(input);
  return {
    ...plan,
    ducts: plan.ducts.filter(item => item.id !== id).map(item => (item.openings?.some(opening => opening.to === id)
      // A shaft that led to it goes too (lot CONDUITS-18).
      ? { ...item, openings: item.openings.filter(opening => opening.to !== id || opening.shaft === undefined).map(opening => {
        if (opening.to !== id) return opening;
        const rest = { ...opening };
        delete rest.to;
        delete rest.toAt;
        return rest;
      }) }
      : item)),
    portals: plan.portals.filter(item => item.from !== id && item.to !== id),
  };
}

type DuctLayoutChange = { readonly capped?: readonly [boolean, boolean]; readonly height?: number; readonly elevation?: number; readonly levels?: readonly number[]; readonly points?: readonly Point[]; readonly fans?: readonly number[]; readonly width?: number };

/** One duct of the plan drawn again, checked with the whole building (lot CONDUITS-15: it may go up to another storey). */
function layoutDuct(plan: FloorPlan, id: string, change: DuctLayoutChange): { plan: FloorPlan } | { reason: string } {
  const index = plan.ducts.findIndex(item => item.id === id);
  const duct = plan.ducts[index];
  if (!duct) return { reason: 'Ce conduit n’existe plus.' };
  // Without it (nor its teleports, put back after) while it is drawn again.
  const without = { ...plan, ducts: plan.ducts.filter(item => item !== duct), portals: plan.portals.filter(item => item.from !== id && item.to !== id) };
  const made = interpretDuct(without, change.points ?? duct.points, duct.hatch, change.height ?? ductHeight(duct), change.elevation ?? ductElevation(duct), {
    look: duct.look, light: duct.light, fans: change.fans ?? duct.fans, capped: change.capped ?? duct.capped, incline: duct.incline, rampless: duct.rampless, width: change.width ?? duct.width, storey: duct.storey,
    // One height for the whole duct clears its heights at the points (PL-14a).
    levels: change.levels ?? (change.elevation === undefined ? duct.levels : undefined),
  });
  if (made.kind !== 'duct') return { reason: made.kind === 'invalid' ? made.reason : 'Conduit impossible ainsi.' };
  // Its shape is rebuilt; what is not shape stays (its dead ends, storey…: greg 2026-12-10, an
  // edited dead end lost its « Impasse » and its teleport was refused).
  const shaped = made.plan.ducts.at(-1)!;
  const rebuilt = { ...duct, ...shaped, id } as typeof duct;
  for (const key of ['height', 'elevation', 'levels', 'fans', 'capped', 'width'] as const) if (!(key in shaped)) delete (rebuilt as Record<string, unknown>)[key];
  const ducts = [...plan.ducts];
  ducts[index] = rebuilt;
  return checked(() => ({ ...made.plan, ducts, portals: plan.portals }));
}

/**
 * A point of a duct moved (PL-19): its sides stay along X or Z, so the neighbours of the point
 * follow it across (a side along X keeps one Z: the neighbour on it takes the new Z).
 */
export function moveDuctPoint(input: FloorPlanInput, id: string, index: number, to: Point): { plan: FloorPlan } | { reason: string } {
  const duct = parsedPlan(input).ducts.find(item => item.id === id);
  if (!duct || !duct.points[index]) return { reason: 'Ce point n’existe plus.' };
  const points = followedPoints(duct.points.map(([x, z]) => [x, 0, z]), new Map([[index, [to[0], 0, to[1]]]])).map(([x, , z]) => [x, z] as [number, number]);
  return setDuctLayout(input, id, { points });
}

/**
 * A whole duct moved by (dx, dz) (greg 2026-12-10: « on ne peut pas déplacer un conduit créé »):
 * its points, and the arrival of the teleports that land on it, follow; the walls it crosses are
 * pierced again where it now crosses them.
 */
export function moveDuct(input: FloorPlanInput, id: string, dx: number, dz: number): { plan: FloorPlan } | { reason: string } {
  const plan = parsedPlan(input);
  const duct = plan.ducts.find(item => item.id === id);
  if (!duct) return { reason: 'Ce conduit n’existe plus.' };
  const points = duct.points.map(([x, z]) => [round(x + dx), round(z + dz)] as Point);
  const portals = plan.portals.map(item => (item.to === id && item.at ? { ...item, at: [round(item.at[0] + dx), round(item.at[1] + dz)] as [number, number] } : item));
  return setDuctLayout({ ...plan, portals }, id, { points });
}

/**
 * The openings of a duct's roof and floor (PL-21) replaced: checked with the plan (on a side it
 * has, clear of its bends, climbs and fans), or the reason they cannot be.
 */
export function setDuctOpenings(input: FloorPlanInput, id: string, openings: NonNullable<FloorPlan['ducts'][number]['openings']>): { plan: FloorPlan } | { reason: string } {
  const plan = parsedPlan(input);
  if (!plan.ducts.some(item => item.id === id)) return { reason: 'Ce conduit n’existe plus.' };
  return checked(() => ({ ...plan, ducts: plan.ducts.map(item => {
    if (item.id !== id) return item;
    const next = { ...item, openings: [...openings] };
    if (!openings.length) delete (next as { openings?: unknown }).openings;
    return next;
  }) }));
}

/**
 * Its slippery sides and belt speeds by side (lots CONDUITS-9, 10) once its sides are laid again:
 * `from` names, for each new side, the old side it continues (undefined: a new side).
 */
export function withSideExtras(plan: FloorPlan, id: string, count: number, from: (side: number) => number | undefined): FloorPlan {
  return { ...plan, ducts: plan.ducts.map(duct => {
    if (duct.id !== id || (!duct.slick && !duct.beltSides)) return duct;
    const sides = Array.from({ length: count }, (_, side) => from(side));
    const slick = duct.slick ? sides.flatMap((old, side) => (old !== undefined && duct.slick!.includes(old) ? [side] : [])) : [];
    const all = Math.abs(duct.belt ?? 0);
    const belts = duct.beltSides ? sides.map(old => (old === undefined ? all : duct.beltSides![old] ?? all)) : [];
    while (belts.length && Math.abs(belts.at(-1)! - all) < 1e-6) belts.pop();
    const next = { ...duct, slick, beltSides: belts } as Record<string, unknown>;
    if (!slick.length) delete next.slick;
    if (!belts.length) delete next.beltSides;
    return next as typeof duct;
  }) };
}

/** What a duct carries at places of its sides (openings, inside hatches), each moved with its side or gone. */
type Placed = { readonly side: number; readonly at: number };
export function movePlaced<D extends FloorPlan['ducts'][number]>(duct: D, move: (item: Placed) => Placed | undefined): D {
  const all = <T extends Placed>(list: readonly T[]) => list.flatMap(item => {
    const to = move(item);
    return to ? [{ ...item, side: to.side, at: Math.round(to.at * 1000) / 1000 }] : [];
  });
  return { ...duct, ...(duct.openings ? { openings: all(duct.openings) } : {}), ...(duct.hatches ? { hatches: all(duct.hatches) } : {}) };
}
const withPlaced = (plan: FloorPlan, id: string, move: (item: Placed) => Placed | undefined): FloorPlan => ({ ...plan, ducts: plan.ducts.map(item => (item.id === id ? movePlaced(item, move) : item)) });

/** A point added on a side of a duct (PL-19), where it was clicked: the side is cut in two, at the height of its start. */
export function insertDuctPoint(input: FloorPlanInput, id: string, side: number, at: Point): { plan: FloorPlan; index: number } | { reason: string } {
  const duct = parsedPlan(input).ducts.find(item => item.id === id);
  const a = duct?.points[side];
  const b = duct?.points[side + 1];
  if (!duct || !a || !b) return { reason: 'Ce côté n’existe plus.' };
  // On the side itself: X or Z of the side, the other from the click, kept off its two ends.
  const alongX = Math.abs(a[1] - b[1]) < 1e-6;
  const [low, high] = alongX ? [Math.min(a[0], b[0]), Math.max(a[0], b[0])] : [Math.min(a[1], b[1]), Math.max(a[1], b[1])];
  const t = Math.min(high - 0.6, Math.max(low + 0.6, alongX ? at[0] : at[1]));
  if (high - low < 1.2) return { reason: 'Côté trop court pour un point de plus : il faut 60 cm de chaque côté.' };
  const point: Point = alongX ? [t, a[1]] : [a[0], t];
  const points = [...duct.points.slice(0, side + 1), point, ...duct.points.slice(side + 1)];
  const levels = duct.levels ? [...duct.levels.slice(0, side + 1), duct.levels[side]!, ...duct.levels.slice(side + 1)] : undefined;
  // The fans after the new point move one side on.
  const fans = duct.fans?.map(item => (item > side ? item + 1 : item));
  // Openings (PL-21): those after the new point move one side on, or onto its second half.
  const cut = Math.abs(t - (alongX ? a[0] : a[1]));
  const placed = (item: Placed): Placed => (item.side > side ? { ...item, side: item.side + 1 } : item.side === side && item.at > cut ? { side: side + 1, at: item.at - cut } : item);
  const parsed = parsedPlan(input);
  const extras = withSideExtras(parsed, id, points.length - 1, next => (next <= side ? next : next - 1));
  const made = setDuctLayout(withPlaced(extras, id, placed), id, { points, ...(levels ? { levels } : {}), ...(fans ? { fans } : {}) });
  return 'reason' in made ? made : { plan: made.plan, index: side + 1 };
}

/** A point taken off a duct (PL-19): an end (the duct is shorter), or a point in a straight line; a bend stays. */
export function removeDuctPoint(input: FloorPlanInput, id: string, index: number): { plan: FloorPlan } | { reason: string } {
  const duct = parsedPlan(input).ducts.find(item => item.id === id);
  if (!duct || !duct.points[index]) return { reason: 'Ce point n’existe plus.' };
  if (duct.points.length <= 2) return { reason: 'Un conduit garde au moins deux points : supprimez le conduit.' };
  const before = duct.points[index - 1];
  const after = duct.points[index + 1];
  if (before && after && Math.abs(before[0] - after[0]) > 1e-6 && Math.abs(before[1] - after[1]) > 1e-6) return { reason: 'Un coin ne se retire pas : déplacez-le, ou retirez un point en ligne droite.' };
  const points = duct.points.filter((_, at) => at !== index);
  const levels = duct.levels?.filter((_, at) => at !== index);
  // Fans: the side that disappears loses its fan, the ones after it move back.
  const gone = index === 0 ? 0 : index - 1;
  const fans = duct.fans?.filter(item => item !== gone || (index > 0 && index < duct.points.length - 1)).map(item => (item > gone ? item - 1 : item)).filter(item => item < points.length - 1);
  // Openings (PL-21): on a straight point taken off, the second side's go onto the first; at an end, the end side's go.
  const first = index === 0;
  const last = index === duct.points.length - 1;
  const firstLength = !first && !last ? Math.hypot(duct.points[index]![0] - duct.points[index - 1]![0], duct.points[index]![1] - duct.points[index - 1]![1]) : 0;
  const placed = (item: Placed): Placed | undefined => {
    if (first) return item.side === 0 ? undefined : { ...item, side: item.side - 1 };
    if (last) return item.side === index - 1 ? undefined : item;
    return item.side < index ? item : { side: item.side - 1, at: item.side === index ? item.at + firstLength : item.at };
  };
  const plan = withSideExtras(parsedPlan(input), id, points.length - 1, next => (next < gone ? next : next + 1));
  const base = withPlaced(plan, id, placed);
  return setDuctLayout(base, id, { points, ...(levels ? { levels } : {}), ...(fans ? { fans: [...new Set(fans)] } : {}) });
}

/**
 * A duct made longer from one of its ends (lot CONDUITS-3, greg 2026-12-19 « édition beaucoup plus
 * simple »): `added` the new points after that end (the end itself not repeated), `levels` their
 * heights. The duct keeps its id, ends (hatch, dead end, teleport), openings and fans; laid from its
 * start, the sides it already had move on by the points added. When the old end now stands in a
 * straight line, it is taken off (one side instead of two).
 */
export function extendDuct(input: FloorPlanInput, id: string, end: 0 | 1, added: readonly Point[], levels: readonly number[]): { plan: FloorPlan } | { reason: string } {
  const plan = parsedPlan(input);
  const duct = plan.ducts.find(item => item.id === id);
  if (!duct) return { reason: 'Ce conduit n’existe plus.' };
  if (!added.length) return { plan };
  const own = duct.points.map((_, index) => duct.levels?.[index] ?? ductElevation(duct));
  const tip = end ? own.length - 1 : 0;
  const extra = added.map((_, index) => levels[index] ?? own[tip] ?? 0);
  // Its end, the point before it and the first point added in a straight line at one height: the
  // end is taken off (one side instead of two).
  const inner = duct.points[end ? tip - 1 : 1]!;
  const joint = duct.points[tip]!;
  const next = added[0]!;
  const straight = (Math.abs(inner[0] - next[0]) < EPS || Math.abs(inner[1] - next[1]) < EPS)
    && Math.sign(joint[0] - inner[0]) === Math.sign(next[0] - joint[0]) && Math.sign(joint[1] - inner[1]) === Math.sign(next[1] - joint[1])
    && Math.abs((own[end ? tip - 1 : 1] ?? 0) - (own[tip] ?? 0)) < EPS && Math.abs((extra[0] ?? 0) - (own[tip] ?? 0)) < EPS;
  const keep = straight ? duct.points.filter((_, index) => index !== tip) : duct.points;
  const keepLevels = straight ? own.filter((_, index) => index !== tip) : own;
  const points = end ? [...keep, ...added] : [...[...added].reverse(), ...keep];
  const allLevels = end ? [...keepLevels, ...extra] : [...[...extra].reverse(), ...keepLevels];
  // Laid from its start, the sides it had move on by the points added (less one when merged; the
  // side merged into a longer one keeps its openings, further along).
  const shift = end ? 0 : straight ? added.length - 1 : added.length;
  const longer = straight && !end ? Math.hypot(added[0]![0] - joint[0], added[0]![1] - joint[1]) : 0;
  const fans = duct.fans?.map(item => item + shift);
  const extras = withSideExtras(plan, id, points.length - 1, side => (side - shift >= 0 && side - shift < duct.points.length - 1 ? side - shift : undefined));
  const base = withPlaced(extras, id, item => ({ side: item.side + shift, at: item.side === 0 ? item.at + longer : item.at }));
  const flat = allLevels.every(value => Math.abs(value) < EPS);
  return setDuctLayout(base, id, { points, ...(flat && !duct.levels ? {} : { levels: allLevels }), ...(fans ? { fans } : {}) });
}

/**
 * A duct measured from the floor of a storey under its own (lot CONDUITS-15): it stays where it is,
 * and may then go down to that storey.
 */
export function withDuctStorey(input: FloorPlanInput, id: string, storey: number): FloorPlan {
  const plan = parsedPlan(input);
  return { ...plan, ducts: plan.ducts.map(duct => {
    if (duct.id !== id || (duct.storey ?? 0) <= storey) return duct;
    const up = storeyElevation(plan, duct.storey ?? 0) - storeyElevation(plan, storey);
    const { storey: _storey, elevation: _elevation, ...rest } = duct;
    void _storey;
    void _elevation;
    return { ...rest, levels: ductLevels(duct).map(level => round(level + up)), ...(storey ? { storey } : {}) };
  }) };
}

/** A duct at another inside width (lot CONDUITS-11). */
export const setDuctWidth = (input: FloorPlanInput, id: string, width: number) => setDuctLayout(input, id, { width });

/** A duct at another inside height (PL-10b-1). */
export const setDuctHeight = (input: FloorPlanInput, id: string, height: number) => setDuctLayout(input, id, { height });

/** How far from a point its softened crease starts on each side (lot CONDUITS-7b, m). */
export const SOFTEN_REACH = 0.8;
/**
 * The crease at point `index` of a duct softened (lot CONDUITS-7b, greg 2026-12-20 « succession de
 * plans pas trop brute pour joueur/caméra »): where two sides in a straight line climb at different
 * grades, the point gives way to two points `SOFTEN_REACH` on each side of it, joined by a slope
 * of the mean grade; each crease turns by half as much. Done again, it softens further.
 */
export function softenDuctPoint(input: FloorPlanInput, id: string, index: number): { plan: FloorPlan; index: number } | { reason: string } {
  const plan = parsedPlan(input);
  const duct = plan.ducts.find(item => item.id === id);
  const [a, p, b] = [duct?.points[index - 1], duct?.points[index], duct?.points[index + 1]];
  if (!duct || !a || !p || !b) return { reason: 'Choisissez un point entre deux côtés du conduit.' };
  const axis = Math.abs(a[1] - p[1]) < EPS && Math.abs(p[1] - b[1]) < EPS ? 0 : Math.abs(a[0] - p[0]) < EPS && Math.abs(p[0] - b[0]) < EPS ? 1 : undefined;
  if (axis === undefined) return { reason: 'Un coin ne s’adoucit pas : seulement un point entre deux côtés en ligne droite.' };
  const levels = duct.points.map((_, at) => duct.levels?.[at] ?? ductElevation(duct));
  const [first, second] = [Math.abs(p[axis] - a[axis]), Math.abs(b[axis] - p[axis])];
  const [g1, g2] = [(levels[index]! - levels[index - 1]!) / first, (levels[index + 1]! - levels[index]!) / second];
  if (Math.abs(g1 - g2) < 0.02) return { reason: 'Les deux côtés montent déjà de la même pente : rien à adoucir.' };
  const reach = round(Math.min(SOFTEN_REACH, first - 0.6, second - 0.6));
  if (reach < 0.3 - EPS) return { reason: 'Côtés trop courts pour adoucir ce point : il faut 90 cm de chaque côté.' };
  const way = Math.sign(b[axis] - p[axis]);
  const at = (shift: number): Point => (axis === 0 ? [round(p[0] + shift), p[1]] : [p[0], round(p[1] + shift)]);
  const points = [...duct.points.slice(0, index), at(-way * reach), at(way * reach), ...duct.points.slice(index + 1)];
  const next = [...levels.slice(0, index), round(levels[index]! - g1 * reach), round(levels[index]! + g2 * reach), ...levels.slice(index + 1)];
  // The sides after the point move on by one; the new middle side continues the first one.
  const fans = duct.fans?.map(item => (item >= index ? item + 1 : item));
  const extras = withSideExtras(plan, id, points.length - 1, side => (side < index ? side : side === index ? index - 1 : side - 1));
  const base = { ...extras, ducts: extras.ducts.map(item => (item.id === id ? { ...movePlaced(item, one => (one.side >= index ? { side: one.side + 1, at: one.side === index ? Math.max(0, one.at - reach) : one.at } : one)), incline: true as const } : item)) };
  const made = setDuctLayout(base, id, { points, levels: next, ...(fans ? { fans } : {}) });
  return 'reason' in made ? made : { plan: made.plan, index };
}

/** The hatches inside a duct (lot CONDUITS-23) replaced: checked with the plan, or the reason they cannot be. */
export function setDuctGates(input: FloorPlanInput, id: string, hatches: NonNullable<FloorPlan['ducts'][number]['hatches']>): { plan: FloorPlan } | { reason: string } {
  const plan = parsedPlan(input);
  if (!plan.ducts.some(item => item.id === id)) return { reason: 'Ce conduit n’existe plus.' };
  return checked(() => ({ ...plan, ducts: plan.ducts.map(item => {
    if (item.id !== id) return item;
    const { hatches: _old, ...rest } = item;
    void _old;
    return hatches.length ? { ...rest, hatches: [...hatches] } : rest;
  }) }));
}
