import { checkFloorPlan, moveRoom, moveWall, planSegments, roomAt, roomRects, type Segment, type WallRun } from './floor-plan';
import { interpretStroke, mergeRooms, nextId, roomOfRects, segmentAt } from './floor-plan-ops';
import { storeyCount, storeyLabel, storeyPlan } from './floor-plan-storeys';
import { intersection, type Rect } from './plan-rects';
import { floorPlanSchema, MAX_STOREY, type FloorPlan } from './room';
import { outlineSides } from './floor-plan-voids';

/*
 * The rooms shaped in the 3D view (outil « Pièces », lots PIECES-4 to PIECES-6, greg 2026-12-18:
 * « impossible de créer des étages ou de gérer la hauteur de chaque pièce ; du mal pour créer une
 * map avec plusieurs pièces au même niveau »). Pure operations on the floor plan, tested alone:
 * - a storey added on top, its first room the footprint of a room under it, or the top storey removed;
 * - a rectangle drawn near a room set against its wall (no gap, no notch by mistake);
 * - a room drawn against another one linked to it by an opening in their common wall.
 */

type Point = readonly [number, number];
const EPS = 1e-6;
const fixed = (value: number) => Math.round(value * 1000) / 1000;
const snap = (value: number, step: number) => (step > 0 ? Math.round(value / step) * step : value);
/** Most storeys of a plan (schema: three). */
export const MAX_STOREYS = MAX_STOREY + 1;

/** How a new room is joined to the room it touches. */
export type RoomLink = 'passage' | 'door' | 'none';

/**
 * A storey added on top of the plan (PIECES-4), with a first room over the footprint of `roomId`
 * (a room of the storey under it; the largest one when it is not given): an empty storey is a
 * problem of the plan, and building over a room below is what an author does first.
 */
export function addStoreyOnTop(whole: FloorPlan, roomId?: string): { plan: FloorPlan; storey: number; room: string } | { reason: string } {
  const count = storeyCount(whole);
  if (count >= MAX_STOREYS) return { reason: `${MAX_STOREYS} étages au plus (rez-de-chaussée compris) : au-delà, le niveau dépasse le budget d’objets d’un PC modeste.` };
  const below = storeyPlan(whole, count - 1);
  const area = (room: FloorPlan['rooms'][number]) => roomRects(room).reduce((sum, item) => sum + item.width * item.depth, 0);
  const model = below.rooms.find(item => item.id === roomId) ?? [...below.rooms].sort((a, b) => area(b) - area(a))[0];
  if (!model) return { reason: 'L’étage du dessous n’a aucune pièce.' };
  const id = nextId('piece', whole.rooms);
  const labels = whole.storeys ?? [{ label: storeyLabel(whole, 0) }];
  const name = model.label.replace(/ \(étage \d+\)$/, '');
  const room = { ...model, id, label: `${name.slice(0, 40 - ` (étage ${count})`.length)} (étage ${count})`, storey: count } as FloorPlan['rooms'][number] & { storey: number };
  // The new floor stands on the slab: no raised floor copied up.
  delete (room as { raise?: number }).raise;
  const plan = floorPlanSchema.parse({ ...whole, storeys: [...labels, { label: `Étage ${count}` }], rooms: [...whole.rooms, room] });
  const before = new Set(checkFloorPlan(whole));
  const added = checkFloorPlan(plan).filter(issue => !before.has(issue));
  return added.length ? { reason: added[0]! } : { plan, storey: count, room: id };
}

/** The top storey removed (PIECES-4) with all it holds, the stairs up to it and its floor hatches. */
export function removeTopStorey(whole: FloorPlan): { plan: FloorPlan; storey: number } | { reason: string } {
  const count = storeyCount(whole);
  if (count < 2) return { reason: 'Le rez-de-chaussée reste : il n’y a pas d’étage à retirer.' };
  const top = count - 1;
  const of = (item: { readonly storey?: number | undefined }) => item.storey ?? 0;
  const keep = (item: { readonly storey?: number | undefined }) => of(item) !== top;
  const ducts = whole.ducts.filter(keep);
  const ids = new Set(ducts.map(duct => duct.id));
  const { storeys: labels = [], hatches = [], lifts = [], wells = [], ...rest } = whole;
  const plan = floorPlanSchema.parse({
    ...rest, ...(count > 2 ? { storeys: labels.slice(0, -1) } : {}),
    ...(hatches.some(item => item.storey !== top) ? { hatches: hatches.filter(item => item.storey !== top) } : {}),
    ...(lifts.some(item => item.storey !== top) ? { lifts: lifts.filter(item => item.storey !== top) } : {}),
    ...(wells.some(item => item.storey !== top) ? { wells: wells.filter(item => item.storey !== top) } : {}),
    rooms: whole.rooms.filter(keep), pillars: whole.pillars.filter(keep), lamps: whole.lamps.filter(keep), partitions: whole.partitions.filter(keep),
    ducts, doors: whole.doors.filter(keep), portals: whole.portals.filter(portal => ids.has(portal.from) && ids.has(portal.to)),
    // Stairs of the storey under it led up to it.
    stairs: whole.stairs.filter(item => of(item) < top - 1),
  });
  return { plan, storey: top - 1 };
}

/** The rectangle between two ground points (each side on the grid when `step` is given). */
export function rectBetween(a: Point, b: Point, step = 0): Rect {
  const [x0, x1] = [fixed(snap(Math.min(a[0], b[0]), step)), fixed(snap(Math.max(a[0], b[0]), step))];
  const [z0, z1] = [fixed(snap(Math.min(a[1], b[1]), step)), fixed(snap(Math.max(a[1], b[1]), step))];
  return { x: x0, z: z0, width: fixed(x1 - x0), depth: fixed(z1 - z0) };
}

/**
 * A rectangle drawn near rooms (PIECES-6): each side within `reach` of a wall facing it (its line,
 * over part of the side's length) is set on that wall, so that two rooms share it with no gap.
 * Says which sides were set.
 */
export function snapToWalls(plan: FloorPlan, rect: Rect, reach = 0.45, step = 0): { rect: Rect; snapped: number } {
  const segments = planSegments(plan).filter(item => item.before || item.after);
  let [x0, x1, z0, z1] = [rect.x, rect.x + rect.width, rect.z, rect.z + rect.depth];
  let snapped = 0;
  // A side along X (z constant) meets walls along X; a side along Z meets walls along Z.
  const nearest = (axis: 'x' | 'z', line: number, from: number, to: number) => {
    let best: Segment | undefined;
    for (const item of segments) {
      if (item.axis !== axis || item.to <= from + EPS || item.from >= to - EPS) continue;
      if (Math.abs(item.line - line) <= reach && (!best || Math.abs(item.line - line) < Math.abs(best.line - line))) best = item;
    }
    return best?.line;
  };
  // A side set on a wall stays there; the others go on the grid.
  const set = (value: number | undefined, old: number) => {
    if (value === undefined) return fixed(snap(old, step));
    if (Math.abs(value - old) > EPS) snapped++;
    return value;
  };
  z0 = set(nearest('x', z0, x0, x1), z0);
  z1 = set(nearest('x', z1, x0, x1), z1);
  x0 = set(nearest('z', x0, z0, z1), x0);
  x1 = set(nearest('z', x1, z0, z1), x1);
  return { rect: { x: fixed(x0), z: fixed(z0), width: fixed(x1 - x0), depth: fixed(z1 - z0) }, snapped };
}

/**
 * A room slid near others (FINITION-1, docs/190), as a rectangle drawn near them: within `reach` of a
 * wall facing it, it is set against that wall, and its other sides line up with the room it now
 * touches. Left 5 cm apart, two rooms look joined and the door between them leads nowhere.
 * Gives the shift to apply.
 */
export function glueRoomMove(plan: FloorPlan, roomId: string, shift: Point, step = 0, reach = 0.45): { shift: Point; glued: boolean } {
  const room = plan.rooms.find(item => item.id === roomId);
  const others = plan.rooms.filter(item => item.id !== roomId).flatMap(roomRects);
  if (!room || !others.length) return { shift, glued: false };
  const own = roomRects(room);
  const at = [shift[0], shift[1]] as [number, number];
  const start = ['x', 'z'] as const;
  const size = ['width', 'depth'] as const;
  /** The smallest shift along `axis` that brings a side onto a side of a room facing it; `flush`: sides of the same hand, of a room touched. */
  const nearest = (axis: 0 | 1, flush: boolean) => {
    const across = axis === 0 ? 1 : 0;
    let best: number | undefined;
    for (const part of own) for (const other of others) {
      const from = part[start[across]] + at[across];
      const gap = Math.max(from, other[start[across]]) - Math.min(from + part[size[across]], other[start[across]] + other[size[across]]);
      if (flush ? Math.abs(gap) > 1e-3 : gap > -EPS) continue;
      const [low, high] = [part[start[axis]] + at[axis], part[start[axis]] + at[axis] + part[size[axis]]];
      const [otherLow, otherHigh] = [other[start[axis]], other[start[axis]] + other[size[axis]]];
      for (const move of flush ? [otherLow - low, otherHigh - high] : [otherHigh - low, otherLow - high]) {
        if (Math.abs(move) <= reach && (best === undefined || Math.abs(move) < Math.abs(best))) best = move;
      }
    }
    return best;
  };
  // The nearest wall first; then a second one it still faces (the corner of an L), else the sides line up.
  const [x, z] = [nearest(0, false), nearest(1, false)];
  if (x === undefined && z === undefined) return { shift, glued: false };
  const first = z === undefined || (x !== undefined && Math.abs(x) <= Math.abs(z)) ? 0 : 1;
  const second = first === 0 ? 1 : 0;
  at[first] = fixed(at[first] + (first === 0 ? x : z)!);
  const line = nearest(second, false) ?? nearest(second, true);
  at[second] = fixed(line === undefined ? snap(at[second], step) : at[second] + line);
  return { shift: at, glued: true };
}

/** The walls a room shares with the other rooms of its storey's plan, longest first. */
export function sharedWalls(plan: FloorPlan, roomId: string): { segment: Segment; other: string; length: number }[] {
  return planSegments(plan).flatMap(segment => {
    if (segment.kind !== 'wall' || !segment.before || !segment.after) return [];
    const [a, b] = [segment.before.id, segment.after.id];
    if (a !== roomId && b !== roomId) return [];
    return [{ segment, other: a === roomId ? b : a, length: fixed(segment.to - segment.from) }];
  }).sort((p, q) => q.length - p.length);
}

/**
 * Openings between a room and each room it touches (PIECES-6): in the middle of the longest wall
 * they share (1.2 m long at least), a passage or a door. An opening refused by the plan's check is
 * left out (the rooms stay apart, the reason is said).
 */
export function linkRoom(plan: FloorPlan, roomId: string, link: RoomLink, among: (other: string) => boolean = () => true): { plan: FloorPlan; linked: string[]; refused?: string } {
  if (link === 'none') return { plan, linked: [] };
  let next = plan;
  const linked: string[] = [];
  let refused: string | undefined;
  const done = new Set<string>();
  for (const wall of sharedWalls(plan, roomId)) {
    if (done.has(wall.other) || wall.length < 1.2 - EPS || !among(wall.other)) continue;
    done.add(wall.other);
    const middle = (wall.segment.from + wall.segment.to) / 2;
    const at: Point = wall.segment.axis === 'x' ? [middle, wall.segment.line] : [wall.segment.line, middle];
    const made = interpretStroke(next, at, at, { step: 0.05, reach: 0.05, click: 0.3, opening: link, width: 0.9 });
    if (made.kind === 'opening') {
      next = made.plan;
      linked.push(wall.other);
    } else if (made.kind === 'invalid') refused ??= made.reason;
  }
  return refused ? { plan: next, linked, refused } : { plan: next, linked };
}

/** The way into a stairwell in its shaft (docs/252): its middle on the wall, which runs along `axis`, and its width. */
export interface CoreWay { readonly x: number; readonly z: number; readonly axis: 'x' | 'z'; readonly width: number }

/** That way opened onto the room it gives on, if any (`roomId`: one of the two rooms it joins): right in front of the lane, whatever the grid. */
export function linkWay(plan: FloorPlan, way: CoreWay, link: RoomLink, roomId: string): ReturnType<typeof linkRoom> {
  if (link === 'none') return { plan, linked: [] };
  const along = way[way.axis];
  const wall = sharedWalls(plan, roomId).find(({ segment }) => segment.axis === way.axis && Math.abs(segment.line - way[way.axis === 'x' ? 'z' : 'x']) < 1e-3
    && segment.from <= along - way.width / 2 + 1e-3 && segment.to >= along + way.width / 2 - 1e-3);
  if (!wall) return { plan, linked: [] };
  const at: Point = [way.x, way.z];
  const made = interpretStroke(plan, at, at, { step: 0.002, reach: 0.05, click: 0.3, opening: link, width: way.width });
  if (made.kind === 'invalid') return { plan, linked: [], refused: made.reason };
  return made.kind === 'opening' ? { plan: made.plan, linked: [wall.other] } : { plan, linked: [] };
}

/** The doors `plan` has over `before`, as a lift's landing doors (ASC-1): two sliding leaves that open when the cabin is there. */
export function withLandingDoors(before: FloorPlan, plan: FloorPlan): FloorPlan {
  const known = new Set(before.doors.map(door => door.id));
  return floorPlanSchema.parse({ ...plan, doors: plan.doors.map(door => (known.has(door.id) ? door : { ...door, kind: 'door' as const, look: 'elevator' as const, motion: 'slide2' as const, auto: false, frame: 'metal' as const })) });
}

/**
 * LIENS-12 (docs/140): a stairwell or a lift is a way through, so a room drawn against it is always
 * joined to it, solid walls chosen or not. `lifts`: the cores that hold a lift (landing doors).
 */
function joinCores(plan: FloorPlan, roomId: string, link: RoomLink, lifts: ReadonlySet<string>, ways: ReadonlyMap<string, CoreWay>) {
  const coreOf = (id: string) => plan.rooms.find(room => room.id === id)?.core;
  const kind = link === 'none' ? 'passage' : link;
  let stairs = linkRoom(plan, roomId, kind, id => { const core = coreOf(id); return core !== undefined && !lifts.has(core) && !ways.has(core); });
  // A stairwell in its shaft opens in front of its lane only (docs/252).
  for (const [core, way] of ways) {
    const shaft = plan.rooms.find(room => room.core === core);
    if (!shaft || !sharedWalls(stairs.plan, shaft.id).some(wall => wall.other === roomId)) continue;
    const made = linkWay(stairs.plan, way, kind, shaft.id);
    const refused = stairs.refused ?? made.refused;
    stairs = { plan: made.plan, linked: [...stairs.linked, ...(made.linked.length ? [shaft.id] : [])], ...(refused ? { refused } : {}) };
  }
  const landings = linkRoom(stairs.plan, roomId, 'door', id => { const core = coreOf(id); return core !== undefined && lifts.has(core); });
  const refused = stairs.refused ?? landings.refused;
  return { plan: landings.linked.length ? withLandingDoors(stairs.plan, landings.plan) : landings.plan, cores: [...stairs.linked, ...landings.linked], ...(refused ? { refused } : {}) };
}

/** How near a wall a stroke begins on it (m), as the pen of the plan. */
const ON_WALL = 0.3;

/**
 * A room drawn from outside the rooms of a storey's plan (PIECES-6), or from one of their walls: set against the walls near
 * its sides, then linked to the rooms it touches. Undefined when the rectangle still overlaps a
 * room (the pen of the plan decides then: a notch, a room grown…).
 */
export function roomBeside(plan: FloorPlan, a: Point, b: Point, step: number, link: RoomLink, lifts: ReadonlySet<string> = new Set(), ways: ReadonlyMap<string, CoreWay> = new Map()): { plan: FloorPlan; id: string; linked: string[]; cores: string[]; refused?: string; rect: Rect } | { reason: string; rect: Rect } | undefined {
  // Begun on a wall and drawn away from it: a room set against that wall, as if begun just behind it.
  const wall = roomAt(plan, b[0], b[1]) ? undefined : segmentAt(plan, a, ON_WALL);
  if (wall) a = wall.axis === 'x' ? [a[0], wall.line] : [wall.line, a[1]];
  else if (roomAt(plan, a[0], a[1])) return undefined;
  const { rect } = snapToWalls(plan, rectBetween(a, b), 0.45, step);
  if (plan.rooms.some(room => roomRects(room).some(part => {
    const common = intersection(part, rect);
    return common && common.width > EPS && common.depth > EPS;
  }))) return undefined;
  if (rect.width < 1 - EPS || rect.depth < 1 - EPS) return { reason: 'Pièce trop petite : 1 m de côté au moins.', rect };
  const made = roomOfRects(plan, [rect]);
  if (made.kind !== 'room') return { reason: made.kind === 'invalid' ? made.reason : 'Pièce impossible ici.', rect };
  const joined = joinCores(made.plan, made.id, link, lifts, ways);
  const others = linkRoom(joined.plan, made.id, link, id => joined.plan.rooms.find(room => room.id === id)?.core === undefined);
  return { ...joined, ...others, id: made.id, rect };
}

/** Every room a straight wall bounds, on either side (PIECES-10). */
export function wallRooms(plan: FloorPlan, run: WallRun): string[] {
  const ids = new Set<string>();
  for (const item of planSegments(plan)) {
    if (item.axis !== run.axis || Math.abs(item.line - run.line) > 1e-6 || item.from < run.from - 1e-6 || item.to > run.to + 1e-6) continue;
    if (item.before) ids.add(item.before.id);
    if (item.after) ids.add(item.after.id);
  }
  return [...ids];
}

/** The two rooms a straight wall stands between, when it parts exactly two (PIECES-10). */
export function roomsOfWall(plan: FloorPlan, run: WallRun): readonly [string, string] | undefined {
  const between = planSegments(plan).filter(item => item.axis === run.axis && Math.abs(item.line - run.line) < 1e-6
    && item.from >= run.from - 1e-6 && item.to <= run.to + 1e-6 && item.before && item.after);
  const pairs = [...new Set(between.map(item => `${item.before!.id}|${item.after!.id}`))];
  return pairs.length === 1 ? pairs[0]!.split('|') as unknown as readonly [string, string] : undefined;
}

/**
 * A wall taken away (PIECES-10, as « Supprimer le mur » of the plan): its two rooms become one,
 * the first one's name and style kept. A wall on the outside, or between more than two rooms, stays.
 */
export function removeWall(plan: FloorPlan, run: WallRun): { plan: FloorPlan; room: string } | { reason: string } {
  const rooms = roomsOfWall(plan, run);
  if (!rooms) return { reason: 'Ce mur sépare plusieurs pièces ou donne sur l’extérieur : il reste. Pour changer la forme d’une pièce, glissez ses murs ou tracez une « Nouvelle pièce » depuis elle.' };
  try {
    return { plan: mergeRooms(plan, rooms[0], rooms[1]), room: rooms[0] };
  } catch (error) {
    return { reason: error instanceof Error ? error.message : String(error) };
  }
}

/**
 * A room given a width or a depth in figures (PIECES-13): its east (or south) wall moved, as a drag
 * of that wall does (a room against it follows). Refused under 1 m, or when the plan's check finds
 * a problem it did not have.
 */
export function resizeRoom(plan: FloorPlan, roomId: string, size: { width?: number; depth?: number }): { plan: FloorPlan } | { reason: string } {
  let next = plan;
  if (!plan.rooms.some(item => item.id === roomId)) return { reason: 'Cette pièce n’existe plus.' };
  for (const [key, value] of Object.entries(size) as ['width' | 'depth', number | undefined][]) {
    const current = next.rooms.find(item => item.id === roomId)!;
    if (value === undefined || Math.abs(value - current[key]) < 1e-6) continue;
    if (!(value >= 1)) return { reason: 'Une pièce fait au moins 1 m de côté.' };
    const room = next.rooms.find(item => item.id === roomId)!;
    // Only this room's side of the wall moves (a room further along the same line stays as it is).
    const run: WallRun = key === 'width' ? { axis: 'z', line: room.x + room.width, from: room.z, to: room.z + room.depth } : { axis: 'x', line: room.z + room.depth, from: room.x, to: room.x + room.width };
    try {
      next = moveWall(next, run, Math.round(((key === 'width' ? room.x : room.z) + value) * 1000) / 1000);
    } catch (error) {
      return { reason: error instanceof Error ? error.message : String(error) };
    }
  }
  const before = new Set(checkFloorPlan(plan));
  const added = checkFloorPlan(next).find(problem => !before.has(problem));
  return added ? { reason: added } : { plan: next };
}

/** A room put at `x`, `z` (its north-west corner) with its doors, pillars and lamps; refused as `resizeRoom` is. */
export function placeRoom(plan: FloorPlan, roomId: string, at: { x?: number; z?: number }): { plan: FloorPlan } | { reason: string } {
  const room = plan.rooms.find(item => item.id === roomId);
  if (!room) return { reason: 'Cette pièce n’existe plus.' };
  const next = moveRoom(plan, roomId, at.x ?? room.x, at.z ?? room.z);
  const before = new Set(checkFloorPlan({ ...plan, stairs: [] }));
  const added = checkFloorPlan({ ...next, stairs: [] }).find(problem => !before.has(problem));
  return added ? { reason: added } : { plan: next };
}

/**
 * The floor outline of a storey's rooms and their corners (PIECES-17, greg 2026-12-18: « faire
 * apparaître des points et lignes pour le tracé des murs […] afficher les points des angles déjà
 * dessinés, au niveau du sol »): what the tool draws at the storey's floor, and where a stroke snaps.
 */
export function planOutline(plan: FloorPlan): { sides: ReturnType<typeof outlineSides>; corners: Point[] } {
  const sides = plan.rooms.flatMap(room => outlineSides(roomRects(room)));
  const corners: Point[] = [];
  for (const side of sides) {
    for (const along of [side.from, side.to]) {
      const point: Point = side.axis === 'x' ? [along, side.line] : [side.line, along];
      if (!corners.some(other => Math.abs(other[0] - point[0]) < EPS && Math.abs(other[1] - point[1]) < EPS)) corners.push(point);
    }
  }
  return { sides, corners };
}

/** The corner nearest a point within `reach` (m), if any. */
export function nearCorner(corners: readonly Point[], point: Point, reach: number): Point | undefined {
  let best: Point | undefined;
  let distance = reach;
  for (const corner of corners) {
    const gap = Math.hypot(corner[0] - point[0], corner[1] - point[1]);
    if (gap <= distance) [best, distance] = [corner, gap];
  }
  return best;
}

/**
 * Where the rooms of a wall go while it is dragged (PIECES-18: « on ne voit pas l'emplacement
 * final du mur avant de relâcher »): their rectangles once the wall stands on `line`, and whether
 * the plan takes it.
 */
export function wallPreview(plan: FloorPlan, run: WallRun, line: number): { rects: Rect[]; ok: boolean } {
  const ids = wallRooms(plan, run);
  const before = new Set(checkFloorPlan(plan));
  try {
    const next = moveWall(plan, run, line);
    return { rects: next.rooms.filter(room => ids.includes(room.id)).flatMap(room => roomRects(room)), ok: checkFloorPlan(next).every(problem => before.has(problem)) };
  } catch {
    return { rects: [], ok: false };
  }
}
