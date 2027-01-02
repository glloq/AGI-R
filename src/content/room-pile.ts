import { isWindow } from './windows';
import { checkFloorPlan, leadsNowhere, moveRoom, moveWall, partitionRoom, planSegments, restyleDoor, roomAt, type WallRun } from './floor-plan';
import { nextId } from './floor-plan-ops';
import { storeyCount, storeyPlan, tallRoomOf, withStorey } from './floor-plan-storeys';
import { floorPlanSchema, type FloorPlan } from './room';
import { accepted, roomOntoStoreys, roomTopStorey, withoutEmptyTop, type Made } from './room-levels';
import { roomRects } from './room-rects';
import { coresBehind, onEdge, stairsInRooms, withCarried, type Carried } from './stairs-rooms';
import { opensBothWays, stackRoom } from './room-stack';
import { linkRoom, resizeRoom, wallRooms, type RoomLink } from './rooms-in-view';

/*
 * A room on several storeys set as one (lot PIECES-25, docs/205, greg 2026-12-28: « bien réfléchir l'UI
 * et UX pour création des pièces et la gestion de pièces superposées avec ouverture vers pièce commune »).
 * A pile is not recorded: it is the rooms of the same footprint, one right over the other. Moving,
 * resizing or removing one of them does it to all, unless the author asks for one storey (`alone`):
 * that one then has a footprint of its own and leaves the pile. Pure operations of the whole plan.
 */
type PlanRoom = FloorPlan['rooms'][number];
type PlanDoor = FloorPlan['doors'][number];
const GONE = 'Cette pièce n’existe plus.';
const storeyOf = (item: { readonly storey?: number | undefined }) => item.storey ?? 0;
const cents = (value: number) => Math.round(value * 100);
const thousandths = (value: number) => Math.round(value * 1000) / 1000;
const footprint = (room: PlanRoom) => roomRects(room).map(item => [item.x, item.z, item.width, item.depth].map(cents).join(' ')).sort().join(';');

export type RoomVolume = 'one' | 'tall' | 'pile';

/** The rooms of a pile, from the lowest up; the room alone when nothing like it is right over or under it. */
export function pileOf(plan: FloorPlan, id: string): string[] {
  const room = plan.rooms.find(item => item.id === id);
  if (!room) return [];
  const single = (item: PlanRoom) => !item.core && roomTopStorey(plan, item) === storeyOf(item);
  if (!single(room)) return [id];
  const shape = footprint(room);
  const at = (storey: number) => plan.rooms.find(item => storeyOf(item) === storey && single(item) && footprint(item) === shape)?.id;
  const ids = [id];
  for (let storey = storeyOf(room) - 1, below = at(storey); below; below = at(--storey)) ids.unshift(below);
  for (let storey = storeyOf(room) + 1, above = at(storey); above; above = at(++storey)) ids.push(above);
  return ids;
}

/** A room's volume and on how many storeys it stands. */
export function volumeOf(plan: FloorPlan, id: string): { kind: RoomVolume; count: number } {
  const room = plan.rooms.find(item => item.id === id);
  if (!room) return { kind: 'one', count: 1 };
  const top = roomTopStorey(plan, room);
  if (top > storeyOf(room)) return { kind: 'tall', count: top - storeyOf(room) + 1 };
  const count = pileOf(plan, id).length;
  return { kind: count > 1 ? 'pile' : 'one', count };
}

/** The name of a pile: its rooms' without « (étage 2) ». */
export const pileLabel = (room: Pick<PlanRoom, 'label'>) => room.label.replace(/ \(étage \d+\)$/, '');

/**
 * The openings that led from a room to another and no longer do, taken away: a wall moved elsewhere
 * leaves no passage onto the void. A door the author already had on an outside wall stays.
 */
function withoutDeadOpenings(before: FloorPlan, after: FloorPlan): { plan: FloorPlan; closed: number } {
  const dead = new Set<string>();
  for (let storey = 0; storey < storeyCount(before); storey++) {
    const [was, now] = [storeyPlan(before, storey), storeyPlan(after, storey)];
    const [old, next] = [planSegments(was), planSegments(now)];
    for (const door of was.doors) {
      if (leadsNowhere(was, door, old)) continue;
      const kept = now.doors.find(item => item.id === door.id);
      if (kept && (leadsNowhere(now, kept, next) || !next.some(item => item.door === kept))) dead.add(door.id);
    }
  }
  return { plan: dead.size ? { ...after, doors: after.doors.filter(door => !dead.has(door.id)) } : after, closed: dead.size };
}

/** Each storey's edit worked out on the plan as it is, then put together: no half-moved wall in between. */
function together(whole: FloorPlan, edits: ReadonlyMap<number, FloorPlan>, carried?: Carried): Made<{ closed: number }> {
  let plan = whole;
  for (const [storey, edited] of [...edits].sort(([a], [b]) => a - b)) plan = withStorey(plan, storey, edited);
  if (carried) plan = withCarried(whole, plan, carried);
  const done = withoutDeadOpenings(whole, plan);
  const kept = stairsInRooms(whole, done.plan);
  return 'reason' in kept ? kept : accepted(whole, kept.plan, { closed: done.closed });
}
const members = (whole: FloorPlan, id: string, alone: boolean) => (alone ? [id] : pileOf(whole, id)).map(item => whole.rooms.find(room => room.id === item)!);

/** A room, its whole pile with it, moved on the ground with its openings, pillars, walls and lamps. */
export function movePile(whole: FloorPlan, id: string, dx: number, dz: number, alone = false): Made<{ closed: number }> {
  if (!whole.rooms.some(item => item.id === id)) return { reason: GONE };
  const edits = new Map<number, FloorPlan>();
  const moved = members(whole, id, alone);
  // Its stairwells and lifts come along, unless they also serve another room.
  const cores = coresBehind(whole, door => moved.some(room => storeyOf(room) === storeyOf(door) && roomRects(room).some(part => onEdge(part, door))));
  for (const room of moved) edits.set(storeyOf(room), moveRoom(storeyPlan(whole, storeyOf(room)), room.id, thousandths(room.x + dx), thousandths(room.z + dz)));
  return together(whole, edits, { cores, dx, dz });
}

/**
 * A wall of `storey` moved to another line, on every storey it stands on: those of the pile behind it, and
 * all those of a tall room beside it (one volume: its wall has one place).
 */
export function movePileWall(whole: FloorPlan, storey: number, run: WallRun, line: number, alone = false): Made<{ closed: number }> {
  const runs = new Map<number, WallRun>([[storey, run]]);
  const widen = (at: number, from: number, to: number) => {
    const known = runs.get(at);
    runs.set(at, { ...run, from: Math.min(known?.from ?? from, from), to: Math.max(known?.to ?? to, to) });
  };
  for (const id of wallRooms(storeyPlan(whole, storey), run)) {
    const room = tallRoomOf(whole, id) ?? whole.rooms.find(item => item.id === id);
    if (!room) continue;
    const top = roomTopStorey(whole, room);
    if (top > storeyOf(room)) for (let at = storeyOf(room); at <= top; at++) widen(at, run.from, run.to);
    else if (!alone) for (const other of members(whole, id, false)) {
      if (storeyOf(other) === storey) continue;
      // Along the pile only: another room of that storey, further along the same line, stays.
      const spans = roomRects(other).map(item => (run.axis === 'x' ? [item.x, item.x + item.width] : [item.z, item.z + item.depth]) as [number, number]);
      const [from, to] = [Math.max(run.from, Math.min(...spans.map(item => item[0]))), Math.min(run.to, Math.max(...spans.map(item => item[1])))];
      if (to - from > 1e-6) widen(storeyOf(other), from, to);
    }
  }
  const edits = new Map<number, FloorPlan>();
  try {
    for (const [at, own] of runs) edits.set(at, moveWall(storeyPlan(whole, at), own, line));
  } catch (error) {
    return { reason: error instanceof Error ? error.message : String(error) };
  }
  // A stairwell or a lift on that wall goes with it, the size it has.
  const cores = coresBehind(whole, door => {
    const own = runs.get(storeyOf(door));
    const [across, along] = run.axis === 'x' ? [door.z, door.x] : [door.x, door.z];
    return own !== undefined && Math.abs(across - run.line) < 0.05 && along > own.from - 1e-3 && along < own.to + 1e-3;
  });
  return together(whole, edits, { cores, dx: run.axis === 'z' ? line - run.line : 0, dz: run.axis === 'x' ? line - run.line : 0 });
}

/** A width or a depth in figures, for the whole pile (its east or south wall moves). */
export function resizePile(whole: FloorPlan, id: string, size: { width?: number; depth?: number }, alone = false): Made<{ closed: number }> {
  let made: Made<{ closed: number }> = { plan: whole, closed: 0 };
  for (const [key, value] of Object.entries(size) as ['width' | 'depth', number | undefined][]) {
    const room: PlanRoom | undefined = 'plan' in made ? made.plan.rooms.find(item => item.id === id) : undefined;
    if ('reason' in made) return made;
    if (!room) return { reason: GONE };
    if (value === undefined || Math.abs(value - room[key]) < 1e-6) continue;
    if (!(value >= 1)) return { reason: 'Une pièce fait au moins 1 m de côté.' };
    // A room of several rectangles keeps its own rule (`resizeRoom`): the side of its first one.
    if (room.parts?.length) {
      const sp = resizeRoom(storeyPlan(made.plan, storeyOf(room)), id, { [key]: value });
      if ('reason' in sp) return sp;
      made = together(made.plan, new Map([[storeyOf(room), sp.plan]]));
      continue;
    }
    const run: WallRun = key === 'width' ? { axis: 'z', line: thousandths(room.x + room.width), from: room.z, to: thousandths(room.z + room.depth) } : { axis: 'x', line: thousandths(room.z + room.depth), from: room.x, to: thousandths(room.x + room.width) };
    made = movePileWall(made.plan, storeyOf(room), run, thousandths((key === 'width' ? room.x : room.z) + value), alone);
  }
  return made;
}

/** A room taken out of its storey's plan, with its pillars, interior walls, lamps, and the openings that touch no other room. */
export function withoutRoom(plan: FloorPlan, roomId: string): FloorPlan {
  const gone = plan.rooms.find(item => item.id === roomId);
  if (!gone) return plan;
  const touches = (room: PlanRoom, door: PlanDoor) => roomRects(room).some(part => door.x >= part.x - 0.05 && door.x <= part.x + part.width + 0.05 && door.z >= part.z - 0.05 && door.z <= part.z + part.depth + 0.05);
  return { ...plan, rooms: plan.rooms.filter(item => item !== gone), pillars: plan.pillars.filter(item => roomAt(plan, item.x, item.z) !== gone),
    partitions: plan.partitions.filter(item => partitionRoom(plan, item) !== gone), lamps: plan.lamps.filter(item => roomAt(plan, item.x, item.z) !== gone),
    doors: plan.doors.filter(door => plan.rooms.some(item => item !== gone && touches(item, door))) };
}

function withoutRooms(whole: FloorPlan, ids: readonly string[]): Made<{ closed: number; removed: number }> {
  let plan = whole;
  for (const id of [...ids].reverse()) {
    const room = plan.rooms.find(item => item.id === id);
    if (!room) return { reason: GONE };
    const sp = storeyPlan(plan, storeyOf(room));
    if (!storeyOf(room) && sp.rooms.length < 2) return { reason: 'Le rez-de-chaussée garde au moins une pièce.' };
    plan = withStorey(plan, storeyOf(room), withoutRoom(sp, id));
  }
  const done = withoutDeadOpenings(whole, plan);
  return accepted(whole, withoutEmptyTop(whole, done.plan), { closed: done.closed, removed: ids.length });
}
/** A room removed, its whole pile with it; the storeys left empty on top go too. */
export const removePile = (whole: FloorPlan, id: string, alone = false) => withoutRooms(whole, members(whole, id, alone).filter(Boolean).map(room => room.id));

/**
 * What a room is made of: one storey, one tall volume, or the same room on each storey. `id` in the
 * answer is its lowest room. The rooms it opens onto go up as far when the pile
 * grows, and come down with it when nothing else is up there.
 */
export function setVolume(whole: FloorPlan, id: string, kind: RoomVolume, count: number): Made<{ id: string; closed: number; opened: number; raised: readonly string[]; lowered: readonly string[] }> {
  const pile = pileOf(whole, id);
  const base = whole.rooms.find(item => item.id === pile[0]);
  if (!base) return { reason: GONE };
  if (base.core) return { reason: 'Une cage d’escalier ou une gaine se règle avec ses étages (« Jusqu’à »).' };
  const now = volumeOf(whole, id);
  const wanted = kind === 'one' ? 1 : Math.max(1, count);
  let plan = whole;
  let closed = 0;
  let opened = 0;
  let raised: readonly string[] = [];
  const lowered: string[] = [];
  // Down first: a tall volume that becomes something else, the storeys of a pile no longer wanted.
  if (now.kind === 'tall' && kind !== 'tall') {
    const made = roomOntoStoreys(plan, base.id, storeyOf(base));
    if ('reason' in made) return made;
    plan = made.plan;
  }
  const keep = kind === 'pile' ? wanted : 1;
  if (pile.length > keep) {
    const made = withoutRooms(plan, pile.slice(keep));
    if ('reason' in made) return made;
    ({ plan, closed } = made);
    // The common room came up with the pile: it comes down with it, when no other room is up there.
    const old = storeyOf(base) + pile.length - 1;
    for (const side of sharedOpenings(whole, id)) {
      const room = whole.rooms.find(item => item.id === side.id)!;
      const highest = Math.max(storeyOf(base) + keep - 1, storeyOf(room), ...plan.rooms.filter(item => item.id !== room.id).map(item => roomTopStorey(plan, item)));
      if (kind === 'tall' || !rises(whole, room.id) || roomTopStorey(whole, room) !== old || highest >= old) continue;
      const down = roomOntoStoreys(plan, room.id, highest);
      if ('plan' in down) {
        plan = down.plan;
        lowered.push(side.label);
      }
    }
  }
  if (kind === 'tall') {
    const made = roomOntoStoreys(plan, base.id, storeyOf(base) + wanted - 1);
    if ('reason' in made) return made;
    plan = made.plan;
  } else if (kind === 'pile' && wanted > pile.length) {
    const made = stackRoom(plan, pile.at(-1)!, wanted - pile.length + 1, true);
    if ('reason' in made) return made;
    ({ plan, opened, raised } = made);
    // Solid walls, one room beside it: that is the common room, it goes up with the pile.
    const beside = sharedOpenings(plan, base.id);
    const alone = beside.length === 1 && !raised.length && missing(plan, base.id, beside[0]!.id).length ? beside[0]! : undefined;
    const common = alone && roomOntoStoreys(plan, alone.id, storeyOf(base) + wanted - 1);
    if (common && 'plan' in common) {
      plan = common.plan;
      raised = [alone.label];
    }
  }
  return { plan, id: base.id, closed, opened, raised, lowered };
}

/** An opening between a room and one beside it, at one storey: where it is or would be, and what it is. */
export interface SharedOpening { readonly storey: number; readonly room: string; readonly kind: RoomLink; readonly at: readonly [number, number]; /** One of the two rooms stops lower: opening here takes it up. */ readonly low?: true }
export interface SharedSide { readonly id: string; readonly label: string; readonly rows: readonly SharedOpening[] }

/** The room, tall or piled, that a room of a storey's plan belongs to. */
const rootOf = (whole: FloorPlan, id: string) => tallRoomOf(whole, id)?.id ?? pileOf(whole, id)[0] ?? id;
const SHARED = 1.2;

/** A room's part on each storey it stands on, lowest first. */
function levelsOf(whole: FloorPlan, id: string): { storey: number; id: string }[] {
  const base = whole.rooms.find(item => item.id === id);
  if (!base) return [];
  const top = roomTopStorey(whole, base);
  if (top === storeyOf(base)) return pileOf(whole, id).map(item => ({ id: item, storey: storeyOf(whole.rooms.find(room => room.id === item)!) }));
  return Array.from({ length: top - storeyOf(base) + 1 }, (_, index) => ({ storey: storeyOf(base) + index, id: index ? `${id}-haut-${index}` : id }));
}

/** Whether a room may go up in one volume: alone on its storeys, no stair core. */
const rises = (whole: FloorPlan, id: string) => pileOf(whole, id).length === 1 && !whole.rooms.find(room => room.id === id)?.core;
/** The storeys only one of two rooms stands on, over the other's top, when that other one may go up there. */
function missing(whole: FloorPlan, a: string, b: string): number[] {
  const [mine, theirs] = [levelsOf(whole, a), levelsOf(whole, b)].map(levels => levels.map(level => level.storey)) as [number[], number[]];
  const [tops, shorter] = [[Math.max(...mine), Math.max(...theirs)] as const, Math.max(...mine) < Math.max(...theirs) ? a : b];
  return tops[0] !== tops[1] && rises(whole, shorter) ? (shorter === a ? theirs : mine).filter(storey => storey > Math.min(...tops)).sort((x, y) => x - y) : [];
}

/** The rooms beside a room, pile or tall, and storey by storey the wall or opening between them (top first). */
export function sharedOpenings(whole: FloorPlan, id: string): SharedSide[] {
  const sides = new Map<string, SharedOpening[]>();
  for (const level of levelsOf(whole, id)) {
    const sp = storeyPlan(whole, level.storey);
    const best = new Map<string, { length: number; door?: PlanDoor; at: readonly [number, number] }>();
    for (const segment of planSegments(sp)) {
      const other = segment.before?.id === level.id ? segment.after : segment.after?.id === level.id ? segment.before : undefined;
      if (!other || other.core || (segment.door && isWindow(segment.door))) continue;
      const root = rootOf(whole, other.id);
      const length = segment.to - segment.from;
      const middle = (segment.from + segment.to) / 2;
      const known = best.get(root);
      if (segment.door ? !known?.door : !known || (!known.door && length > known.length))
        best.set(root, { length, ...(segment.door ? { door: segment.door } : {}), at: segment.door ? [segment.door.x, segment.door.z] : segment.axis === 'x' ? [middle, segment.line] : [segment.line, middle] });
    }
    for (const [root, { door, length, at: place }] of best) {
      if (!door && length < SHARED - 1e-6) continue;
      const kind: RoomLink = !door ? 'none' : door.kind === 'door' || door.kind === 'sliding' ? 'door' : 'passage';
      sides.set(root, [{ storey: level.storey, room: level.id, kind, at: place }, ...(sides.get(root) ?? [])]);
    }
  }
  for (const [root, rows] of sides) for (const storey of missing(whole, id, root)) if (storey > rows[0]!.storey) rows.unshift({ storey, room: id, kind: 'none', at: rows[0]!.at, low: true });
  return [...sides].map(([root, rows]) => ({ id: root, label: pileLabel(whole.rooms.find(item => item.id === root)!), rows }));
}

/**
 * The wall between a room and the one beside it, solid, open or with a door, at the storeys asked.
 * A new opening stands over those of the other storeys. Refused only when no
 * storey could take it.
 */
export function setSharedOpening(whole: FloorPlan, id: string, side: string, storeys: readonly number[], kind: RoomLink): Made<{ changed: number; raised?: string }> {
  let plan = whole;
  let changed = 0;
  let refused: string | undefined;
  // The room that stops lower goes up to the storey opened.
  const up = kind === 'none' ? [] : missing(whole, id, side).filter(storey => storeys.includes(storey));
  let raised: string | undefined;
  if (up.length) {
    const shorter = Math.max(...levelsOf(whole, id).map(level => level.storey)) < up[0]! ? id : side;
    const made = roomOntoStoreys(plan, shorter, Math.max(...up));
    if ('reason' in made) return made;
    plan = made.plan;
    raised = pileLabel(whole.rooms.find(room => room.id === shorter)!);
  }
  for (const { storey, id: room } of levelsOf(plan, id)) {
    if (!storeys.includes(storey)) continue;
    const sp = storeyPlan(plan, storey);
    const between = (own: FloorPlan) => [...new Set(planSegments(own).flatMap(item => {
      const other = item.before?.id === room ? item.after : item.after?.id === room ? item.before : undefined;
      return item.door && !isWindow(item.door) && other && rootOf(plan, other.id) === side ? [item.door] : [];
    }))];
    const doors = between(sp);
    let next: FloorPlan;
    if (kind === 'none') next = { ...sp, doors: sp.doors.filter(door => !doors.includes(door)) };
    else if (doors.length) next = doors.reduce((own, door) => {
      const leaf = door.kind === 'door' || door.kind === 'sliding';
      return leaf === (kind === 'door') ? own : restyleDoor(own, door.id, { kind, motion: kind === 'door' ? 'swing' : undefined });
    }, sp);
    else {
      // Over the opening of another storey when there is one, else in the middle of the wall they share.
      const model = levelsOf(plan, id).filter(level => level.storey !== storey).flatMap(level => {
        const own = storeyPlan(plan, level.storey);
        return planSegments(own).flatMap(item => {
          const other = item.before?.id === level.id ? item.after : item.after?.id === level.id ? item.before : undefined;
          return item.door && !isWindow(item.door) && other && rootOf(plan, other.id) === side ? [item.door] : [];
        });
      })[0];
      const linked = linkRoom(sp, room, kind, other => rootOf(plan, other) === side);
      const made = linked.plan.doors.find(door => !sp.doors.some(old => old.id === door.id));
      const over = made && model ? { ...made, id: nextId('ouverture', plan.doors), x: model.x, z: model.z } : undefined;
      if (over && opensBothWays(sp, over)) next = { ...sp, doors: [...sp.doors, over] };
      else if (made) next = { ...sp, doors: [...sp.doors, { ...made, id: nextId('ouverture', plan.doors) }] };
      else {
        refused ??= linked.refused ?? 'Le mur commun est trop court pour une ouverture (1,2 m au moins).';
        continue;
      }
    }
    const added = floorPlanSchema.parse(withStorey(plan, storey, next));
    const old = new Set(checkFloorPlan(plan));
    const issue = checkFloorPlan(added).find(item => !old.has(item));
    if (issue) {
      refused ??= issue;
      continue;
    }
    if (next !== sp) changed++;
    plan = added;
  }
  if (!changed && refused) return { reason: refused };
  return { plan, changed, ...(raised ? { raised } : {}) };
}

/** What makes a room itself, and not its look: never copied from one storey to another. */
const OWN = new Set(['id', 'label', 'storey', 'x', 'z', 'width', 'depth', 'parts', 'height', 'raise', 'elevation', 'open', 'core']);
/** A room's change of look (style, surfaces, lamps, light, skirting, network) given to the rest of its pile. */
export function withPileLook(before: FloorPlan, after: FloorPlan, id: string): FloorPlan {
  const [was, now] = [before, after].map(plan => plan.rooms.find(item => item.id === id) as Record<string, unknown> | undefined);
  if (!was || !now) return after;
  const changed = [...new Set([...Object.keys(was), ...Object.keys(now)])].filter(key => !OWN.has(key) && JSON.stringify(was[key]) !== JSON.stringify(now[key]));
  const others = new Set(pileOf(before, id).filter(item => item !== id));
  if (!changed.length || !others.size) return after;
  return { ...after, rooms: after.rooms.map(room => {
    if (!others.has(room.id)) return room;
    const next: Record<string, unknown> = { ...room };
    for (const key of changed) if (now[key] === undefined) delete next[key]; else next[key] = now[key];
    return next as unknown as PlanRoom;
  }) };
}
