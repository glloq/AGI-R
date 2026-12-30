import { ductName } from './duct-name';
import { floorOver, roomHolding } from './duct-floors';
import { planSegments, roomAt, roomAtPoint, roomRects } from './floor-plan';
import { climbGrade, downOnly, ductFootprint, ductLevels, junctionAt, openingPlaces, sideClimb } from './floor-plan-ducts';
import { liftFrom, servedStoreys } from './floor-plan-lifts';
import { stairsShape, storeyCount, storeyElevation, storeyPlan, tallRoomOf } from './floor-plan-storeys';
import { intersection } from './plan-rects';
import { roomCeilingY, roomFloorY } from './room-rects';
import type { Entity, FloorPlan, Room } from './room';

/**
 * Every way from one room of the plan to another: openings, stairs, lifts, hatches, ducts,
 * teleports, and what carries R-01 (platforms, springs, ramps). « Can he get in? » (docs/140) and the
 * player's way through the level (docs/230) read the same list. Pure: read from the room.
 */
export type PassageKind = 'opening' | 'stairs' | 'lift' | 'hatch' | 'hole' | 'duct' | 'teleport' | 'carrier';
export const passageWords: Readonly<Record<PassageKind, string>> = {
  opening: 'passage', stairs: 'escalier', lift: 'ascenseur', hatch: 'trappe de sol', hole: 'trou du sol', duct: 'conduit', teleport: 'téléportation', carrier: 'plateforme ou rampe',
};
/** What stands in a passage: an object that has to open, or the signal it waits for (`on`). */
export interface PassageGate { readonly entity: string; readonly on?: string }
export interface LevelPassage {
  readonly kind: PassageKind;
  /** Places it joins: rooms of the plan, and ducts (`duct:<id>`, or `duct:<id>:<point>` for one R-01 only goes down). */
  readonly from: string;
  readonly to: string;
  readonly oneWay?: true;
  /** One way for sure: down a duct too steep to climb, out of one that opens high up. */
  readonly noReturn?: true;
  /** Doubt: the plan only shows that they touch. */
  readonly unsure?: true;
  readonly gates: readonly PassageGate[];
  /** How wide an opening is (m), from jamb to jamb. */
  readonly width?: number;
  /** « conduit nord »: the name of a duct on the way. */
  readonly name?: string;
}
export const ductPlace = (id: string) => `duct:${id}`;

type Duct = FloorPlan['ducts'][number];
/** Above this (m), R-01 does not reach a duct's end from the floor. */
const HANGING = 1.5;
/** What carries R-01 up in a room, placed by hand: platforms, springs, ramps, movers. */
const carries = (entity: Entity) => !entity.structure && (entity.mechanism?.type === 'elevator' || Boolean(entity.route || entity.spring) || entity.shape === 'ramp' || entity.shape === 'stairs' || entity.shape === 'curve');
const under = (entity: Entity) => ({ x: entity.position[0] - entity.size[0] / 2, z: entity.position[2] - entity.size[2] / 2, width: entity.size[0], depth: entity.size[2] });

const steepSides = (duct: Duct) => ductLevels(duct).slice(1).map((_, side) => { const climb = sideClimb(duct, side); return climb !== undefined && downOnly(climbGrade(climb)); });
const sameStorey = (plan: FloorPlan, duct: Duct) => plan.ducts.filter(item => (item.storey ?? 0) === (duct.storey ?? 0));
/** The point at the foot of a side. */
const footOf = (duct: Duct, side: number) => { const levels = ductLevels(duct); return levels[side]! <= levels[side + 1]! ? side : side + 1; };

/** The ducts R-01 only goes down. Those that lead to other ducts are taken as open both ways: no false alarm. */
function downDucts(plan: FloorPlan): Set<string> {
  const linked = new Set([
    ...plan.portals.flatMap(portal => [portal.from, portal.to]),
    ...plan.ducts.flatMap(duct => {
      const met = [...([0, 1] as const).map(end => junctionAt(duct, end, sameStorey(plan, duct))?.duct.id), ...(duct.openings ?? []).map(opening => opening.to)].filter((id): id is string => id !== undefined);
      return met.length ? [duct.id, ...met] : [];
    }),
  ]);
  return new Set(plan.ducts.filter(duct => !linked.has(duct.id) && steepSides(duct).includes(true)).map(duct => duct.id));
}
/** The place of an object standing in a side of a duct. */
export function ductSidePlace(plan: FloorPlan): (duct: Duct, side: number) => string {
  const down = downDucts(plan);
  return (duct, side) => (down.has(duct.id) ? `${ductPlace(duct.id)}:${footOf(duct, side)}` : ductPlace(duct.id));
}

type Rect = { x: number; z: number; width: number; depth: number };
type Way = Partial<Pick<LevelPassage, 'oneWay' | 'noReturn' | 'unsure' | 'gates' | 'name' | 'width'>>;

export interface PlanStoreys {
  readonly storeys: readonly FloorPlan[];
  /** The rooms of a storey a rectangle meets. */
  touching(storey: number, rect: Rect): string[];
}
export function planStoreys(plan: FloorPlan): PlanStoreys {
  const storeys = Array.from({ length: storeyCount(plan) }, (_, storey) => ({ ...plan, rooms: storeyPlan(plan, storey).rooms }));
  return { storeys, touching: (storey, rect) => (storeys[storey]?.rooms ?? []).filter(item => roomRects(item).some(part => intersection(part, rect))).map(item => item.id) };
}

export function levelPassages(room: Pick<Room, 'entities' | 'floorPlan'>): LevelPassage[] {
  const plan = room.floorPlan;
  if (!plan) return [];
  const passages: LevelPassage[] = [];
  const seen = new Set<string>();
  // The upper part of a tall room is that room (PIECES-23).
  const place = (id: string) => (id.startsWith('duct:') ? id : tallRoomOf(plan, id)?.id ?? id);
  const add = (kind: PassageKind, a: string | undefined, b: string | undefined, { gates = [], ...way }: Way = {}) => {
    if (a === undefined || b === undefined) return;
    const [from, to] = [place(a), place(b)];
    const key = JSON.stringify([kind, from, to, gates, way]);
    if (from === to || seen.has(key)) return;
    seen.add(key);
    passages.push({ kind, from, to, gates, ...way });
  };
  /** The first of a list joined to each of the others. */
  const join = (kind: PassageKind, ids: readonly (string | undefined)[], way?: Way) => {
    const [first, ...others] = ids.filter((id): id is string => id !== undefined);
    for (const other of others) add(kind, first, other, way);
  };
  const { storeys, touching } = planStoreys(plan);
  const at = (storey: number, x: number, z: number) => storeys[storey] && roomAt(storeys[storey], x, z)?.id;
  const known = new Set(room.entities.map(entity => entity.id));
  const gate = (id: string): PassageGate[] => (known.has(id) ? [{ entity: id }] : []);
  // Doors set down by hand in an opening of the plan close it too.
  const loose = room.entities.filter(entity => entity.mechanism?.type === 'door' && entity.solid && !entity.structure && !entity.id.startsWith('plan-'));

  for (let storey = 0; storey < storeys.length; storey++) {
    const base = storeyElevation(plan, storey);
    for (const segment of planSegments(storeyPlan(plan, storey))) {
      if (segment.kind !== 'door') continue;
      const { axis, line, from, to, door } = segment;
      const filling = loose.filter(({ position: [x, y, z], size: [w, h, d] }) => {
        const [along, across, half, thick] = axis === 'x' ? [x, z, w / 2, d / 2] : [z, x, d / 2, w / 2];
        return Math.abs(across - line) < thick + 0.15 && y - h / 2 < base + 0.3 && y + h / 2 > base + 0.3 && Math.min(to, along + half) - Math.max(from, along - half) > (to - from) / 2;
      });
      add('opening', segment.before?.id, segment.after?.id, { width: to - from, gates: [...door ? gate(`plan-door-${door.id}`) : [], ...filling.map(entity => ({ entity: entity.id }))] });
    }
  }
  for (const stairs of plan.stairs) {
    const shape = stairsShape(plan, stairs);
    join('stairs', [...touching(shape.storey, shape.rect), at(shape.storey + 1, shape.top[0], shape.top[1]), ...touching(shape.storey + 1, shape.rect)]);
  }
  for (const lift of plan.lifts ?? []) join('lift', [liftFrom(lift), ...servedStoreys(lift), lift.storey].map(storey => at(storey, lift.x, lift.z)));
  const holes = (kind: 'hatch' | 'hole', hole: { storey: number; x: number; z: number; width: number; depth: number }, gates: PassageGate[] = []) => {
    const rect = { x: hole.x - hole.width / 2, z: hole.z - hole.depth / 2, width: hole.width, depth: hole.depth };
    for (const above of touching(hole.storey, rect)) for (const under of touching(hole.storey - 1, rect)) add(kind, above, under, { oneWay: true, gates });
    // Two rooms side by side over or under it.
    join(kind, touching(hole.storey, rect), { unsure: true });
    join(kind, touching(hole.storey - 1, rect), { unsure: true });
  };
  for (const hatch of plan.hatches ?? []) holes('hatch', hatch, hatch.on !== undefined && known.has(`plan-hatch-${hatch.id}`) ? [{ entity: `plan-hatch-${hatch.id}`, on: hatch.on }] : []);
  for (const well of plan.wells ?? []) holes('hole', well);

  const down = downDucts(plan);
  const lifted = down.size ? new Set(room.entities.filter(carries).flatMap(entity => storeys.flatMap((_, storey) => touching(storey, under(entity))))) : new Set<string>();
  for (const duct of plan.ducts) {
    const own = ductPlace(duct.id);
    const name = `conduit ${ductName(duct.id)}`;
    const storey = duct.storey ?? 0;
    const levels = ductLevels(duct);
    // One place for each point of a duct R-01 only goes down, else a single one.
    const split = down.has(duct.id);
    const point = (index: number) => (split ? `${own}:${index}` : own);
    if (split) steepSides(duct).forEach((steep, side) => {
      const foot = footOf(duct, side);
      add('duct', point(foot === side ? side + 1 : side), point(foot), { name, ...(steep ? { oneWay: true, noReturn: true } : {}) });
    });
    /** Its opening on a room, at a point: too high to climb in from the floor, it only lets out. */
    const opens = (id: string | undefined, index: number, way: Way) => {
      const item = split ? plan.rooms.find(other => other.id === id) : undefined;
      const hangs = item && levels[index]! - floorOver(plan, storey, item) > HANGING && !lifted.has(item.id);
      add('duct', point(index), id, { ...way, name, ...(hangs ? { oneWay: true, noReturn: true } : {}) });
    };
    const last = levels.length - 1;
    for (const end of [0, 1] as const) {
      if (duct.capped?.[end]) continue;
      const gates = duct.hatch?.[end] ? gate(`plan-duct-${duct.id}-hatch-${end + 1}`) : [];
      const [x, z] = duct.points.at(-end)!;
      const parent = junctionAt(duct, end, plan.ducts.filter(item => (item.storey ?? 0) === storey))?.duct;
      if (parent) { add('duct', own, ductPlace(parent.id), { gates, name }); continue; }
      // The room it opens in: where its end stands, else the wall just past it.
      const [px, pz] = end ? duct.points.at(-2)! : duct.points[1]!;
      const length = Math.hypot(x - px, z - pz) || 1;
      const reach = [0.02, 0.3].map(more => [x + (x - px) / length * more, z + (z - pz) / length * more] as [number, number]);
      const held = reach.map(point => roomHolding(plan, storey, point, levels.at(-end)!)?.id ?? at(storey, ...point)).find(id => id !== undefined);
      opens(held, end ? last : 0, { gates });
    }
    // What its line crosses: not the rooms it passes over.
    const over = (id: string, side: number) => { const item = plan.rooms.find(other => other.id === id); return Boolean(item) && Math.min(levels[side]!, levels[side + 1]!) >= roomCeilingY(plan, item!); };
    ductFootprint(duct).forEach((rect, side) => { for (const id of touching(storey, rect)) if (!over(id, side)) opens(id, footOf(duct, side), { unsure: true }); });
    for (const index of [0, last]) opens(roomHolding(plan, storey, duct.points.at(index ? -1 : 0)!, levels[index]!)?.id, index, { unsure: true });
    for (const end of [0, 1] as const) {
      const parent = junctionAt(duct, end, plan.ducts.filter(item => (item.storey ?? 0) === storey))?.duct;
      if (parent) add('duct', own, ductPlace(parent.id), { unsure: true, name });
    }
    for (const { opening, centre, level } of openingPlaces(duct)) {
      const falls = opening.face === 'bottom';
      if (opening.to !== undefined) {
        // R-01 falls down a shaft; what goes up is not told apart.
        if (falls) add('duct', own, ductPlace(opening.to), { oneWay: true, name });
        else if (opening.shaft !== undefined) add('duct', own, ductPlace(opening.to), { name });
      } else if (falls && opening.shaft === undefined) {
        const under = roomHolding(plan, storey, centre, level)?.id ?? (level < 0.5 && storey ? at(storey - 1, ...centre) : at(storey, ...centre));
        if (level >= 0.5 || storey) add('duct', point(footOf(duct, opening.side)), under, { oneWay: true, ...(split ? { noReturn: true } : {}), name });
      }
    }
  }
  for (const portal of plan.portals) add('teleport', ductPlace(portal.from), ductPlace(portal.to), portal.both ? {} : { oneWay: true });

  // Placed by hand: teleports, and whatever carries R-01 (platforms, springs, ramps, movers).
  for (const entity of room.entities) {
    const [x, y, z] = entity.position;
    if (entity.mechanism?.type === 'teleport' && !entity.mechanism.lost) {
      const target = entity.mechanism.target;
      add('teleport', roomAtPoint(plan, x, y, z)?.id, roomAtPoint(plan, target[0], target[1], target[2])?.id, { oneWay: true });
      join('teleport', storeys.flatMap((_, storey) => [at(storey, x, z), at(storey, target[0], target[2])]), { unsure: true });
    } else if (carries(entity)) {
      const rect = under(entity);
      const [low, high] = heights(entity);
      const served = storeys.flatMap((_, storey) => touching(storey, rect).filter(id => {
        const item = plan.rooms.find(other => other.id === place(id));
        const floor = item ? storeyElevation(plan, storey) + (item.open ? 0 : roomFloorY(item)) : Infinity;
        return floor > low - 0.6 && floor < high + 0.6;
      }));
      if (new Set(served.map(place)).size > 1) join('carrier', served, { gates: entity.mechanism?.type === 'elevator' && entity.mechanism.mode === 'signal' ? [{ entity: entity.id }] : [] });
      join('carrier', storeys.flatMap((_, storey) => touching(storey, rect)), { unsure: true });
    }
  }
  return passages;
}

/** The heights the top of a carrier goes through. */
function heights({ position: [, y], size: [, height], mechanism, route, shape }: Entity): [number, number] {
  const top = y + height / 2;
  const offsets = [0, ...route?.points.map(point => point[1]) ?? [], ...mechanism?.type === 'elevator' ? [mechanism.travel] : []];
  return [Math.min(...offsets) + (shape === 'ramp' || shape === 'stairs' || shape === 'curve' ? y - height / 2 : top), top + Math.max(...offsets)];
}

/** The room R-01 starts in: the highest storey whose floor is under him. */
export function startRoom(room: Pick<Room, 'entities' | 'floorPlan' | 'spawn'>): string | undefined {
  const plan = room.floorPlan;
  if (!plan || !room.entities.length) return undefined;
  const { storeys } = planStoreys(plan);
  for (let storey = storeys.length - 1; storey >= 0; storey--) {
    const elevation = storey ? storeyElevation(plan, storey) : -Infinity;
    if (elevation > room.spawn[1] + 0.15) continue;
    const found = roomAt(storeys[storey]!, room.spawn[0], room.spawn[2])?.id;
    if (found) return tallRoomOf(plan, found)?.id ?? found;
  }
  return undefined;
}
