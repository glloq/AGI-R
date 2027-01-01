import { capHole, DUCT, DUCT_LOOKS, ductEnds, ductShafts, shaftOuter, type StoreyDuct, ductHeight, ductLevels, ductLook, insideUnder, openingFall, openingPlaces, portalEntities, portalPlacement, type PlanDuct } from './floor-plan-ducts';
import { intersection, subtractAll, type Rect } from './plan-rects';
import { cageEntities, cageShape, isCage } from './floor-plan-cages';
import { flightSides, sideModes, stairTrims } from './floor-plan-stair-trims';
import { wallsUnderFlight } from './under-flight';
import { inRoom, roomCeilingY, roomRects } from './room-rects';
import type { Entity, FloorPlan } from './room';

/*
 * Storeys of a floor plan (lot PL-5, docs/57 § 2.6; greg's answers of 2026-12-10): up to 3 storeys
 * in one file, each standing on the one under it. A storey is drawn and generated as a plan of its
 * own (`storeyPlan`): the rooms, walls, pillars, lamps, openings and ducts that name it. Its
 * entities are then raised to its elevation, and the ids that two storeys would share are told
 * apart (`plan-wall-3` of the first storey becomes `plan-wall-3-e1`).
 */

/** Thickness of a ceiling slab (as `SLAB` of floor-plan.ts), and the gap that keeps two slabs apart. */
const SLAB = 0.15;
const GAP = 0.01;
const round = (value: number) => Math.round(value * 10000) / 10000;

type Storeyed = { readonly storey?: number | undefined };
export const storeyOf = (item: Storeyed) => item.storey ?? 0;
type PlanRoom = FloorPlan['rooms'][number];

/** Number of storeys of a plan (1 without `storeys`). */
export const storeyCount = (plan: Pick<FloorPlan, 'storeys'>) => plan.storeys?.length ?? 1;

/** Name of a storey: its own, or « Rez-de-chaussée », « Étage 1 »… */
export function storeyLabel(plan: Pick<FloorPlan, 'storeys'>, storey: number) {
  return plan.storeys?.[storey]?.label ?? (storey ? `Étage ${storey}` : 'Rez-de-chaussée');
}

/**
 * Height of the floor of a storey above the ground: each storey stands on the ceiling of the one
 * under it, above its tallest room (its slab, then a centimetre so that no two faces meet).
 */
export function storeyElevation(plan: Pick<FloorPlan, 'height' | 'rooms'> & Partial<Pick<FloorPlan, 'storeys'>>, storey: number): number {
  let elevation = 0;
  for (let below = 0; below < storey; below++) elevation += storeyHeight(plan, below) + SLAB + GAP;
  return round(elevation);
}

/**
 * Height of a storey, floor to ceiling (PIECES-19): the one the author fixed, else its tallest room
 * (raised floor included). The storey above stands on it.
 */
export function storeyHeight(plan: Pick<FloorPlan, 'height' | 'rooms'> & Partial<Pick<FloorPlan, 'storeys'>>, storey: number): number {
  const fixed = plan.storeys?.[storey]?.height;
  if (fixed !== undefined) return fixed;
  const rooms = plan.rooms.filter(room => storeyOf(room) === storey);
  return Math.max(plan.height, ...rooms.map(room => roomCeilingY(plan, room) + (room.raise ?? 0)));
}

/**
 * Rooms taller than their storey (PIECES-19, greg 2026-12-18: « gérer la hauteur des pièces d'un étage,
 * des pièces plus grandes ou plus petites sur un même étage »). A storey of a fixed height keeps the
 * storey above where it is; a room taller than it goes up through the storeys above: built as itself up
 * to its storey's height, then as open rooms (no floor, PIECES-14) of the same footprint on each storey
 * it crosses, up to its own ceiling. Nothing may stand over it there.
 */
export function tallRoomPieces(plan: FloorPlan, room: PlanRoom): { storey: number; height: number }[] {
  if (plan.storeys?.[storeyOf(room)]?.height === undefined) return [];
  const count = storeyCount(plan);
  const top = storeyElevation(plan, storeyOf(room)) + roomCeilingY(plan, room);
  const pieces: { storey: number; height: number }[] = [];
  for (let above = storeyOf(room) + 1; above < count && top > storeyElevation(plan, above) + 0.05; above++) {
    const floor = storeyElevation(plan, above);
    // Each piece stops at its storey, the last one at the room's own ceiling.
    const over = above + 1 < count && top > storeyElevation(plan, above + 1) + 0.05;
    pieces.push({ storey: above, height: round(Math.max(0.3, over ? storeyHeight(plan, above) : top - floor)) });
  }
  return pieces;
}

/** The upper parts of a tall room, as rooms of the storeys it crosses. */
function piecesAsRooms(plan: FloorPlan, room: PlanRoom): PlanRoom[] {
  const { raise: _raise, elevation: _elevation, skirting: _skirting, wallBases: _wallBases, floorZones: _floorZones, ...rest } = room;
  void _raise;
  void _elevation;
  void _skirting;
  void _wallBases;
  void _floorZones;
  const pieces = tallRoomPieces(plan, room);
  return pieces.map((piece, index) => ({ ...rest, id: `${room.id}-haut-${index + 1}`, storey: piece.storey, height: piece.height, open: true, lights: index === pieces.length - 1 ? room.lights : false }) as PlanRoom);
}

/** The room a part of a tall room comes from (`hall-haut-1` → `hall`), or undefined for a room of its own. */
export function tallRoomOf(plan: Pick<FloorPlan, 'rooms'>, id: string): PlanRoom | undefined {
  if (plan.rooms.some(room => room.id === id && !room.open)) return undefined;
  const base = /^(.+)-haut-\d+$/.exec(id)?.[1];
  return base === undefined ? undefined : plan.rooms.find(room => room.id === base);
}

/**
 * The rooms of a stair core or of a lift's shaft (ASC-4, greg 2027-01-01: « ça bloque […] la cage
 * n'est pas liée avec l'étage au-dessus ») go up to the ceiling of their storey, whatever the height
 * they were laid with: under a storey taller than the plan's height, a shaft closed at that height
 * stopped the cabin on its ceiling and left a hole up to the next floor. The last one keeps its own.
 * So does a room a little taller than the height fixed for its storey, under another one (ETAGES-ESSAI-1):
 * not enough to go through the storey above, its ceiling and walls stood out of that floor, a sill at the
 * top of every flight and at every door.
 */
export function withCoreHeights(plan: FloorPlan): FloorPlan {
  const under = (room: PlanRoom) => plan.rooms.some(other => storeyOf(other) === storeyOf(room) + 1 && roomRects(other).some(a => roomRects(room).some(b => {
    const common = intersection(a, b);
    return common !== undefined && common.width > 1e-3 && common.depth > 1e-3;
  })));
  const goesUp = (room: PlanRoom) => (room.core !== undefined && plan.rooms.some(other => other.core === room.core && storeyOf(other) === storeyOf(room) + 1))
    || (plan.storeys?.[storeyOf(room)]?.height !== undefined && roomCeilingY(plan, room) > storeyHeight(plan, storeyOf(room)) + 1e-6 && !tallRoomPieces(plan, room).length && under(room));
  if (!plan.rooms.some(goesUp)) return plan;
  return { ...plan, rooms: plan.rooms.map(room => {
    if (!goesUp(room)) return room;
    const height = round(storeyHeight(plan, storeyOf(room)) - (room.elevation ?? 0));
    return Math.abs((room.height ?? plan.height) - height) < 1e-6 ? room : { ...room, height };
  }) };
}

/** The plan as built (PIECES-19): each room taller than its storey cut at it, open rooms above for the rest. */
export function withTallRooms(plan: FloorPlan): FloorPlan {
  if (storeyCount(plan) < 2 || !plan.storeys?.some(item => item.height !== undefined)) return plan;
  const added: PlanRoom[] = [];
  const tops = new Map<PlanRoom, number>();
  const rooms = plan.rooms.map(room => {
    const pieces = piecesAsRooms(plan, room);
    if (!pieces.length) return room;
    added.push(...pieces);
    tops.set(room, pieces.at(-1)!.storey!);
    return { ...room, height: round(storeyHeight(plan, storeyOf(room)) - (room.elevation ?? 0)) };
  });
  if (!added.length) return plan;
  // A lamp laid in it hangs from its ceiling, at the top.
  const lamps = plan.lamps.map(lamp => {
    const top = [...tops].find(([room]) => storeyOf(room) === storeyOf(lamp) && inRoom(room, lamp.x, lamp.z))?.[1];
    return top === undefined ? lamp : { ...lamp, storey: top };
  });
  return { ...plan, rooms: [...rooms, ...added], lamps };
}

/** The pillars and interior walls of a tall room, up to its ceiling in one piece (they are built on its own storey). */
export function withTallPosts(plan: FloorPlan, entities: Entity[], roomOf: (item: { readonly pillar?: FloorPlan['pillars'][number]; readonly partition?: FloorPlan['partitions'][number] }) => PlanRoom | undefined): Entity[] {
  const heights = new Map<string, number>();
  const note = (key: string, room: PlanRoom | undefined) => {
    if (room && tallRoomPieces(plan, room).length) heights.set(key, roomCeilingY(plan, room) - (room.elevation ?? 0));
  };
  for (const pillar of plan.pillars) note(`plan-pillar-${pillar.id}`, roomOf({ pillar }));
  for (const partition of plan.partitions) note(`plan-partition-${partition.id}`, roomOf({ partition }));
  if (!heights.size) return entities;
  // An interior wall with openings is several boxes: those that reach its top go up, from where they stand.
  const partOf = (entity: Entity) => (entity.id.startsWith('plan-partition-') ? entity.id.replace(/-\d+(-e\d+)?$/, '') : undefined);
  const spans = new Map<string, [foot: number, top: number]>();
  for (const entity of entities) {
    const key = partOf(entity);
    if (!key || !heights.has(key)) continue;
    const [foot, top] = spans.get(key) ?? [Infinity, -Infinity];
    spans.set(key, [Math.min(foot, entity.position[1] - entity.size[1] / 2), Math.max(top, entity.position[1] + entity.size[1] / 2)]);
  }
  return entities.map(entity => {
    const key = partOf(entity), span = key ? spans.get(key) : undefined, full = heights.get(entity.id) ?? (key ? heights.get(key) : undefined);
    if (full === undefined) return entity;
    const bottom = entity.position[1] - entity.size[1] / 2;
    if (span && entity.position[1] + entity.size[1] / 2 < span[1] - 1e-3) return entity;
    const height = span ? full - (bottom - span[0]) : full;
    return { ...entity, position: [entity.position[0], round(bottom + height / 2), entity.position[2]], size: [entity.size[0], round(height), entity.size[2]] } as Entity;
  });
}

/**
 * The plan of one storey: its own rooms, walls, pillars, lamps, openings, ducts, and the teleports between
 * its ducts. A room of a storey below that goes up through it is there too, as an open room (PIECES-23):
 * a wall between it and a room of this storey has two sides, so an opening there leads somewhere.
 */
export function storeyPlan(plan: FloorPlan, storey: number): FloorPlan {
  const mine = <T extends Storeyed>(items: readonly T[]) => items.filter(item => storeyOf(item) === storey).map(item => {
    const copy = { ...item } as T & { storey?: number };
    delete copy.storey;
    return copy as T;
  });
  const ducts = mine(plan.ducts);
  const ids = new Set(ducts.map(duct => duct.id));
  const rest = { ...plan };
  delete rest.storeys;
  // Floor hatches join two storeys (PIECES-2): built and checked on the whole plan.
  delete rest.hatches;
  delete rest.lifts;
  delete rest.wells;
  return {
    ...rest, rooms: [...mine(plan.rooms), ...mine(plan.rooms.filter(room => storeyOf(room) < storey).flatMap(room => piecesAsRooms(plan, room)))], pillars: mine(plan.pillars), lamps: mine(plan.lamps), partitions: mine(plan.partitions),
    ducts, doors: mine(plan.doors), portals: plan.portals.filter(portal => ids.has(portal.from) && ids.has(portal.to)), stairs: mine(plan.stairs),
  };
}

/**
 * The plan with one storey replaced by `edited` (a plan of that storey alone, as the plan's
 * window edits it): the other storeys stay as they are. New ids that another storey already uses
 * get a suffix; teleports that join two storeys stay.
 */
export function withStorey(plan: FloorPlan, storey: number, edited: FloorPlan): FloorPlan {
  // The upper part of a room of a storey below is that room's: it is set there, never kept here.
  const parts = new Set(edited.rooms.filter(room => tallRoomOf(plan, room.id)).map(room => room.id));
  if (parts.size) edited = { ...edited, rooms: edited.rooms.filter(room => !parts.has(room.id)) };
  const others = <T extends Storeyed>(items: readonly T[]) => items.filter(item => storeyOf(item) !== storey);
  const taken = new Set([...others(plan.stairs), ...others(plan.rooms), ...others(plan.pillars), ...others(plan.lamps), ...others(plan.partitions), ...others(plan.ducts), ...others(plan.doors)].map(item => (item as unknown as { id: string }).id));
  const renamed = new Map<string, string>();
  const tag = <T extends { readonly id: string }>(items: readonly T[]) => items.map(item => {
    let id = item.id;
    if (taken.has(id)) {
      let next = 2;
      while (taken.has(`${item.id}-e${storey}${next > 2 ? `-${next}` : ''}`)) next++;
      id = `${item.id}-e${storey}${next > 2 ? `-${next}` : ''}`;
      renamed.set(item.id, id);
    }
    taken.add(id);
    return { ...item, id, ...(storey ? { storey } : {}) };
  });
  const ducts = tag(edited.ducts);
  const mineBefore = new Set(storeyPlan(plan, storey).ducts.map(duct => duct.id));
  // Teleports: those of the edited storey (renamed with their ducts), and those joining two storeys.
  const across = plan.portals.filter(portal => !(mineBefore.has(portal.from) && mineBefore.has(portal.to)));
  const inside = edited.portals.map(portal => ({ ...portal, from: renamed.get(portal.from) ?? portal.from, to: renamed.get(portal.to) ?? portal.to }));
  const ductIds = new Set([...others(plan.ducts).map(duct => duct.id), ...ducts.map(duct => duct.id)]);
  // A shaft to a duct of another storey (lot CONDUITS-19) follows its new name, and goes with it.
  const joined = (duct: PlanDuct): PlanDuct => (duct.openings?.some(item => item.shaft !== undefined && item.to && (renamed.has(item.to) || !ductIds.has(item.to)))
    ? { ...duct, openings: duct.openings.map(item => (item.shaft !== undefined && item.to && mineBefore.has(item.to) && renamed.has(item.to) ? { ...item, to: renamed.get(item.to)! } : item)).filter(item => item.shaft === undefined || !item.to || ductIds.has(item.to)) }
    : duct);
  return {
    ...plan, height: edited.height, wall: edited.wall, ambience: edited.ambience,
    rooms: [...others(plan.rooms), ...tag(edited.rooms)], pillars: [...others(plan.pillars), ...tag(edited.pillars)],
    lamps: [...others(plan.lamps), ...tag(edited.lamps)], partitions: [...others(plan.partitions), ...tag(edited.partitions)],
    ducts: [...others(plan.ducts), ...ducts].map(joined), doors: [...others(plan.doors), ...tag(edited.doors)], stairs: [...others(plan.stairs), ...tag(edited.stairs)],
    portals: [...across, ...inside].filter(portal => ductIds.has(portal.from) && ductIds.has(portal.to)),
  } as FloorPlan;
}

/** The ducts of the other storeys, their heights measured from the floor of `storey` (lot CONDUITS-19): a shaft may lead to them. */
export function otherDucts(plan: FloorPlan, storey: number): StoreyDuct[] {
  const from = storeyElevation(plan, storey);
  return plan.ducts.filter(duct => storeyOf(duct) !== storey).map(duct => {
    const base = round(storeyElevation(plan, storeyOf(duct)) - from);
    const { storey: _storey, elevation: _elevation, ...rest } = duct;
    void _storey;
    void _elevation;
    return { ...rest, levels: ductLevels(duct).map(level => round(level + base)), base };
  });
}

/** The floors and ceilings a shaft goes through, cut round it (lot CONDUITS-19): its walls stand in the hole. */
export function withShaftHoles(plan: FloorPlan, entities: Entity[]): Entity[] {
  let all = entities;
  let count = 0;
  for (const duct of plan.ducts) {
    if (!duct.openings?.some(item => item.shaft !== undefined)) continue;
    const storey = storeyOf(duct);
    const up = storeyElevation(plan, storey);
    for (const shaft of ductShafts(duct, [...plan.ducts.filter(item => storeyOf(item) === storey), ...otherDucts(plan, storey)])) {
      if (!shaft.lost) all = cutSlabs(all, shaftOuter(shaft.place), round(up + shaft.high), round(up + shaft.low), `g${++count}`);
    }
  }
  return all;
}

/**
 * The entities of every storey (`build` makes those of one storey's plan): raised to their
 * storey's elevation, an id that a lower storey already has suffixed with its storey.
 */
export function storeyEntities(plan: FloorPlan, build: (plan: FloorPlan, storey: number) => Entity[]): Entity[] {
  if (storeyCount(plan) <= 1) return build(plan, 0);
  const seen = new Set<string>();
  const all: Entity[] = [];
  for (let storey = 0; storey < storeyCount(plan); storey++) {
    const rise = storeyElevation(plan, storey);
    const own = storeyPlan(plan, storey);
    if (!own.rooms.length) continue; // a storey just added (« + Étage ») builds nothing until it has a room
    for (const entity of build(own, storey)) {
      const id = seen.has(entity.id) ? `${entity.id}-e${storey}` : entity.id;
      seen.add(id);
      all.push(rise ? { ...entity, id, position: [entity.position[0], round(entity.position[1] + rise), entity.position[2]] } : { ...entity, id });
    }
  }
  return all;
}

/** Steepest stairs R-01 climbs (as the ducts' stairs, `DUCT_CLIMB.stairsSlope`): 1 up for 2 along. */
export const STAIRS_SLOPE = 0.5;
/** Human steps (lot ES-2, greg 2026-12-10): 17 cm high, 28 cm deep; only the humanoid climbs them. */
export const HUMAN_STEP = { riser: 0.17, tread: 0.28 } as const;
const RAIL = { height: 0.9, thickness: 0.05 } as const;

export type PlanStairs = FloorPlan['stairs'][number];

/** Where stairs stand: their footprint, rise, from the floor of their storey to the one above. */
export function stairsShape(plan: Pick<FloorPlan, 'height' | 'rooms'> & Partial<Pick<FloorPlan, 'storeys'>>, stairs: PlanStairs) {
  const storey = stairs.storey ?? 0;
  const bottom = storeyElevation(plan, storey);
  const rise = round(storeyElevation(plan, storey + 1) - bottom);
  const human = stairs.steps === 'human';
  // A stairwell of the tank (lot ES-3): its own footprint, the way out on the storey above.
  if (isCage(stairs)) {
    const cage = cageShape(stairs, rise);
    const sign = stairs.direction[0] === '+' ? 1 : -1;
    const alongX = stairs.direction[1] === 'x';
    return { storey, bottom, rise, run: alongX ? cage.rect.width : cage.rect.depth, rect: cage.rect, top: cage.inner ?? cage.top, alongX, sign, riser: undefined, cage };
  }
  // Human steps: as many as 17 cm allow, each 28 cm deep; robot steps: a slope of 1/2.
  const count = Math.ceil(rise / HUMAN_STEP.riser - 1e-6);
  const run = human ? round(count * HUMAN_STEP.tread) : round(Math.ceil(rise / STAIRS_SLOPE / 0.05 - 1e-6) * 0.05);
  const riser = human ? round(rise / count) : undefined;
  const sign = stairs.direction[0] === '+' ? 1 : -1;
  const alongX = stairs.direction[1] === 'x';
  const [a, b] = alongX ? [stairs.x, stairs.x + sign * run] : [stairs.z, stairs.z + sign * run];
  const low = Math.min(a, b);
  const half = stairs.width / 2;
  const rect: Rect = alongX
    ? { x: round(low), z: round(stairs.z - half), width: run, depth: stairs.width }
    : { x: round(stairs.x - half), z: round(low), width: stairs.width, depth: run };
  const top: readonly [number, number] = alongX ? [round(stairs.x + sign * run), stairs.z] : [stairs.x, round(stairs.z + sign * run)];
  return { storey, bottom, rise, run, rect, top, alongX, sign, riser, cage: undefined };
}

/**
 * Stairs between storeys (PL-6a): the kit's stairs from one floor to the next; the slabs over
 * them (the floor of the storey above, the ceiling under it) are cut around their footprint; a
 * rail on the three sides of the stairwell where R-01 would fall (not the side it arrives by).
 */
export function withStairs(plan: FloorPlan, entities: readonly Entity[]): Entity[] {
  if (!plan.stairs.length) return [...entities];
  let all = [...entities];
  for (const stairs of plan.stairs) {
    const shape = stairsShape(plan, stairs);
    const upper = shape.bottom + shape.rise;
    // A stairwell (lot ES-3) opens the slabs over its inside only: its walls stand through them.
    const hole = shape.cage ? shape.cage.inside : shape.rect;
    const cut: Entity[] = [];
    // A slab cut by two stairs: the pieces of the second take its id too, so that none repeats.
    const taken = new Set(all.map(entity => entity.id));
    // The lowest underside of the slabs cut here: from it up to the floor above, the hole's edges are lined.
    let slabLow = upper;
    for (const entity of all) {
      const y = entity.position[1];
      const h = entity.size[1];
      const slab = (entity.structure === 'floor' || entity.structure === 'ceiling') && !entity.shape && !ofDuct(entity) && y > shape.bottom + 1 && y - h / 2 < upper + 0.01 && !entity.id.startsWith(`plan-stairs-${stairs.id}-`);
      const pieces = slab ? cutSlab(entity, hole, index => !index ? entity.id : taken.has(`${entity.id}-t${index + 1}`) ? `${entity.id}-${stairs.id}-t${index + 1}` : `${entity.id}-t${index + 1}`) : undefined;
      if (!pieces) {
        cut.push(entity);
        continue;
      }
      if (pieces.length) slabLow = Math.min(slabLow, y - h / 2);
      cut.push(...pieces);
    }
    all = cut;
    if (shape.cage) {
      // In the finish of the walls of the room it stands in (a special room of that room's look).
      const [cx, cz] = [shape.cage.inside.x + shape.cage.inside.width / 2, shape.cage.inside.z + shape.cage.inside.depth / 2];
      const room = plan.rooms.find(item => (item.storey ?? 0) === shape.storey && cx > item.x && cx < item.x + item.width && cz > item.z && cz < item.z + item.depth);
      // A lid over it, unless another cage stands on it on the storey above (the climb goes on).
      const stacked = plan.stairs.some(other => other !== stairs && isCage(other) && (other.storey ?? 0) === shape.storey + 1
        && intersection(cageShape(other, shape.rise).rect, shape.cage.rect) !== undefined);
      all.push(...cageEntities(stairs, shape.bottom, shape.rise, room ? { material: room.walls.material, ...(room.walls.tint ? { tint: room.walls.tint } : {}) } : undefined, !stacked,
        (plan.rooms.find(item => item.core !== undefined && item.core === stairs.core && (item.storey ?? 0) === shape.storey + 1)?.height ?? plan.height) - 0.01, room));
      continue;
    }
    const { rect, alongX, sign } = shape;
    // Finished (answers 283-286): its sides, a closet under it (then open underneath), the camera.
    const rooms = plan.rooms.filter(item => (item.storey ?? 0) === shape.storey);
    const [mx, mz] = [rect.x + rect.width / 2, rect.z + rect.depth / 2];
    const home = rooms.find(item => mx > item.x && mx < item.x + item.width && mz > item.z && mz < item.z + item.depth);
    const flight = { rect, alongX, sign, bottom: shape.bottom, rise: shape.rise, run: shape.run };
    // The walls of the plan under an open flight stop at its underside (docs/255).
    if (stairs.open || stairs.closet) all = wallsUnderFlight(flight, all);
    all.push({
      id: `plan-stairs-${stairs.id}`, label: `Escalier · ${stairs.id}`, structure: 'floor', solid: false, shape: 'stairs', slope: stairs.direction,
      ...(shape.riser ? { riser: shape.riser } : {}), ...(stairs.open || stairs.closet ? { open: true } : {}), ...(stairs.camera === false ? { mesh: { camera: false } } : {}),
      color: '#9aa1a6', position: [round(rect.x + rect.width / 2), round(shape.bottom + shape.rise / 2), round(rect.z + rect.depth / 2)],
      size: [rect.width, shape.rise, rect.depth],
    } as Entity);
    // Rails on the storey above: both long sides, and the side over the first step.
    const t = RAIL.thickness;
    const rails: Rect[] = alongX
      ? [{ x: rect.x, z: rect.z - t, width: rect.width, depth: t }, { x: rect.x, z: rect.z + rect.depth, width: rect.width, depth: t },
        { x: sign > 0 ? rect.x - t : rect.x + rect.width, z: rect.z - t, width: t, depth: rect.depth + 2 * t }]
      : [{ x: rect.x - t, z: rect.z, width: t, depth: rect.depth }, { x: rect.x + rect.width, z: rect.z, width: t, depth: rect.depth },
        { x: rect.x - t, z: sign > 0 ? rect.z - t : rect.z + rect.depth, width: rect.width + 2 * t, depth: t }];
    all.push(...stairTrims(stairs, flight, rooms, home ? { material: home.walls.material, ...(home.walls.tint ? { tint: home.walls.tint } : {}) } : undefined));
    // A side walled up to the storey above needs no rail there.
    const walled = flightSides(flight).filter((_, index) => sideModes(stairs, rooms, flight)[index] === 'wall').map(side => side.line);
    const kept = rails.filter((rail, index) => index > 1 || !walled.some(line => Math.abs((alongX ? (index ? rail.z : rail.z + rail.depth) : (index ? rail.x : rail.x + rail.width)) - line) < 1e-6));
    // The gap between the ceiling under the storey above and its floor, seen from the stairs at the
    // hole's edges: lined on its four sides, just outside the hole (greg 2026-12-12, closed like the cage).
    const lining = upper - slabLow > 0.01
      ? [{ x: rect.x - t, z: rect.z - t, width: rect.width + 2 * t, depth: t }, { x: rect.x - t, z: rect.z + rect.depth, width: rect.width + 2 * t, depth: t },
        { x: rect.x - t, z: rect.z, width: t, depth: rect.depth }, { x: rect.x + rect.width, z: rect.z, width: t, depth: rect.depth }]
      : [];
    const boxes = [...kept.map(rail => ({ rect: rail, low: upper, high: upper + RAIL.height })), ...lining.map(item => ({ rect: item, low: slabLow, high: upper }))];
    // One entity for all of them, a box each (its colliders, drawn box by box): a level counts its
    // objects (Complexe is at its limit), not the boxes of one.
    if (boxes.length) {
      const [x0, z0] = [Math.min(...boxes.map(box => box.rect.x)), Math.min(...boxes.map(box => box.rect.z))];
      const [x1, z1] = [Math.max(...boxes.map(box => box.rect.x + box.rect.width)), Math.max(...boxes.map(box => box.rect.z + box.rect.depth))];
      const [y0, y1] = [Math.min(...boxes.map(box => box.low)), Math.max(...boxes.map(box => box.high))];
      const [w, d, hh] = [x1 - x0, z1 - z0, y1 - y0];
      const part = (value: number, from: number, length: number) => round((value - from) / length);
      all.push({
        id: `plan-stairs-${stairs.id}-garde-corps`, label: `Garde-corps · escalier ${stairs.id}`, structure: 'wall', solid: true, castShadow: false,
        // Panels like the ceilings, without shadow like them: the same batch of the static decor.
        color: '#7d868c', surface: { material: 'panels', tint: '#7d868c' },
        position: [round(x0 + w / 2), round(y0 + hh / 2), round(z0 + d / 2)], size: [round(w), round(hh), round(d)],
        colliders: boxes.map(({ rect: box, low, high }) => ({ min: [part(box.x, x0, w), part(low, y0, hh), part(box.z, z0, d)], max: [part(box.x + box.width, x0, w), part(high, y0, hh), part(box.z + box.depth, z0, d)] })),
      } as Entity);
    }
  }
  return all;
}

/** The teleports between two storeys (PL-6b): a portal whose two ducts are on different storeys. */
export function crossStoreyPortals(plan: FloorPlan): FloorPlan['portals'] {
  const storeyOfDuct = new Map(plan.ducts.map(duct => [duct.id, storeyOf(duct)] as const));
  return plan.portals.filter(portal => storeyOfDuct.has(portal.from) && storeyOfDuct.has(portal.to) && storeyOfDuct.get(portal.from) !== storeyOfDuct.get(portal.to) && !storeyFall(plan, portal));
}

/**
 * A fall between storeys (PL-6c, greg's answer of 2026-12-10, 14 h 39): the dead end of a duct
 * linked to a duct of a lower storey that runs right under it opens down into it. Its floor (and
 * the slabs under it, and the lower duct's roof) are cut over the inside square at the end, a
 * shaft of the duct's look runs down between them; R-01 falls in and never climbs back.
 */
export interface StoreyFall {
  readonly portal: FloorPlan['portals'][number];
  readonly upper: PlanDuct;
  readonly lower: PlanDuct;
  readonly lowerStorey: number;
  /** The inside square, on the ground. */
  readonly hole: Rect;
  /** Height above the ground of the upper duct's inside floor, and of the lower one's inside top. */
  readonly top: number;
  readonly bottom: number;
}

export function storeyFall(plan: FloorPlan, portal: FloorPlan['portals'][number]): StoreyFall | undefined {
  if (portal.fromEnd === undefined) return undefined;
  const upper = plan.ducts.find(duct => duct.id === portal.from);
  const lower = plan.ducts.find(duct => duct.id === portal.to);
  if (!upper || !lower || !upper.capped?.[portal.fromEnd] || storeyOf(lower) >= storeyOf(upper)) return undefined;
  const end = ductEnds(upper)[portal.fromEnd]!;
  const hole = capHole(end, upper);
  const under = insideUnder(lower, hole);
  if (!under) return undefined;
  const levels = ductLevels(upper);
  const top = round(storeyElevation(plan, storeyOf(upper)) + (portal.fromEnd ? levels.at(-1)! : levels[0]!));
  const bottom = round(storeyElevation(plan, storeyOf(lower)) + under.level + ductHeight(lower));
  return bottom < top - 0.1 ? { portal, upper, lower, lowerStorey: storeyOf(lower), hole, top, bottom } : undefined;
}

export const storeyFalls = (plan: FloorPlan) => plan.portals.flatMap(portal => storeyFall(plan, portal) ?? []);

/** The holes of the ducts' roofs on a storey (PL-6c), by duct id: where a duct above falls in. */
export function fallRoofHoles(plan: FloorPlan, storey: number): Record<string, Rect[]> {
  const holes: Record<string, Rect[]> = {};
  for (const fall of storeyFalls(plan)) if (fall.lowerStorey === storey) (holes[fall.lower.id] ??= []).push(fall.hole);
  return holes;
}

/**
 * The shafts of the falls (PL-6c): the floors and ceilings between the two ducts cut over the hole
 * (the upper duct's own floor too), and the shaft's four walls from the lower duct's roof up to the
 * upper duct's floor, one entity of four boxes.
 */
/** Whether a room of the storey under `storey` lies under a rectangle (PL-21): its middle is in one. */
export function storeyBelow(plan: FloorPlan, storey: number): ((rect: Rect) => boolean) | undefined {
  if (storey < 1) return undefined;
  const lower = storeyPlan(plan, storey - 1);
  return rect => lower.rooms.some(room => rect.x + rect.width / 2 > room.x && rect.x + rect.width / 2 < room.x + room.width && rect.z + rect.depth / 2 > room.z && rect.z + rect.depth / 2 < room.z + room.depth);
}

/**
 * The floors and ceilings under an opening of a duct's floor upstairs (PL-21) cut away: R-01 falls
 * into the room of the storey below.
 */
export function withOpeningFalls(plan: FloorPlan, entities: Entity[]): Entity[] {
  let all = entities;
  for (const duct of plan.ducts) {
    const storey = storeyOf(duct);
    const below = storeyBelow(plan, storey);
    if (!below || !duct.openings?.some(item => item.face === 'bottom')) continue;
    const floor = storeyElevation(plan, storey);
    for (const place of openingPlaces(duct)) {
      if (place.opening.face !== 'bottom' || openingFall(place, { below }) !== 'storey') continue;
      all = cutSlabs(all, place.inside, round(floor + 0.02), round(floor - 1.2));
    }
  }
  return all;
}

/**
 * A slab cut around a hole (in plan), or undefined when the hole misses it. A merged slab (a duct's
 * plates and socles, PL-29) is cut collider by collider and stays one entity while its pieces fit in
 * 12 colliders; past that, or for a plain slab, each piece is an entity (`idOf(index)`, index 0 the
 * slab's own id).
 */
export function cutSlab(entity: Entity, hole: Rect, idOf: (index: number) => string): Entity[] | undefined {
  const [x, y, z] = entity.position;
  const [w, h, d] = entity.size;
  const boxes = (entity.colliders ?? [{ min: [0, 0, 0], max: [1, 1, 1] }]).map(({ min, max }) => ({
    rect: { x: x - w / 2 + min[0]! * w, z: z - d / 2 + min[2]! * d, width: (max[0]! - min[0]!) * w, depth: (max[2]! - min[2]!) * d } as Rect,
    low: y - h / 2 + min[1]! * h, high: y - h / 2 + max[1]! * h,
  }));
  if (!boxes.some(({ rect }) => { const over = intersection(rect, hole); return over && over.width >= 0.001 && over.depth >= 0.001; })) return undefined;
  const pieces = boxes.flatMap(({ rect, low, high }) => subtractAll([rect], [hole]).map(piece => ({ rect: piece, low, high })));
  if (!entity.colliders || pieces.length > 12) {
    const { colliders: _whole, ...plain } = entity;
    void _whole;
    return pieces.map((piece, index) => ({
      ...plain, id: idOf(index),
      position: [round(piece.rect.x + piece.rect.width / 2), round((piece.low + piece.high) / 2), round(piece.rect.z + piece.rect.depth / 2)],
      size: [round(piece.rect.width), round(piece.high - piece.low), round(piece.rect.depth)],
    } as Entity));
  }
  if (!pieces.length) return [];
  const lowX = Math.min(...pieces.map(item => item.rect.x));
  const highX = Math.max(...pieces.map(item => item.rect.x + item.rect.width));
  const lowZ = Math.min(...pieces.map(item => item.rect.z));
  const highZ = Math.max(...pieces.map(item => item.rect.z + item.rect.depth));
  const lowY = Math.min(...pieces.map(item => item.low));
  const highY = Math.max(...pieces.map(item => item.high));
  const size: [number, number, number] = [round(highX - lowX), round(highY - lowY), round(highZ - lowZ)];
  const part = (value: number, from: number, span: number) => Math.min(1, Math.max(0, round((value - from) / span)));
  return [{
    ...entity, position: [round((lowX + highX) / 2), round((lowY + highY) / 2), round((lowZ + highZ) / 2)], size,
    colliders: pieces.map(({ rect, low, high }) => ({
      min: [part(rect.x, lowX, size[0]), part(low, lowY, size[1]), part(rect.z, lowZ, size[2])],
      max: [part(rect.x + rect.width, lowX, size[0]), part(high, lowY, size[1]), part(rect.z + rect.depth, lowZ, size[2])],
    })),
  } as Entity];
}

/** Whether an entity is a duct's own: a hole in the building's slabs leaves its floor whole where it goes across (lot CONDUITS-15). */
const ofDuct = (entity: Entity) => entity.id.startsWith('plan-duct-');

/** Names for the pieces of slabs cut: the usual one, or the next number free where another hole cut the same slab before. */
function pieceNames(entities: readonly Entity[]) {
  const used = new Set(entities.map(entity => entity.id));
  return (id: string, mark: string, index: number) => {
    if (!index) return id;
    let number = index + 1;
    while (used.has(`${id}-${mark}${number}`)) number++;
    used.add(`${id}-${mark}${number}`);
    return `${id}-${mark}${number}`;
  };
}

/** Floors and ceilings between `bottom` and `top` cut around a hole (they stay whole elsewhere). */
export function cutSlabs(entities: readonly Entity[], hole: Rect, top: number, bottom: number, tag = 'o'): Entity[] {
  const cut: Entity[] = [];
  const name = pieceNames(entities);
  for (const entity of entities) {
    const y = entity.position[1];
    const h = entity.size[1];
    const slab = (entity.structure === 'floor' || entity.structure === 'ceiling') && !entity.shape && !entity.mechanism && !ofDuct(entity) && y - h / 2 < top && y + h / 2 > bottom + 0.01;
    const pieces = slab ? cutSlab(entity, hole, index => name(entity.id, tag === 'o' ? tag : `${tag}-`, index)) : undefined;
    if (!pieces) {
      cut.push(entity);
      continue;
    }
    cut.push(...pieces);
  }
  return cut;
}

export function withStoreyFalls(plan: FloorPlan, entities: Entity[]): Entity[] {
  const falls = storeyFalls(plan);
  if (!falls.length) return entities;
  let all = entities;
  for (const fall of falls) {
    const { hole, top, bottom } = fall;
    const cut: Entity[] = [];
    const name = pieceNames(all);
    for (const entity of all) {
      const y = entity.position[1];
      const h = entity.size[1];
      const slab = (entity.structure === 'floor' || entity.structure === 'ceiling') && !entity.shape && !entity.mechanism && y - h / 2 < top + 0.02 && y + h / 2 > bottom + 0.01;
      const pieces = slab ? cutSlab(entity, hole, index => name(entity.id, 'f', index)) : undefined;
      if (!pieces) {
        cut.push(entity);
        continue;
      }
      cut.push(...pieces);
    }
    all = cut;
    const s = DUCT.shell;
    const outer: Rect = { x: round(hole.x - s), z: round(hole.z - s), width: round(hole.width + 2 * s), depth: round(hole.depth + 2 * s) };
    const rings: Rect[] = [
      { x: outer.x, z: outer.z, width: outer.width, depth: s }, { x: outer.x, z: round(hole.z + hole.depth), width: outer.width, depth: s },
      { x: outer.x, z: hole.z, width: s, depth: hole.depth }, { x: round(hole.x + hole.width), z: hole.z, width: s, depth: hole.depth },
    ];
    const height = round(top - bottom);
    const look = DUCT_LOOKS[ductLook(fall.upper)];
    const part = (value: number, from: number, size: number) => round((value - from) / size);
    all = [...all, {
      id: `plan-fall-${fall.portal.id}`, label: `Puits · ${fall.upper.id} → ${fall.lower.id}`, structure: 'wall', solid: true, color: look.wall.tint,
      // The finish of the ducts' walls, scale included: the same batch of the static decor as their shells.
      surface: { material: look.wall.material, tint: look.wall.tint, ...(look.wall.scale ? { scale: look.wall.scale } : {}), metalness: 0.02, roughness: look.metal ? 0.6 : 0.95 },
      position: [round(outer.x + outer.width / 2), round(bottom + height / 2), round(outer.z + outer.depth / 2)], size: [outer.width, height, outer.depth],
      colliders: rings.map(ring => ({
        min: [part(ring.x, outer.x, outer.width), 0, part(ring.z, outer.z, outer.depth)],
        max: [part(ring.x + ring.width, outer.x, outer.width), 1, part(ring.z + ring.depth, outer.z, outer.depth)],
      })),
    } as Entity];
  }
  return all;
}

/** Why a teleport between storeys cannot be placed (as within a storey), or nothing. */
export function crossStoreyProblems(plan: FloorPlan): string[] {
  return crossStoreyPortals(plan).flatMap(portal => {
    const place = portalPlacement(plan.ducts, portal);
    return 'reason' in place ? [`Téléportation ${portal.id} entre étages : elle ${place.reason}`] : [];
  });
}

/**
 * The gates of the teleports between storeys (PL-6b): placed as within a storey, raised to the
 * storey of their duct; the target carries the climb to the other storey (its Y, added in play).
 */
export function withStoreyPortals(plan: FloorPlan, entities: Entity[]): Entity[] {
  const portals = crossStoreyPortals(plan);
  if (!portals.length) return entities;
  const storeyOfDuct = new Map(plan.ducts.map(duct => [duct.id, storeyOf(duct)] as const));
  const gates = portals.flatMap(portal => portalEntities(plan.ducts, portal).map(gate => {
    const back = gate.id.endsWith('-back');
    const here = storeyElevation(plan, storeyOfDuct.get(back ? portal.to : portal.from)!);
    const there = storeyElevation(plan, storeyOfDuct.get(back ? portal.from : portal.to)!);
    const mechanism = gate.mechanism?.type === 'teleport' ? { ...gate.mechanism, target: [gate.mechanism.target[0], round(there - here), gate.mechanism.target[2]] as [number, number, number] } : gate.mechanism;
    return { ...gate, position: [gate.position[0], round(gate.position[1] + here), gate.position[2]], mechanism } as Entity;
  }));
  return [...entities, ...gates];
}
