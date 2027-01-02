import { isWindow, sillOf } from './windows';
import { offCorners } from './core-doors';
import { checkFloorPlan, planSegments } from './floor-plan';
import { interpretStroke, nextId } from './floor-plan-ops';
import { storeyLabel, storeyPlan, tallRoomOf, withStorey } from './floor-plan-storeys';
import { accepted, roomOntoStoreys, roomTopStorey } from './room-levels';
import { roomRects } from './room-rects';
import { MAX_STOREY, type FloorPlan } from './room';

/*
 * Storeys that open onto a tall room (lot PIECES-24, docs/205, greg 2026-12-28: « on doit pouvoir mettre
 * 2 étages avec des ouvertures vers une grande pièce à côté »). Pure operations of the whole plan:
 * - `stackRoom`: a room repeated on the storeys above it, its openings with it wherever a room is behind;
 * - `moveOpening`: an opening taken to another place of the walls, another storey included.
 */
type PlanRoom = FloorPlan['rooms'][number];
type PlanDoor = FloorPlan['doors'][number];
type Point = readonly [number, number];
const storeyOf = (item: { readonly storey?: number | undefined }) => item.storey ?? 0;

/** The rooms on the other side of a room's openings, on its storey. */
function openedOnto(plan: FloorPlan, id: string): { door: PlanDoor; other: PlanRoom }[] {
  return planSegments(plan).flatMap(({ door, before, after }) => {
    const other = before?.id === id ? after : after?.id === id ? before : undefined;
    return door && other ? [{ door, other }] : [];
  });
}

/** Whether an opening has a room on both sides on this storey, and nothing in its way. */
export function opensBothWays(plan: FloorPlan, door: PlanDoor): boolean {
  const next = { ...plan, stairs: [], doors: [...plan.doors, door] };
  if (!planSegments(next).some(item => item.door === door && item.before && item.after)) return false;
  const old = new Set(checkFloorPlan({ ...plan, stairs: [] }));
  return checkFloorPlan(next).every(issue => old.has(issue));
}

/**
 * The room `id` on `count` storeys, itself included: the same room on each storey above, the missing
 * storeys made. Its openings are repeated wherever the storey has a room behind them. With `raise`, the
 * rooms it opens onto go up as far, so that every storey opens onto them (never a stair core, nor a
 * room with another one over it: said by `low`).
 */
export function stackRoom(whole: FloorPlan, id: string, count: number, raise = false): { plan: FloorPlan; rooms: string[]; opened: number; raised: string[]; low: string[] } | { reason: string } {
  const room = whole.rooms.find(item => item.id === id);
  if (!room) return { reason: 'Cette pièce n’existe plus.' };
  const from = storeyOf(room);
  const top = from + count - 1;
  if (top > MAX_STOREY) return { reason: `${MAX_STOREY + 1} étages au plus, rez-de-chaussée compris.` };
  if (room.core) return { reason: 'Une cage d’escalier ou une gaine se règle avec ses étages (« Jusqu’à »).' };
  if (roomTopStorey(whole, room) > from) return { reason: `« ${room.label} » monte déjà sur plusieurs étages : ramenez-la d’abord à « son étage ».` };
  const labels = Array.from({ length: Math.max(whole.storeys?.length ?? 1, top + 1) }, (_, index) => whole.storeys?.[index] ?? { label: storeyLabel(whole, index) });
  let plan: FloorPlan = labels.length > 1 ? { ...whole, storeys: labels } : whole;
  const name = room.label.replace(/ \(étage \d+\)$/, '');
  const rooms = [id];
  for (let storey = from + 1; storey <= top; storey++) {
    const taken = storeyPlan(plan, storey).rooms.find(item => roomRects(item).some(a => roomRects(room).some(b =>
      Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x) > 0.01 && Math.min(a.z + a.depth, b.z + b.depth) - Math.max(a.z, b.z) > 0.01)));
    if (taken) return { reason: `« ${taken.label} » est déjà là à « ${storeyLabel(plan, storey)} ».` };
    // The new floor stands on the slab: neither a raised floor nor a place in the air is copied up.
    const { raise: _raise, elevation: _elevation, open: _open, ...rest } = room;
    void _raise; void _elevation; void _open;
    const suffix = ` (étage ${storey})`;
    const copy: PlanRoom = { ...rest, id: nextId('piece', plan.rooms), label: `${name.slice(0, 40 - suffix.length)}${suffix}`, storey };
    plan = { ...plan, rooms: [...plan.rooms, copy] };
    rooms.push(copy.id);
  }
  const raised: string[] = [];
  const low: string[] = [];
  const onto = openedOnto(storeyPlan(whole, from), id);
  for (const { other } of onto) {
    const base = tallRoomOf(plan, other.id) ?? plan.rooms.find(item => item.id === other.id)!;
    if (roomTopStorey(plan, base) >= top || base.core || raised.includes(base.label) || low.includes(base.label)) continue;
    const made = raise ? roomOntoStoreys(plan, base.id, top) : undefined;
    if (made && 'plan' in made) {
      plan = made.plan;
      raised.push(base.label);
    } else low.push(base.label);
  }
  let opened = 0;
  for (let storey = from + 1; storey <= top; storey++) {
    for (const { door } of onto) {
      const { climb: _climb, rail: _rail, ...look } = door;
      void _climb; void _rail;
      const sp = storeyPlan(plan, storey);
      const copy = { ...look, id: nextId('ouverture', plan.doors) };
      if (!opensBothWays(sp, copy)) continue;
      plan = withStorey(plan, storey, { ...sp, doors: [...sp.doors, copy] });
      opened++;
    }
  }
  return accepted(whole, plan, { rooms, opened, raised, low });
}

/**
 * An opening put where the author drops it: `at` on a wall of `storey`, its settings and what commands
 * it kept (same id). Refused when nothing there can hold it.
 */
export function moveOpening(whole: FloorPlan, id: string, storey: number, at: Point, step: number, sill?: number): { plan: FloorPlan } | { reason: string } {
  const own = whole.doors.find(item => item.id === id);
  // A window goes up and down its wall too: `sill`, its new foot.
  const door = own && isWindow(own) && sill !== undefined ? { ...own, sill } : own;
  if (!door) return { reason: 'Cette ouverture n’existe plus.' };
  const sp = storeyPlan({ ...whole, doors: whole.doors.filter(item => item.id !== id) }, storey);
  // On the narrow walls of a stairwell (docs/252), as near its corner as an opening may be.
  const spot = offCorners(whole, storey, at, door.width, 0.1);
  const [x, z] = spot ?? at;
  const made = interpretStroke(sp, [x, z], [x, z], { step: spot ? 0.002 : step, reach: 0.4, click: 0.1, opening: door.kind, look: door.look, width: door.width, ...(isWindow(door) ? { window: { height: door.height, sill: sillOf(door) } } : {}) });
  if (made.kind === 'invalid') return { reason: made.reason };
  const placed = made.kind === 'opening' ? made.plan.doors.find(item => item.id === made.id) : undefined;
  if (!placed) return { reason: 'Lâchez l’ouverture sur un mur de pièce.' };
  if (placed.kind !== door.kind) return { reason: 'Aucune pièce derrière ce mur : cette ouverture n’y mènerait nulle part.' };
  const { storey: _storey, ...kept } = door;
  void _storey;
  const moved = { ...sp, doors: [...sp.doors, { ...kept, x: placed.x, z: placed.z } as PlanDoor] };
  return accepted(whole, withStorey({ ...whole, doors: whole.doors.filter(item => item.id !== id) }, storey, moved), {});
}
