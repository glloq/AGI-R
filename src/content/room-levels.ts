import { checkFloorPlan, doorBase, MAX_ELEVATION, MAX_ROOM_HEIGHT, MIN_HEADROOM, planSegments, roomRaise, withRoomHeight } from './floor-plan';
import { storeyCount, storeyElevation, storeyHeight, storeyLabel, storeyPlan, tallRoomOf, tallRoomPieces } from './floor-plan-storeys';
import { fittedStairs } from './stairs-fit';
import { floorPlanSchema, MAX_STOREY, type FloorPlan } from './room';
import { roomCeilingY, roomRects } from './room-rects';

/*
 * Rooms over several storeys and rooms set in the air (lot PIECES-23, docs/205, greg 2026-12-27:
 * « placer une pièce très haute avec 2 à 3 étages qui donnent sur la pièce […] ou placer une pièce en
 * hauteur par rapport à une autre (pour ne pas avoir à faire un étage vide) »). Pure operations of the
 * whole plan, each in one step for the author:
 * - `roomOntoStoreys`: a room that goes up to a storey, the storeys it lacks made on the way;
 * - `setRoomCeiling`: its ceiling in metres;
 * - `setStoreyHeight`: a storey's height, what goes through it going up with the storeys above;
 * - `setRoomElevation`: the room set at a height over its storey, the rooms it opens onto high enough.
 */
type PlanRoom = FloorPlan['rooms'][number];
export type Made<T = unknown> = ({ plan: FloorPlan } & T) | { reason: string };
const EPS = 1e-6;
/** The tallest a storey may be fixed at (m, the schema's). */
export const MAX_STOREY_HEIGHT = 8;
const cents = (value: number) => Math.round(value * 100) / 100;
const storeyOf = (item: { readonly storey?: number | undefined }) => item.storey ?? 0;
const GONE = 'Cette pièce n’existe plus.';

/** The new plan, or the first problem it has that the old one did not. */
export function accepted<T extends object>(before: FloorPlan, after: FloorPlan, extra: T): Made<T> {
  const plan = fittedStairs(floorPlanSchema.parse(after), before);
  const old = new Set(checkFloorPlan(before));
  const added = checkFloorPlan(plan).find(issue => !old.has(issue));
  return added ? { reason: added } : { plan, ...extra };
}
export const withRoom = (plan: FloorPlan, id: string, change: (room: PlanRoom) => PlanRoom): FloorPlan => ({ ...plan, rooms: plan.rooms.map(room => (room.id === id ? change(room) : room)) });

/** The storeys on top that only a tall room was in, gone with it when it comes down. */
export function withoutEmptyTop(before: FloorPlan, plan: FloorPlan): FloorPlan {
  let next = plan;
  for (let top = storeyCount(plan) - 1; top > 0; top--) {
    const own = storeyPlan(next, top);
    if (own.rooms.length || own.ducts.length || own.stairs.length || !storeyPlan(before, top).rooms.length) break;
    const { storeys = [], ...rest } = next;
    next = { ...rest, ...(top > 1 ? { storeys: storeys.slice(0, -1) } : {}) } as FloorPlan;
  }
  return next;
}

/** The storey a room's top is in: its own, or the last one it goes through. */
export const roomTopStorey = (plan: FloorPlan, room: PlanRoom) => tallRoomPieces(plan, room).at(-1)?.storey ?? storeyOf(room);

/**
 * A room up to the ceiling of storey `top`, in one volume: the storeys on its way keep the height they
 * have without it (fixed, so that their floors meet its walls), the missing ones are added. Its own
 * storey gives it a ceiling at that storey's height again, and takes away the storeys on top that only it was in.
 */
export function roomOntoStoreys(whole: FloorPlan, id: string, top: number): Made<{ added: number }> {
  const room = whole.rooms.find(item => item.id === id);
  if (!room) return { reason: GONE };
  const from = storeyOf(room);
  if (top < from || top > MAX_STOREY) return { reason: `${MAX_STOREY + 1} étages au plus, rez-de-chaussée compris.` };
  if (room.core) return { reason: 'Une cage d’escalier ou une gaine se règle avec ses étages (« Jusqu’à »).' };
  const count = storeyCount(whole);
  const labels = Array.from({ length: Math.max(count, top + 1) }, (_, index) => whole.storeys?.[index] ?? { label: storeyLabel(whole, index) });
  // The storeys as they are without this room's own height.
  const plain: FloorPlan = { ...whole, storeys: labels, rooms: whole.rooms.map(item => {
    if (item.id !== id) return item;
    const { height: _height, elevation: _elevation, ...rest } = item;
    void _height;
    void _elevation;
    return rest as PlanRoom;
  }) };
  const heights = labels.map((_, index) => storeyHeight(plain, index));
  const storeys = labels.map((item, index) => (index >= from && index < top ? { ...item, height: item.height ?? heights[index]! } : item));
  const elevation = room.elevation ?? 0;
  const ceiling = storeyElevation({ ...plain, storeys }, top) - storeyElevation({ ...plain, storeys }, from) + heights[top]! - elevation;
  if (ceiling > MAX_ROOM_HEIGHT + EPS) return { reason: `Une pièce fait ${MAX_ROOM_HEIGHT} m de haut au plus.` };
  const plan = withRoom(storeys.length < 2 ? whole : { ...whole, storeys }, id, item => withRoomHeight(whole, item, cents(ceiling)));
  return accepted(whole, withoutEmptyTop(whole, plan), { added: labels.length - count });
}

/** A room's ceiling in metres over its own floor's place (2 to 24): checked on the whole plan, for what stands over it. */
export function setRoomCeiling(whole: FloorPlan, id: string, value: number): Made {
  if (!whole.rooms.some(item => item.id === id)) return { reason: GONE };
  return accepted(whole, withoutEmptyTop(whole, carried(whole, withRoom(whole, id, item => withRoomHeight(whole, item, value)), id)), {});
}

/**
 * A storey given another height: the storeys above move with their floor, and so does what goes up to
 * them from here or below, the tall rooms by their ceiling, the ducts by their high points. Without that,
 * a hall whose top storey went up would stop under its openings.
 * `undefined`: automatic again, the height of its tallest room.
 */
export function setStoreyHeight(whole: FloorPlan, storey: number, value: number | undefined): Made {
  const labels = whole.storeys ?? [{ label: storeyLabel(whole, 0) }];
  const storeys = labels.map((item, index) => {
    if (index !== storey) return item;
    const { height: _old, ...rest } = item;
    void _old;
    return value === undefined ? rest : { ...rest, height: value };
  });
  const plan = { ...whole, storeys } as FloorPlan;
  return accepted(whole, carried(whole, plan), {});
}

/**
 * What goes through several storeys, once the storeys above have moved (docs/256): the ceiling of the tall
 * rooms (but `except`, whose height was just chosen) and the high points of the ducts go with them. Stairs,
 * stairwells and lifts follow on their own (stairs-fit.ts).
 */
function carried(before: FloorPlan, plan: FloorPlan, except?: string): FloorPlan {
  const moved = (from: number, to: number) => storeyElevation(plan, to) - storeyElevation(plan, from) - storeyElevation(before, to) + storeyElevation(before, from);
  if (!Array.from({ length: storeyCount(before) }, (_, storey) => storey).some(storey => Math.abs(moved(0, storey)) > EPS)) return plan;
  const rooms = plan.rooms.map(room => {
    const old = room.id === except ? undefined : before.rooms.find(item => item.id === room.id);
    const top = old ? roomTopStorey(before, old) : 0;
    const grown = old && top > storeyOf(old) ? moved(storeyOf(old), top) : 0;
    return Math.abs(grown) > EPS ? withRoomHeight(before, room, (room.height ?? before.height) + grown) : room;
  });
  const ducts = plan.ducts.map(duct => {
    const own = storeyOf(duct);
    const levels = duct.levels?.map(level => {
      let up = own;
      while (up + 1 < storeyCount(before) && level >= storeyElevation(before, up + 1) - storeyElevation(before, own) - EPS) up += 1;
      return up > own ? cents(level + moved(own, up)) : level;
    });
    return levels?.some((level, index) => level !== duct.levels![index]) ? { ...duct, levels } : duct;
  });
  return { ...plan, rooms, ducts };
}

/** Where the storey above stands over this one's floor, when there is one. */
export const nextFloor = (plan: FloorPlan, storey: number) => (storey + 1 < storeyCount(plan) ? cents(storeyElevation(plan, storey + 1) - storeyElevation(plan, storey)) : undefined);
/** A place in the air closer than that to the floor of the storey above is that floor. */
const NEAR_FLOOR = 0.5;

/** The storey a room drawn at `value` over `storey` belongs to, and its place there: 3 m up may be a room of the first floor. */
export function storeyAtHeight(plan: FloorPlan, storey: number, value: number): { storey: number; elevation: number } {
  const next = nextFloor(plan, storey);
  return next === undefined || value < next - NEAR_FLOOR ? { storey, elevation: value } : storeyAtHeight(plan, storey + 1, Math.max(0, cents(value - next)));
}

/** The rooms a room opens onto, each with the ceiling its highest opening needs. */
function openedOnto(plan: FloorPlan, room: PlanRoom): { room: PlanRoom; needs: number }[] {
  const own = storeyPlan(plan, storeyOf(room));
  const segments = planSegments(own);
  const found = new Map<string, number>();
  for (const segment of segments) {
    if (!segment.door || !segment.before || !segment.after) continue;
    const other = segment.before.id === room.id ? segment.after : segment.after.id === room.id ? segment.before : undefined;
    if (other) found.set(other.id, Math.max(found.get(other.id) ?? 0, doorBase(segment.door, segments) + segment.door.height + 0.05));
  }
  return [...found].flatMap(([id, needs]) => {
    const other = plan.rooms.find(item => item.id === id);
    return other ? [{ room: other, needs }] : [];
  });
}

/**
 * A room set at a height over its storey's floor (0: back on it), floor, walls and ceiling together.
 * The rooms it opens onto get a ceiling high enough for the opening (to the next half metre): `raised`.
 * Under another storey, an opening holds within one storey: this one gets the height it takes, `lifted`,
 * and what is above goes up with it.
 */
export function setRoomElevation(whole: FloorPlan, id: string, value: number): Made<{ raised: string[]; lifted?: number }> {
  const room = whole.rooms.find(item => item.id === id);
  if (!room || !Number.isFinite(value)) return { reason: GONE };
  const elevation = cents(Math.min(MAX_ELEVATION, Math.max(0, value)));
  if (elevation && room.core) return { reason: 'Une cage d’escalier ou une gaine part du sol de son étage : elle ne se pose pas en hauteur.' };
  if (elevation && room.open) return { reason: 'Cette pièce n’a pas de sol (« Vide sur l’étage du dessous ») : redonnez-lui un sol avant de la poser en hauteur.' };
  let plan = withRoom(whole, id, item => {
    const { elevation: _old, ...rest } = item;
    void _old;
    return (elevation >= 0.05 ? { ...rest, elevation } : rest) as PlanRoom;
  });
  const raised: string[] = [];
  if (elevation) for (const other of openedOnto(plan, plan.rooms.find(item => item.id === id)!)) {
    if (roomCeilingY(plan, other.room) >= other.needs - EPS) continue;
    const height = Math.ceil((other.needs - EPS) * 2) / 2 - (other.room.elevation ?? 0);
    plan = withRoom(plan, other.room.id, item => withRoomHeight(plan, item, height));
    raised.push(other.room.label);
  }
  const storey = storeyOf(room), next = nextFloor(plan, storey), fixed = plan.storeys?.[storey]?.height;
  if (elevation && next !== undefined && fixed !== undefined && elevation < next - NEAR_FLOOR) {
    const placed = plan.rooms.find(item => item.id === id)!;
    const needs = cents(Math.max(elevation + roomRaise(placed) + MIN_HEADROOM, ...openedOnto(plan, placed).map(item => item.needs)));
    if (needs > fixed + EPS) {
      if (needs > MAX_STOREY_HEIGHT) return { reason: `À cette hauteur, son étage ferait ${String(needs).replace('.', ',')} m (${MAX_STOREY_HEIGHT} m au plus) : tracez-la à « ${storeyLabel(plan, storey + 1)} ».` };
      const made = setStoreyHeight(plan, storey, needs);
      if ('reason' in made) return made;
      return accepted(whole, made.plan, { raised, lifted: needs });
    }
  }
  return accepted(whole, plan, { raised });
}

/** Why a storey's edit cannot be kept: it moves the upper part of a room that belongs to a storey below. */
export function movedPart(whole: FloorPlan, storey: number, edited: FloorPlan): string | undefined {
  const shape = (room: PlanRoom) => roomRects(room).map(item => `${item.x} ${item.z} ${item.width} ${item.depth}`).join(';');
  for (const part of storeyPlan(whole, storey).rooms) {
    const base = tallRoomOf(whole, part.id);
    if (!base) continue;
    const after = edited.rooms.find(room => room.id === part.id);
    if (!after || shape(after) !== shape(part)) return `« ${base.label} » monte depuis « ${storeyLabel(whole, storeyOf(base))} » : changez sa forme à cet étage-là.`;
  }
  return undefined;
}

/** A room's place in words: what the author reads under its size. */
export function roomLevelsNote(plan: FloorPlan, room: PlanRoom): string {
  const top = roomTopStorey(plan, room);
  const metres = (value: number) => String(cents(value)).replace('.', ',');
  return [room.elevation ? `posée à ${metres(room.elevation + roomRaise(room))} m` : '', top > storeyOf(room) ? `monte jusqu’à « ${storeyLabel(plan, top)} »` : ''].filter(Boolean).join(' · ');
}
