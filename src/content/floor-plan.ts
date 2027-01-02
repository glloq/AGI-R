import { DEFAULT_VIEW, hidesBehind, isWindow, SILL, sillOf, windowLook } from './windows';
import { FLOOR_ZONE, zoneLayers, zonePieces } from './floor-zones';
import { holesOf, panelsOf, partLengths } from './wall-openings';
import { WALL_BASE, wallBaseRuns, wallPieces, type WallGap } from './wall-bases';
import { DOOR_LOOK_SPECS, doorLook, doorMotion, doorMotionsFor, DOOR_MOTION_LABELS, type DoorMotion, ROOM_LIGHT_MODES, type RoomLightMode, doorLooksFor, LAMP_LOOK_SPECS, OPENING_DEFAULTS, OPENING_FRAMES, type DoorFrame, openingKindsFor, PILLAR_LOOKS, themeLamp, type LampLook, ROOM_THEMES, roomRects, SKIRTING_STYLES, skirtingLook, type SkirtingStyle, THEME_LIGHTS, type DoorLook, type OpeningKind, type PillarShape, type RoomTheme } from './floor-plan-data';
import { withDuctTubes } from './duct-tubes';
import { DUCT, ductHeight, ductLevels, ductsTouch, levelAlong, DUCT_DECK, autoHatchLinks, gateLinks, isGateZone, trapGrateLinks, ductEnds, isHatchReader, keyHatchLinks, ductEntities, ductFootprint, ductLowOver, ductProblem, ductRamps, junctionAt, portalEntities, portalPlacement, wallHoles, type DuctSurroundings } from './floor-plan-ducts';
import { ductBeltLabel, ductBeltRun, isDuctBelt } from './duct-belt';
import { kitColors } from './asset-kit';
import { FRAME_SIZES, FRAME_STYLES, frameFor } from './opening-frame';
import { coreDoorProblems, settledCores } from './core-doors';
import { fittedStairs } from './stairs-fit';
import { crossStoreyProblems, otherDucts, withShaftHoles, fallRoofHoles, tallRoomOf, withCoreHeights, withTallPosts, withTallRooms, stairsShape, storeyBelow, withOpeningFalls, storeyCount, storeyElevation, storeyEntities, storeyLabel, storeyPlan, withStairs, withStoreyFalls, withStoreyPortals } from './floor-plan-storeys';
import { ductName } from './duct-name';
import { numberedName } from './numbered-name';
import { closetDoorOf, closetDoorTo, closetLinks } from './floor-plan-stair-trims';
import { standsAt } from './entity-boxes';
import { hatchProblems, withFloorHatches } from './floor-plan-hatches';
import { liftProblems, withStoreyLifts } from './floor-plan-lifts';
import { withClearRises } from './door-rise';
import { tallRoomProblems, voidProblems, wellProblems, wellRect, withOnePieceTallWalls, withStoreyVoids } from './floor-plan-voids';
import { inRoom, roomCeilingY, roomFloorY } from './room-rects';
import { keptWallFinishes, wallFinishAt, type FinishSide } from './wall-finishes';
import { area, bounds, connected, contains, intersection, normalize, subtractAll, type Rect } from './plan-rects';
import { currentRoomSchema, floorPlanSchema, ROOM_LIMITS, ROOM_SCHEMA_VERSION, STANDARD_LIGHTING, type Entity, type FloorPlan, type FloorPlanInput, type Room } from './room';
import { parsedPlan } from './parsed-plan';

/**
 * Floor plan → room structure (ADR 0019). Pure: the same plan always gives the same walls,
 * floors, ceilings, lintels and door leaves, with stable ids. A room is one rectangle or several
 * that touch (L, T, U…); a wall stands on every edge between a room and another room or the
 * outside, never between two parts of one room; an opening cuts a wall between
 * two rooms: a passage (with a lintel), a door (a leaf that rises), a sliding door (a leaf that
 * slides into the wall), an arch (no lintel) or a low passage for the robot.
 */

export { DOOR_LOOK_SPECS, doorLook, doorMotion, doorMotionsFor, DOOR_MOTION_LABELS, type DoorMotion, ROOM_LIGHT_MODES, SKIRTING_STYLES, type SkirtingStyle, type RoomLightMode, doorLooksFor, LAMP_LOOK_SPECS, OPENING_DEFAULTS, OPENING_FRAMES, type DoorFrame, openingKindsFor, PILLAR_LOOKS, themeLamp, type LampLook, ROOM_THEMES, roomRects, THEME_LIGHTS, type DoorLook, type OpeningKind, type PillarShape, type RoomTheme };

type PlanRoom = FloorPlan['rooms'][number];
type PlanDoor = FloorPlan['doors'][number];
type PlanPartition = FloorPlan['partitions'][number];
type Finish = PlanRoom['walls'];
type Vec3 = [number, number, number];

/** Slab thickness of floors and ceilings (m). */
export const SLAB = 0.15;
/** Outside faces of the walls (never seen from inside a room). */
export const EXTERIOR: Finish = { material: 'concrete', tint: '#8a9399' };
/**
 * Structure entities a storey of a plan may generate (greg, answer 320 of 2026-12-11: 110 → 150,
 * the room's limit having grown from 250 to 280 entities, 500 since 2026-12-12; 450 of 800 since the
 * industrial base, docs/162: the rooms out of sight are not drawn); the content fits in what is left.
 */
export const MAX_STRUCTURE = 450;

const EPS = 1e-6;
/** Tolerance to find the wall a door stands on (m). */
const ON_WALL = 0.05;
const round = (value: number) => Math.round(value * 1000) / 1000;

/**
 * A straight run of wall (or a door opening) on one line of the plan. `axis` is the direction of
 * the run: 'x' runs along X on the line z = `line`; 'z' runs along Z on x = `line`. `before` is
 * the room on the smaller side (north of an 'x' run, west of a 'z' run), `after` the other one.
 */
export interface Segment {
  readonly axis: 'x' | 'z';
  readonly line: number;
  readonly from: number;
  readonly to: number;
  readonly kind: 'wall' | 'door';
  readonly before?: PlanRoom;
  readonly after?: PlanRoom;
  readonly door?: PlanDoor;
}



/**
 * A room given new rectangles: merged where they can be, the largest as the main rectangle and
 * the others as parts. Refused (Error) when nothing is left or the room would be under 1 m.
 * `cut`: the room was divided or joined (its new walls take the room's covering, PIECES-32).
 */
export function withRects<T extends PlanRoom>(room: T, rects: readonly Rect[], cut = false): T {
  const [main, ...parts] = normalize(rects);
  if (!main) throw new Error(`« ${room.label} » disparaîtrait : supprimez-la avec la Main.`);
  if (main.width < 1 - EPS || main.depth < 1 - EPS) throw new Error(`« ${room.label} » ferait moins de 1 m : refusé.`);
  if (parts.some(item => Math.min(item.width, item.depth) < 0.25 - EPS)) throw new Error(`« ${room.label} » aurait une partie de moins de 25 cm : refusé.`);
  const next = { ...room, x: main.x, z: main.z, width: main.width, depth: main.depth } as T;
  if (parts.length) next.parts = parts;
  else delete next.parts;
  if (room.wallFinishes) {
    const kept = keptWallFinishes(room, next, cut);
    if (kept.length) next.wallFinishes = kept;
    else delete next.wallFinishes;
  }
  return next;
}

/** The box around every room of a plan, and its ducts (PL-10d: they may run outside the rooms). */
export function planBounds(plan: Pick<FloorPlan, 'rooms'> & { readonly ducts?: FloorPlan['ducts'] }) {
  return bounds([...plan.rooms.flatMap(roomRects), ...(plan.ducts ?? []).flatMap(duct => ductFootprint(duct))]);
}

/** The floor area of a room (m²). */
export const roomArea = (room: PlanRoom) => roomRects(room).reduce((sum, item) => sum + area(item), 0);

/** The room strictly containing a point of the ground, if any. */
export function roomAt(plan: Pick<FloorPlan, 'rooms'>, x: number, z: number) {
  return plan.rooms.find(room => roomRects(room).some(item => contains(item, x, z)));
}

/**
 * The room at a point of the world, storeys told apart (Complexe, 2026-12-10: the screens of a
 * room upstairs were counted in the hall under it): the room of the highest storey whose floor is
 * under the point (15 cm of margin for its slab) that holds (x, z), else of a storey below.
 */
export function roomAtPoint(plan: Pick<FloorPlan, 'rooms' | 'height'> & Partial<Pick<FloorPlan, 'storeys'>>, x: number, y: number, z: number) {
  if (storeyCount(plan) < 2) return roomAt(plan, x, z);
  for (let storey = storeyCount(plan) - 1; storey >= 0; storey--) {
    if (storey && storeyElevation(plan, storey) > y + 0.15) continue;
    const found = plan.rooms.find(room => (room.storey ?? 0) === storey && roomRects(room).some(item => contains(item, x, z)));
    if (found) return found;
  }
  return undefined;
}

/** Every room edge as a line with its range: 'x' edges (north, south), 'z' edges (west, east). */
function edges(plan: FloorPlan) {
  return plan.rooms.flatMap(roomRects).flatMap(room => [
    { axis: 'x' as const, line: room.z, from: room.x, to: room.x + room.width },
    { axis: 'x' as const, line: room.z + room.depth, from: room.x, to: room.x + room.width },
    { axis: 'z' as const, line: room.x, from: room.z, to: room.z + room.depth },
    { axis: 'z' as const, line: room.x + room.width, from: room.z, to: room.z + room.depth },
  ]);
}

/** The wall line a door stands on, its centre along it and its span, or undefined. */
export function doorPlacement(plan: FloorPlan, door: PlanDoor) {
  for (const edge of edges(plan)) {
    const across = edge.axis === 'x' ? door.z : door.x;
    const along = edge.axis === 'x' ? door.x : door.z;
    if (Math.abs(across - edge.line) <= ON_WALL && along >= edge.from - EPS && along <= edge.to + EPS) {
      return { axis: edge.axis, line: edge.line, from: along - door.width / 2, to: along + door.width / 2 };
    }
  }
  return undefined;
}

/**
 * A door on an outside wall (no room behind it): allowed for a door leaf, which then stays shut
 * and leads nowhere (decor, a level to extend later). Adding a room behind makes it a real door.
 */
export function leadsNowhere(plan: FloorPlan, door: PlanDoor, segments: readonly Segment[] = planSegments(plan)) {
  return segments.some(item => item.door === door && (!item.before || !item.after));
}

/** A name an object may have: at most 64 characters (room.ts), whatever the rooms are called. */
const nameOf = (label: string) => label.slice(0, 64);

/**
 * An opening by the rooms it joins (FINITION-6): « Ouest / Est », never its id; one room when it leads
 * nowhere. The second one between the same rooms has its number: « Ouest / Est (2) » (docs/190).
 */
export function doorRooms(plan: FloorPlan, door: PlanDoor, segments: readonly Segment[] = planSegments(plan)): string {
  const rooms = (item: PlanDoor) => {
    const piece = segments.find(part => part.door === item);
    return [piece?.before?.label, piece?.after?.label].filter(Boolean).join(' / ') || 'hors des pièces';
  };
  const own = rooms(door);
  const rank = plan.doors.slice(0, plan.doors.indexOf(door)).filter(item => rooms(item) === own).length + 1;
  return rank > 1 ? `${own.slice(0, 44)} (${rank})` : own;
}

/**
 * Whether a duct runs through a low passage (PL-10d): on an outside wall the duct is what is
 * behind it, so no robot flap shuts it.
 */
export function ductThrough(plan: FloorPlan, door: PlanDoor, segments: readonly Segment[] = planSegments(plan)) {
  const pieces = segments.filter(item => item.door === door);
  return plan.ducts.some(duct => duct.points.slice(1).some((to, index) => {
    const from = duct.points[index]!;
    const axis = Math.abs(from[1] - to[1]) < EPS ? 'x' : 'z';
    const [a, b] = axis === 'x' ? [from[0], to[0]] : [from[1], to[1]];
    const across = axis === 'x' ? from[1] : from[0];
    return pieces.some(item => item.axis !== axis && item.line > Math.min(a, b) + EPS && item.line < Math.max(a, b) - EPS &&
      across > item.from - EPS && across < item.to + EPS &&
      // Well over it (lot CONDUITS-15), it goes through the wall above.
      levelAlong(duct, index, item.line) < door.height + OVERHEAD);
  }));
}

/** A door leaf (rises or slides). */
export const isLeaf = (door: Pick<PlanDoor, 'kind'>) => door.kind === 'door' || door.kind === 'sliding';
/**
 * Openings allowed on an outside wall, shut while nothing is behind them: a door leaf, or a low
 * passage for the robot (closed by the kit's robot flap, `robot-flap`).
 */
export const mayLeadNowhere = (door: Pick<PlanDoor, 'kind'>) => isLeaf(door) || door.kind === 'crawl' || isWindow(door);

/** Splits every edge line into runs of wall and door openings, each with the rooms on its sides. */
export function planSegments(plan: FloorPlan): Segment[] {
  const lines = new Map<string, { axis: 'x' | 'z'; line: number; points: number[] }>();
  const add = (axis: 'x' | 'z', line: number, ...points: number[]) => {
    const key = `${axis}:${round(line)}`;
    const entry = lines.get(key) ?? { axis, line: round(line), points: [] };
    entry.points.push(...points.map(round));
    lines.set(key, entry);
  };
  for (const edge of edges(plan)) add(edge.axis, edge.line, edge.from, edge.to);
  const placed = plan.doors.map(door => ({ door, at: doorPlacement(plan, door) }));
  for (const { at } of placed) if (at) add(at.axis, at.line, at.from, at.to);
  const segments: Segment[] = [];
  for (const { axis, line, points } of [...lines.values()].sort((a, b) => a.axis.localeCompare(b.axis) || a.line - b.line)) {
    const sorted = [...new Set(points)].sort((a, b) => a - b);
    const runs: Segment[] = [];
    for (let i = 0; i + 1 < sorted.length; i++) {
      const from = sorted[i]!;
      const to = sorted[i + 1]!;
      if (to - from < EPS) continue;
      const middle = (from + to) / 2;
      const before = axis === 'x' ? roomAt(plan, middle, line - 0.01) : roomAt(plan, line - 0.01, middle);
      const after = axis === 'x' ? roomAt(plan, middle, line + 0.01) : roomAt(plan, line + 0.01, middle);
      // No wall where nothing stands, nor inside a room (lines of other rooms crossing it).
      if ((!before && !after) || before === after) continue;
      const door = placed.find(({ at }) => at && at.axis === axis && Math.abs(at.line - line) < EPS && at.from <= from + EPS && at.to >= to - EPS)?.door;
      const previous = runs.at(-1);
      // Consecutive pieces with the same rooms and kind make one run.
      if (previous && Math.abs(previous.to - from) < EPS && previous.kind === (door ? 'door' : 'wall') &&
        previous.before === before && previous.after === after && previous.door === door) {
        runs[runs.length - 1] = { ...previous, to };
      } else runs.push({ axis, line, from, to, kind: door ? 'door' : 'wall', before, after, door });
    }
    segments.push(...runs);
  }
  return segments;
}

/**
 * Whether two ducts cross (lot CONDUITS-15: at one height, one may pass over the other), less where
 * one joins the other's side (PL-14c, a branch: there it ends inside the other's shell); their ramps too.
 */
function ductsCross(plan: FloorPlan, a: FloorPlan['ducts'][number], b: FloorPlan['ducts'][number], raiseAt: NonNullable<DuctSurroundings['raiseAt']>) {
  if (ductsTouch(a, b, plan.ducts)) return true;
  const [rampsA, rampsB] = [ductRamps(a, raiseAt, plan.ducts), ductRamps(b, raiseAt, plan.ducts)];
  // Standing in front of the other's mouth, unless well over it.
  const onRamp = (ramps: typeof rampsA, owner: typeof a, duct: typeof a) => ramps.some(ramp => ductFootprint(duct).some(rect => overlaps(rect, ramp.rect)) && Math.min(...ductLevels(duct)) < ductLevels(owner).at(ramp.end ? -1 : 0)! + 0.5);
  return onRamp(rampsA, a, b) || onRamp(rampsB, b, a) || rampsA.some(x => rampsB.some(y => overlaps(x.rect, y.rect) && Math.abs(x.bottom - y.bottom) < 1));
}

/** The rooms an opening joins. */
const pieces0 = (segments: readonly Segment[], door: PlanDoor) => [...new Set(segments.filter(item => item.door === door).flatMap(item => [item.before, item.after]))].filter(room => room !== undefined);
const metres = (value: number) => String(Math.round(value * 100) / 100).replace('.', ',');

/**
 * Problems that keep the plan from being built, in words (empty: the plan is valid). `alone`: one
 * storey taken out of a building being edited; a duct higher than 2 m may lead to a storey that is
 * not there, it is checked with the whole building (lot CONDUITS-15).
 */
export function checkFloorPlan(input: FloorPlanInput, alone = false): string[] {
  const plan = settledCores(fittedStairs(parsedPlan(input)));
  // Only the upper part of a tall room is lower than that (PIECES-23): it has no floor.
  const low = plan.rooms.filter(room => !room.open && room.height !== undefined && room.height < 2 - EPS);
  return [...low.map(room => `« ${room.label} » : 2 m sous plafond au moins.`), ...coreDoorProblems(plan), ...planProblems(withCoreHeights(plan), undefined, alone)];
}

/** The same of a plan already read: a storey as it is built holds parts of tall rooms lower than a room may be. */
function planProblems(plan: FloorPlan, tower?: DuctTower, alone = false): string[] {
  // Storeys (PL-5): each is checked as a plan of its own, its problems named after it.
  if (storeyCount(plan) > 1 || plan.stairs.length || plan.hatches?.length) {
    const stairs = plan.stairs.flatMap(item => {
      const storey = item.storey ?? 0;
      if (storey + 1 >= storeyCount(plan)) return [`${numberedName('Escalier', item.id)} : il n’y a pas d’étage au-dessus de ${storeyLabel(plan, storey)}.`];
      const shape = stairsShape(plan, item);
      const below = storeyPlan(plan, storey);
      const above = storeyPlan(plan, storey + 1);
      if (!roomAt(below, item.x, item.z)) return [`${numberedName('Escalier', item.id)} : son départ n’est dans aucune pièce de ${storeyLabel(plan, storey)}.`];
      if (!roomAt(above, shape.top[0], shape.top[1])) return [`${numberedName('Escalier', item.id)} : son arrivée n’est dans aucune pièce de ${storeyLabel(plan, storey + 1)}${shape.cage ? '' : ` ; il faut ${shape.run.toFixed(2).replace('.', ',')} m de marches pour monter de ${shape.rise.toFixed(2).replace('.', ',')} m : agrandissez la pièce, ou prenez une cage d’escalier`}.`];
      // A stairwell of the tank (lot ES-3) stands wholly inside a room, on both storeys.
      if (shape.cage) {
        const { rect } = shape;
        const corners = [[rect.x + 0.01, rect.z + 0.01], [rect.x + rect.width - 0.01, rect.z + 0.01], [rect.x + 0.01, rect.z + rect.depth - 0.01], [rect.x + rect.width - 0.01, rect.z + rect.depth - 0.01]] as const;
        if (!corners.every(([x, z]) => roomAt(below, x, z) && roomAt(above, x, z))) return [`${numberedName('Escalier', item.id)} : la cage (${rect.width.toFixed(2)} × ${rect.depth.toFixed(2)} m) doit tenir dans une pièce, en bas comme en haut${item.core === undefined ? '' : ' ; une pièce voisine l’empêche de s’agrandir'}.`];
      }
      return [];
    });
    // A tall room is checked as it is built: its upper part is a neighbour of the rooms upstairs (PIECES-23).
    const tall = tallRoomProblems(plan);
    const built = tall.length ? plan : withTallRooms(plan);
    return [...stairs, ...crossStoreyProblems(plan), ...hatchProblems(plan), ...liftProblems(plan), ...voidProblems(plan), ...tall, ...wellProblems(plan), ...storeyDuctProblems(plan), ...Array.from({ length: storeyCount(plan) }, (_, storey) => {
      const own = storeyPlan(built, storey);
      if (tall.length) own.rooms = own.rooms.filter(room => !tallRoomOf(plan, room.id));
      // An empty storey (« + Étage », greg 2026-12-10: a new storey starts empty) waits for its first room.
      const problems = own.rooms.length ? planProblems({ ...own, stairs: [] }, { whole: plan, storey }) : ['aucune pièce : dessinez-en une, ou retirez l’étage.'];
      return problems.map(problem => (storeyCount(plan) > 1 ? `${storeyLabel(plan, storey)} : ${problem}` : problem));
    }).flat()];
  }
  if (!plan.rooms.length) return ['Le plan n’a aucune pièce : dessinez-en une.'];
  const problems: string[] = [];
  const ids = new Set<string>();
  for (const room of plan.rooms) {
    if (ids.has(room.id)) problems.push(`Deux pièces portent l’identifiant « ${room.id} ».`);
    ids.add(room.id);
  }
  const pieces = plan.rooms.flatMap(room => roomRects(room).map(item => ({ room, item })));
  const reported = new Set<string>();
  pieces.forEach((a, i) => pieces.slice(i + 1).forEach(b => {
    if (!intersection(a.item, b.item)) return;
    const key = `${a.room.id}|${b.room.id}`;
    if (reported.has(key)) return;
    reported.add(key);
    problems.push(a.room === b.room ? `« ${a.room.label} » a deux parties qui se chevauchent.` : `Les pièces « ${a.room.label} » et « ${b.room.label} » se chevauchent.`);
  }));
  for (const room of plan.rooms) {
    if (!connected(roomRects(room))) problems.push(`« ${room.label} » est en morceaux : ses parties doivent se toucher par un côté.`);
    // Under its own ceiling (PL-15), room to stand over a raised floor.
    // (An open room has no floor to stand on: the last metres of a tall room may be low.)
    if (!room.open && roomHeight(plan, room) - roomRaise(room) < MIN_HEADROOM - EPS) problems.push(`« ${room.label} » a moins de ${MIN_HEADROOM * 100} cm sous son plafond au-dessus de son sol surélevé : montez le plafond ou baissez le sol.`);
  }
  const floors = plan.rooms.flatMap(room => roomRects(room).map((_, index) => floorId(room.id, index)));
  if (new Set(floors).size !== floors.length) problems.push('Deux pièces donnent le même identifiant de sol : renommez l’une d’elles.');
  if (problems.length) return problems;
  const segments = planSegments(plan);
  const spans: { axis: string; line: number; from: number; to: number }[] = [];
  plan.doors.forEach((door, index) => {
    const name = `${isWindow(door) ? 'La fenêtre' : 'La porte'} ${index + 1}`;
    if (plan.doors.findIndex(item => item.id === door.id) !== index) problems.push(`${name} reprend l’identifiant « ${door.id} ».`);
    const at = doorPlacement(plan, door);
    if (!at) {
      problems.push(`${name} n’est pas sur un mur.`);
      return;
    }
    const base = doorBase(door, segments);
    const ceiling = doorCeiling(plan, door, segments);
    // Over the ceiling of the lower room: that room is too low for the one set high beside it.
    const low = base > EPS ? pieces0(segments, door).find(room => roomCeilingY(plan, room) < base + (door.kind === 'arch' ? 1 : door.height) + 0.05 - EPS) : undefined;
    const high = low && pieces0(segments, door).find(room => room.elevation);
    if (low && high && low !== high) problems.push(`${name} : « ${low.label} » (${metres(roomCeilingY(plan, low))} m) est trop basse pour donner sur « ${high.label} », posée à ${metres(high.elevation!)} m : montez son plafond à ${metres(base + door.height + 0.05)} m au moins.`);
    else if (door.kind !== 'arch' && base + door.height > ceiling - 0.05) problems.push(base > EPS
      ? `${name}, ${isWindow(door) ? 'dont le bas est à' : 'posée sur un sol surélevé de'} ${Math.round(base * 100)} cm, dépasse le haut des murs (${ceiling} m) : baissez-la.`
      : `${name} est plus haute que les murs (${ceiling} m).`);
    const pieces = segments.filter(item => item.door === door);
    const covered = pieces.reduce((sum, item) => sum + item.to - item.from, 0);
    const outside = pieces.filter(item => !item.before || !item.after);
    if (covered < door.width - 0.01 || (outside.length && outside.length < pieces.length)) {
      problems.push(`${name} est à cheval entre un mur intérieur et l’extérieur : posez-la sur un seul mur.`);
    } else if (outside.length && !mayLeadNowhere(door)) {
      problems.push(`${name} donne sur l’extérieur : seule une porte ou un passage bas (fermés) s’y posent, un passage laisserait sortir le robot.`);
    }
    // A door keeps a wall thickness of clear wall to the nearest crossing wall (no door in a corner).
    const crossing = segments.filter(item => item.axis !== at.axis && item.kind === 'wall' &&
      item.from <= at.line + EPS && item.to >= at.line - EPS &&
      item.line > at.from - plan.wall - EPS && item.line < at.to + plan.wall + EPS);
    if (crossing.length) problems.push(`${name} est trop près d’un angle de mur : éloignez-la d’au moins ${plan.wall} m.`);
    if (spans.some(other => other.axis === at.axis && Math.abs(other.line - at.line) < EPS && other.from < at.to - EPS && other.to > at.from + EPS)) {
      problems.push(`${name} chevauche une autre ouverture.`);
    }
    spans.push({ axis: at.axis, line: at.line, from: at.from, to: at.to });
  });
  plan.pillars.forEach((pillar, index) => {
    const half = pillar.size / 2;
    const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [pillar.x + a! * (half + plan.wall / 2), pillar.z + b! * (half + plan.wall / 2)]);
    const room = roomAt(plan, pillar.x, pillar.z);
    if (!room || corners.some(([x, z]) => roomAt(plan, x!, z!) !== room)) problems.push(`Le pilier ${index + 1} doit tenir dans une pièce, sans toucher un mur.`);
    else if (plan.partitions.some(partition => partitionBoxes(plan, partition, segments).some(box => overlaps(box, { x: pillar.x - half, z: pillar.z - half, width: pillar.size, depth: pillar.size }))))
      problems.push(`Le pilier ${index + 1} touche un mur intérieur.`);
  });
  // The way up to a raised opening lies in the lower room, clear of its walls, pillars and interior walls.
  const solidGround = [
    ...plan.pillars.map(pillar => ({ x: pillar.x - pillar.size / 2, z: pillar.z - pillar.size / 2, width: pillar.size, depth: pillar.size })),
    ...plan.partitions.flatMap(partition => partitionBoxes(plan, partition, segments)),
  ];
  for (const climb of doorClimbs(plan, segments)) {
    const index = plan.doors.indexOf(climb.door) + 1;
    for (const step of climb.steps) {
      const rect = step.notch ?? step.rect;
      const inside = [[0.01, 0.01], [0.99, 0.01], [0.01, 0.99], [0.99, 0.99], [0.5, 0.5]].every(([a, b]) => roomAt(plan, rect.x + rect.width * a!, rect.z + rect.depth * b!) === step.room);
      const run = Math.round((step.slope[1] === 'x' ? rect.width : rect.depth) * 100);
      if (!inside) problems.push(`La porte ${index} n’a pas la place de sa ${step.stairs ? 'volée de marches' : 'rampe'} dans « ${step.room.label} » : il faut ${run} cm devant elle.`);
      else if (solidGround.some(item => overlaps(item, rect))) problems.push(`La ${step.stairs ? 'volée de marches' : 'rampe'} de la porte ${index} touche un pilier ou un mur intérieur.`);
    }
  }
  const partitionIds = new Set<string>();
  plan.partitions.forEach((partition, index) => {
    if (partitionIds.has(partition.id)) problems.push(`Deux murs intérieurs portent l’identifiant « ${partition.id} ».`);
    partitionIds.add(partition.id);
    const problem = partitionProblem(plan, partition, segments);
    if (problem) problems.push(`Le mur intérieur ${index + 1} ${problem}`);
  });
  const ductIds = new Set<string>();
  const around = plan.ducts.length ? { ...ductSurroundings(plan, segments, tower), ...(alone ? { alone } : {}) } : undefined;
  const climbs = plan.ducts.length ? doorClimbs(plan, segments) : [];
  plan.ducts.forEach((duct, index) => {
    if (ductIds.has(duct.id)) problems.push(`Deux conduits portent l’identifiant « ${duct.id} ».`);
    ductIds.add(duct.id);
    if (alone && Math.max(...ductLevels(duct)) > ALONE_LEVEL + EPS) return;
    const problem = ductProblem(duct, around!);
    if (problem) problems.push(`Le conduit ${index + 1} ${problem}`);
    else if (plan.ducts.slice(0, index).some(other => ductsCross(plan, other, duct, around!.raiseAt!))) problems.push(`Le conduit ${index + 1} croise un autre conduit.`);
    else if (climbs.some(climb => climb.steps.some(step => {
      const ramps = ductRamps(duct, around!.raiseAt, plan.ducts);
      return ductLowOver(duct, step.rect, part => stepTop(climb, step, part), OVERHEAD) || ramps.some(ramp => overlaps(ramp.rect, step.rect));
    }))) problems.push(`Le conduit ${index + 1} passe sur la rampe ou les marches d’une porte.`);
  });
  const portalIds = new Set<string>();
  plan.portals.forEach((portal, index) => {
    if (portalIds.has(portal.id)) problems.push(`Deux téléportations portent l’identifiant « ${portal.id} ».`);
    portalIds.add(portal.id);
    const place = portalPlacement(plan.ducts, portal);
    if ('reason' in place) problems.push(`La téléportation ${index + 1} ${place.reason}`);
  });
  const lampIds = new Set<string>();
  plan.lamps.forEach((lamp, index) => {
    if (lampIds.has(lamp.id)) problems.push(`Deux lampes portent l’identifiant « ${lamp.id} ».`);
    lampIds.add(lamp.id);
    const problem = lampProblem(plan, lamp, segments);
    if (problem) problems.push(`La lampe ${index + 1} ${problem}`);
  });
  if (!problems.length) {
    const count = structureCount(plan, segments, tower);
    if (count > MAX_STRUCTURE) problems.push(`Plan trop grand : ${count} éléments de structure (${MAX_STRUCTURE} au plus par étage, pour garder de la place au contenu dans les ${ROOM_LIMITS.entities} objets d’un niveau).`);
  }
  return problems;
}

/** Id of the floor of a room's rectangle (`index` 0: the main rectangle). */
const floorId = (roomId: string, index: number) => (index ? `plan-floor-${roomId}-p${index + 1}` : `plan-floor-${roomId}`);

/** Whether an opening has a lintel above it (an arch goes up to the ceiling). */
const hasLintel = (plan: FloorPlan, door: PlanDoor, base = 0, top = plan.height) => door.kind !== 'arch' && base + door.height < top - 0.01;
/**
 * Whether an opening has a leaf that opens on a signal: a door, a sliding door, or (lot AC-5,
 * docs/93) a low passage with a room behind shut by a robot flap or a grille (not where a duct runs through).
 */
const hasLeafIn = (plan: FloorPlan, segments: readonly Segment[]) => (door: PlanDoor) => isLeaf(door) || robotLeaf(plan, door, segments);
/** A low passage of the robot shut by a leaf that opens (lot AC-5): its look a flap or a grille, a room behind. */
export function robotLeaf(plan: FloorPlan, door: PlanDoor, segments: readonly Segment[] = planSegments(plan)) {
  return door.kind === 'crawl' && (door.look === 'flap' || door.look === 'vent') && !leadsNowhere(plan, door, segments) && !ductThrough(plan, door, segments);
}

/** The building a storey's plan stands in (lot CONDUITS-15): a duct may go up through the storeys above it. */
export interface DuctTower { readonly whole: FloorPlan; readonly storey: number }
/** Highest a duct goes without leaving its storey for sure (m): a storey is 2 m high at least. */
const ALONE_LEVEL = 2;

/** The rooms of a building as they really stand, seen from the floor of a storey: `floor` to `ceiling`. */
function standingRooms(whole: FloorPlan, storey: number, under = false) {
  const base = storeyElevation(whole, storey);
  return whole.rooms.map(room => {
    const at = room.storey ?? 0;
    const up = storeyElevation(whole, at) - base;
    // An open room goes on from the ceiling under it: there is no slab between them.
    return { room, at, floor: round(up + (room.open ? -SLAB - 0.01 : roomFloorY(room))), ceiling: round(up + roomCeilingY(whole, room)), slab: round(up + (room.elevation ?? 0) - SLAB) };
  }).filter(item => under || item.at === storey || item.ceiling > EPS);
}

/**
 * What the ducts of a plan need to know of it (floor-plan-ducts.ts does not import this module):
 * its rooms, walls and what stands in them, and those of the storeys above (lot CONDUITS-15), all
 * measured from the floor of this storey.
 */
export function ductSurroundings(plan: FloorPlan, segments: readonly Segment[] = planSegments(plan), tower: DuctTower = { whole: plan, storey: 0 }): DuctSurroundings {
  const { whole, storey } = tower;
  const base = storeyElevation(whole, storey);
  const rooms = standingRooms(whole, storey);
  const over = rooms.filter(item => !item.room.open && (item.at > storey || (item.at === storey && item.room.elevation)));
  const upperFloor = (x: number, z: number, y: number) => over.find(item => y >= item.floor - 0.01 && y < item.ceiling && inRoom(item.room, x, z))?.floor;
  const built = storeyCount(whole) > 1 ? withTallRooms(whole) : undefined;
  const storeys = [{ own: plan, segments, up: 0 }, ...(built ? Array.from({ length: storeyCount(whole) - storey - 1 }, (_, index) => {
    const own = storeyPlan(built, storey + index + 1);
    return { own, segments: planSegments(own), up: round(storeyElevation(whole, storey + index + 1) - base) };
  }) : [])];
  // Where the slabs are open: the rooms without a floor, and the wells.
  const holes = (at: number) => [...whole.rooms.filter(room => room.open && (room.storey ?? 0) === at).flatMap(room => roomRects(room)), ...(whole.wells ?? []).filter(well => well.storey === at).map(wellRect)];
  const wallsOf = ({ own, segments: runs, up }: (typeof storeys)[number]) => runs.map(item => {
    const { door } = item;
    const foot = door ? up + doorBase(door, runs) : 0;
    return {
      axis: item.axis, line: item.line, from: item.from, to: item.to, crawl: door?.kind === 'crawl', height: door ? round(foot + door.height) : undefined,
      // A door rises by its height when it opens.
      ...(door ? { door: door.kind, doorId: door.id, ...(door.kind === 'arch' ? {} : { clear: round(foot + door.height * (door.kind === 'door' ? 1.95 : 1) + 0.05) }) } : {}),
      bottom: round(up + segmentBottom(item)), top: round(up + segmentHeight(own, item)),
    };
  });
  const obstaclesOf = ({ own, segments: runs, up }: (typeof storeys)[number]) => {
    const stand = (room: PlanRoom | undefined) => ({ low: round(up + (room?.elevation ?? 0)), high: round(up + roomCeilingY(own, room)) });
    // A tall room's pillars and interior walls go up to its own ceiling.
    const real = (room: PlanRoom | undefined) => (room && whole.rooms.find(item => item.id === room.id)) ?? room;
    return [
      ...own.pillars.map(pillar => ({ x: pillar.x - pillar.size / 2, z: pillar.z - pillar.size / 2, width: pillar.size, depth: pillar.size, ...stand(real(roomAt(own, pillar.x, pillar.z))) })),
      ...own.partitions.flatMap(partition => partitionBoxes(own, partition, runs).map(rect => ({ ...rect, ...stand(real(partitionRoom(own, partition))) }))),
    ];
  };
  const slabsOf = (standing: typeof rooms, floors: (item: (typeof rooms)[number]) => boolean) => standing.flatMap(item => {
    const rects = roomRects(item.room);
    return [
      ...subtractAll(rects, holes(item.at + 1)).map(rect => ({ rect, low: item.ceiling, high: round(item.ceiling + SLAB), kind: 'ceiling' as const, room: item.room.label })),
      ...(floors(item) && !item.room.open ? subtractAll(rects, holes(item.at)).map(rect => ({ rect, low: item.slab, high: item.floor, kind: 'floor' as const, room: item.room.label })) : []),
    ];
  });
  // What a shaft may go through (lot CONDUITS-19): the storeys under this one too.
  const tall = (): DuctSurroundings['tower'] => {
    const all = standingRooms(whole, storey, true);
    const under = built ? Array.from({ length: storey }, (_, at) => {
      const own = storeyPlan(built, at);
      return { own, segments: planSegments(own), up: round(storeyElevation(whole, at) - base) };
    }) : [];
    return {
      walls: [...under, ...storeys].flatMap(wallsOf), obstacles: [...under, ...storeys].flatMap(obstaclesOf),
      slabs: slabsOf(all, item => item.at > 0 || Boolean(item.room.elevation)),
      room: (x, z, y) => {
        const found = all.filter(item => !item.room.open && y >= item.floor - 0.01 && y < item.ceiling && inRoom(item.room, x, z)).sort((a, b) => b.floor - a.floor)[0];
        return found && { floor: found.floor, label: found.room.label };
      },
    };
  };
  const others = storeyCount(whole) > 1 ? otherDucts(whole, storey) : [];
  const shaftTower = plan.ducts.some(duct => duct.openings?.some(item => item.shaft !== undefined)) ? tall() : undefined;
  return {
    ...(others.length ? { others } : {}), ...(shaftTower ? { tower: shaftTower } : {}),
    inRoom: (x, z, y) => y === undefined ? Boolean(roomAt(plan, x, z)) : rooms.some(item => y < item.ceiling - EPS && (item.at === storey || y >= item.floor - 0.01) && inRoom(item.room, x, z)),
    raiseAt: (x, z, y) => (y === undefined ? undefined : upperFloor(x, z, y)) ?? roomFloorY(roomAt(plan, x, z)),
    upperFloor,
    slabs: slabsOf(rooms, item => item.at > storey),
    ducts: plan.ducts,
    walls: storeys.flatMap(wallsOf),
    thickness: plan.wall,
    obstacles: storeys.flatMap(obstaclesOf),
  };
}

/** Ducts of two storeys that meet (lot CONDUITS-15): one going up past the floor of the other. */
function storeyDuctProblems(plan: FloorPlan): string[] {
  return plan.ducts.flatMap((duct, index) => plan.ducts.slice(0, index).flatMap(other => {
    const [a, b] = [duct.storey ?? 0, other.storey ?? 0];
    if (a === b || !ductsTouch(duct, other, [], storeyElevation(plan, b) - storeyElevation(plan, a))) return [];
    return [`Le conduit ${ductName(duct.id)} (${storeyLabel(plan, a)}) croise le conduit ${ductName(other.id)} (${storeyLabel(plan, b)}) : écartez-les, ou passez l’un au-dessus de l’autre.`];
  }));
}

/** The ducts of the storeys under one that go up to it (lot CONDUITS-15), their heights from its floor: they go through its walls. */
const passingDucts = (plan: FloorPlan, storey: number): FloorPlan['ducts'] => plan.ducts.filter(duct => (duct.storey ?? 0) < storey).flatMap(duct => {
  const down = storeyElevation(plan, storey) - storeyElevation(plan, duct.storey ?? 0);
  const levels = ductLevels(duct).map(level => round(level - down));
  return Math.max(...levels) + ductHeight(duct) + DUCT.shell > 0 ? [{ ...duct, levels }] : [];
});

/** Highest ceiling of a room (m, the schema's): three storeys and more in one volume (PIECES-23). */
export const MAX_ROOM_HEIGHT = 24;
/** Highest place a room may be set at over its storey (m, the schema's). */
export const MAX_ELEVATION = 20;
/** Height of a room's ceiling above its place (PL-15): its own, or the plan's (`roomCeilingY`: over its storey's floor). */
export const roomHeight = (plan: Pick<FloorPlan, 'height'>, room?: { readonly height?: number | undefined }) => room?.height ?? plan.height;
/** The least height between a room's floor and its ceiling (m). */
export const MIN_HEADROOM = 1.2;
/**
 * A room given another ceiling height (PL-15), in metres within 2 to 24; the plan's height clears
 * the room's own.
 */
export function withRoomHeight<T extends { height?: number | undefined; raise?: number | undefined }>(plan: Pick<FloorPlan, 'height'>, room: T, value: number): T {
  // Never under the headroom over its floor (decision of 2026-12-09: the ceiling adapts).
  const least = roomRaise(room) + MIN_HEADROOM;
  const height = Math.round(Math.min(MAX_ROOM_HEIGHT, Math.max(2, least, Number.isFinite(value) ? value : plan.height)) * 100) / 100;
  const next = { ...room, height };
  if (Math.abs(height - plan.height) < EPS) delete (next as { height?: number }).height;
  return next;
}
/**
 * A room given another floor height (PL-10b-3): its ceiling rises with it when the floor would
 * come within 1.20 m of it (decision of 2026-12-09), and the floor on the ground clears `raise`.
 */
export function withRoomRaise<T extends { height?: number | undefined; raise?: number | undefined }>(plan: Pick<FloorPlan, 'height'>, room: T, value: number): T {
  const next = { ...room, raise: value };
  if (!(value > EPS)) delete (next as { raise?: number }).raise;
  return roomHeight(plan, next) - roomRaise(next) < MIN_HEADROOM - EPS ? withRoomHeight(plan, next, roomRaise(next) + MIN_HEADROOM) : next;
}
/** The ceiling heights offered for a room (m); any value from 2 to 24 may be typed. */
export const ROOM_HEIGHTS = [2.2, 2.6, 3, 3.5, 4, 5, 6, 8, 11] as const;
/** The heights offered for the place of a room set in the air (m, PIECES-23). */
export const ROOM_ELEVATIONS = [0, 1, 1.5, 2, 2.5, 3, 4, 5] as const;
/** Height of a wall run: up to the higher ceiling of its two rooms (PL-15). */
export const segmentHeight = (plan: Pick<FloorPlan, 'height'>, segment: Pick<Segment, 'before' | 'after'>) =>
  Math.max(...[segment.before, segment.after].filter(Boolean).map(room => roomCeilingY(plan, room)));
/** Where a wall run starts: the lower floor of its rooms, under its slab when the room is set in the air (0 on the ground). */
const segmentBottom = (segment: Pick<Segment, 'before' | 'after'>) =>
  Math.min(...[segment.before, segment.after].filter(room => room !== undefined).map(room => (room.elevation ? room.elevation - SLAB : 0)));
/** The lower ceiling of an opening's rooms: its top stays under it (PL-15). */
const doorCeiling = (plan: FloorPlan, door: PlanDoor, segments: readonly Segment[]) => {
  const rooms = segments.filter(item => item.door === door).flatMap(item => [item.before, item.after]).filter(Boolean);
  return rooms.length ? Math.min(...rooms.map(room => roomCeilingY(plan, room))) : plan.height;
};

/** Height of a room's floor (PL-10b-3, a raised floor), 0 when it is not raised. */
export const roomRaise = (room?: { readonly raise?: number | undefined }) => room?.raise ?? 0;
/** The heights a room's floor may be raised to (m). */
export const ROOM_RAISES = [0, 0.15, 0.3, 0.5, 0.75, 1] as const;
/** Ways up to a raised opening: a ramp up to 30 cm (30 cm a metre), stairs above (50 cm a metre). */
const CLIMB = { ramp: 0.3, rampSlope: 0.3, stairsSlope: 0.5, most: 1 } as const;

/** Flat floor kept before the opening of a stairwell or a lift, at the foot of the way up into the raised room (m). */
const RECESS_LANDING = 0.6;
/**
 * The raised room an opening of a stairwell or a lift (`core`) gives onto (ETAGES-ESSAI-2, docs/256). Its
 * flights and its cabin stop at the storey's floor and leave no place for steps: the opening stays down
 * there, and the way up is sunk into the raised floor. Undefined for any other opening, and until the
 * author asks for its steps (PIECES-24: never by default).
 */
function sunkInto(door: PlanDoor, segments: readonly Segment[]) {
  if (door.kind === 'crawl' || !door.climb) return undefined;
  const first = segments.find(item => item.door === door);
  const [before, after] = [first?.before, first?.after];
  if (!first || !before || !after || (before.core === undefined) === (after.core === undefined)) return undefined;
  const side: 0 | 1 = before.core === undefined ? 0 : 1;
  const [room, core] = side ? [after, before] : [before, after];
  const rise = roomFloorY(room) - roomFloorY(core);
  if (room.elevation || core.elevation || rise <= EPS) return undefined;
  return { first, side, room, core, rise };
}

/** Height of the foot of an opening: the floor of the higher of its two rooms, and the sill of a window over it. */
export function doorBase(door: PlanDoor, segments: readonly Segment[]) {
  const sunk = sunkInto(door, segments);
  if (sunk) return roomFloorY(sunk.core);
  // A low passage opens from the lower floor: a duct runs under a raised floor through it (PL-10b-3b).
  const crawl = door.kind === 'crawl';
  let base = crawl ? Infinity : 0;
  let set = 0;
  for (const item of segments) {
    if (item.door !== door) continue;
    // A room set in the air (PIECES-23): every opening, low ones too, is at its floor.
    for (const room of [item.before, item.after]) if (room?.elevation) set = Math.max(set, roomFloorY(room));
    const sides = [item.before, item.after].filter(Boolean).map(room => roomFloorY(room));
    base = crawl ? Math.min(base, ...sides) : Math.max(base, ...sides);
  }
  return Number.isFinite(base) ? Math.max(base, set) + sillOf(door) : 0;
}

/** What fills an opening under its sill, and the way up from each lower room. */
export interface DoorClimb {
  readonly door: PlanDoor;
  readonly base: number;
  /** What stands under the opening: from `low` up to `base`, a wall (`wall`) when nobody climbs it. */
  readonly sill?: { readonly rect: Rect; readonly room: PlanRoom; readonly low: number; readonly wall: boolean };
  /** A window: what stands under it is the wall, on every side. */
  readonly window?: true;
  readonly steps: readonly { readonly rect: Rect; readonly slope: '+x' | '-x' | '+z' | '-z'; readonly stairs: boolean; readonly bottom: number; readonly room: PlanRoom; readonly side: 0 | 1;
    /** Sunk into the raised floor of `room`: what is opened in it, the flat floor before the opening included. */
    readonly notch?: Rect }[];
}

/** Clear height kept over a door, or the steps to one, by a duct that passes overhead (lot CONDUITS-15, m). */
const OVERHEAD = 1;
/** Height of the steps to an opening at the highest of `part`, a rectangle of them. */
function stepTop({ base }: DoorClimb, { rect, slope, bottom }: DoorClimb['steps'][number], part: Rect): number {
  const [low, size, from, to] = slope.endsWith('x') ? [rect.x, rect.width, part.x, part.x + part.width] : [rect.z, rect.depth, part.z, part.z + part.depth];
  const up = slope.startsWith('+') ? (to - low) / size : (low + size - from) / size;
  return bottom + (base - bottom) * Math.min(1, up);
}

/**
 * The climbs of the plan's openings between floors of different heights (PL-10b-3): a sill under
 * the opening up to the higher floor, and in each lower room a ramp (up to 30 cm) or stairs in
 * front of it, as wide as the opening, rising towards it.
 */
export function doorClimbs(plan: FloorPlan, segments: readonly Segment[] = planSegments(plan)): DoorClimb[] {
  const climbs: DoorClimb[] = [];
  for (const door of plan.doors) {
    const pieces = segments.filter(item => item.door === door);
    if (!pieces.length) continue;
    const sunk = sunkInto(door, segments);
    const base = doorBase(door, segments);
    if (base <= EPS && !sunk) continue;
    const first = pieces[0]!;
    const from = Math.min(...pieces.map(item => item.from));
    const to = Math.max(...pieces.map(item => item.to));
    const half = plan.wall / 2;
    const higher = [first.before, first.after].filter(Boolean).sort((a, b) => roomFloorY(b) - roomFloorY(a))[0]!;
    const across = (low: number, high: number): Rect => first.axis === 'x'
      ? { x: round(from), z: round(low), width: round(to - from), depth: round(high - low) }
      : { x: round(low), z: round(from), width: round(high - low), depth: round(to - from) };
    const way = (rise: number) => {
      const stairs = rise > CLIMB.ramp + EPS;
      return { stairs, run: Math.ceil(rise / (stairs ? CLIMB.stairsSlope : CLIMB.rampSlope) / 0.05 - EPS) * 0.05 };
    };
    const axis = first.axis === 'x' ? 'z' : 'x';
    if (sunk) {
      const { stairs, run } = way(sunk.rise);
      const foot = half + RECESS_LANDING;
      const off = (low: number, high: number) => (sunk.side ? across(first.line + low, first.line + high) : across(first.line - high, first.line - low));
      climbs.push({ door, base: roomFloorY(sunk.room), steps: [{ rect: off(foot, foot + run), notch: off(0, foot + run), slope: `${sunk.side ? '+' : '-'}${axis}` as '+x', stairs, bottom: base, room: sunk.room, side: sunk.side }] });
      continue;
    }
    const steps: DoorClimb['steps'][number][] = [];
    if (!isWindow(door)) ([first.before, first.after] as const).forEach((room, side) => {
      if (!room || roomFloorY(room) >= base - EPS) return;
      const rise = base - roomFloorY(room);
      if (!(door.climb ?? rise <= CLIMB.most + EPS)) return;
      const { stairs, run } = way(rise);
      // `before` is on the smaller side of the wall: its steps run down towards smaller values.
      const rect = side === 0 ? across(first.line - half - run, first.line - half) : across(first.line + half, first.line + half + run);
      // Nobody asked for them: a shaft too small for steps has none, and the floor may still be raised.
      if (room.core !== undefined && door.climb === undefined && subtractAll([rect], roomRects(room)).length) return;
      steps.push({ rect, slope: `${side === 0 ? '+' : '-'}${axis}` as '+x', stairs, bottom: roomFloorY(room), room, side: side as 0 | 1 });
    });
    climbs.push({ door, base, sill: { rect: across(first.line - half, first.line + half), room: higher, low: segmentBottom(first), wall: isWindow(door) || Boolean(first.before?.elevation || first.after?.elevation) }, ...(isWindow(door) ? { window: true as const } : {}), steps });
  }
  return climbs;
}

/**
 * Steps are the author's choice (PIECES-24, greg 2026-12-28: « je ne sais pas si mettre un escalier par
 * défaut est une bonne idée […] on doit rendre ça optionnel »): an opening that a change of the Lab
 * puts over a lower floor stays bare (`climb: false`) until its box is ticked. One that had its steps
 * before the change keeps them, so the levels already made stay as they are.
 */
export function withStepsOnlyAsked(before: FloorPlan, after: FloorPlan): FloorPlan {
  const stepped = (plan: FloorPlan) => new Set(Array.from({ length: storeyCount(plan) }, (_, storey) => doorClimbs(storeyPlan(plan, storey))).flat().filter(item => item.steps.length).map(item => item.door.id));
  const asked = new Set(after.doors.filter(door => door.climb !== undefined).map(door => door.id));
  const old = stepped(before);
  const bare = new Set([...stepped(after)].filter(id => !old.has(id) && !asked.has(id)));
  return bare.size ? { ...after, doors: after.doors.map(door => (bare.has(door.id) ? { ...door, climb: false } : door)) } : after;
}

/**
 * The sides of an opening that give onto a drop (PIECES-23): the open part of a tall room, or a floor
 * more than 50 cm lower without a way up. 0 is the smaller side of the wall.
 */
export function doorDrops(plan: FloorPlan, door: PlanDoor, segments: readonly Segment[] = planSegments(plan)): (0 | 1)[] {
  const first = segments.find(item => item.door === door);
  if (!first || isWindow(door)) return [];
  const base = doorBase(door, segments);
  return ([0, 1] as const).filter(side => {
    const room = side ? first.after : first.before;
    if (!room) return false;
    const drop = room.open ? Infinity : base - roomFloorY(room);
    return drop > 0.5 && (room.open || !(door.climb ?? drop <= CLIMB.most + EPS));
  });
}

/** The bars of a guard rail, from its foot (m): closer than R-01 folded (28 cm) is high. */
const RAIL_BARS = [0.08, 0.31, 0.54, 0.77, 0.96] as const;
/** The guard rail of an opening onto a drop (`rail`): bars 1 m high one sees through, on the outer face of the wall, so that a leaf still opens. */
function doorRail(plan: FloorPlan, door: PlanDoor, segments: readonly Segment[]): Entity[] {
  if (!door.rail) return [];
  const pieces = segments.filter(item => item.door === door);
  const [from, to] = [Math.min(...pieces.map(item => item.from)), Math.max(...pieces.map(item => item.to))];
  const thickness = 0.05;
  return doorDrops(plan, door, segments).map(side => {
    const first = pieces[0]!;
    const line = round(first.line + (side ? 1 : -1) * (plan.wall / 2 + thickness / 2));
    const [middle, y, length] = [round((from + to) / 2), round(doorBase(door, segments) + 0.5), round(to - from + 0.1)];
    const alongX = first.axis === 'x';
    // One entity, a box each (its colliders, drawn box by box), as the rails of the stairs.
    const box = (low: number, high: number, a: number, b: number) => (alongX ? { min: [a, low, 0], max: [b, high, 1] } : { min: [0, low, a], max: [1, high, b] });
    const post = round(thickness / length);
    const posts = Math.min(5, Math.ceil(length / 1.2));
    return {
      id: `plan-rail-${door.id}-${side + 1}`, label: nameOf(`Garde-corps · ${doorRooms(plan, door, segments)}`), structure: 'wall', solid: true, castShadow: false,
      color: '#c9a227', surface: { material: 'plaster', tint: '#c9a227' },
      position: alongX ? [middle, y, line] : [line, y, middle], size: alongX ? [length, 1, thickness] : [thickness, 1, length],
      colliders: [...RAIL_BARS.map(at => box(at, round(at + 0.04), 0, 1)), ...Array.from({ length: posts + 1 }, (_, index) => { const at = round((1 - post) * index / posts); return box(0, 1, at, round(at + post)); })],
    } as unknown as Entity;
  });
}

/** A skirting board of a room (PL-17): a run along the foot of one of its walls. */
interface SkirtingBoard { readonly room: PlanRoom; readonly axis: 'x' | 'z'; readonly line: number; readonly from: number; readonly to: number; readonly base: number }

/**
 * The skirting boards of the rooms that have some (PL-17): along each plain wall of the room, on
 * its side, stopping at the doors and around the ducts' holes lower than the board. At a corner
 * inside the room the boards along X run to the wall and those along Z stop against them; at a
 * corner jutting into the room (L shapes) the boards along X wrap the wall's end.
 */
function skirtingBoards(plan: FloorPlan, segments: readonly Segment[]): SkirtingBoard[] {
  const boards: SkirtingBoard[] = [];
  if (!plan.rooms.some(room => room.skirting)) return boards;
  const half = plan.wall / 2;
  const feet = [...skirtedFeet(plan, segments).flatMap(foot => foot.boxes), ...frameFootprints(plan, segments)];
  for (const segment of segments) {
    // It goes on under a window that stands over it.
    if (segment.kind !== 'wall' && !(isWindow(segment.door!) && [segment.before, segment.after].every(room => !room?.skirting || roomFloorY(room) + skirtingLook(room)!.height <= doorBase(segment.door!, segments)))) continue;
    ([[segment.before, -1], [segment.after, 1]] as const).forEach(([room, side]) => {
      if (!room?.skirting) return;
      const style = skirtingLook(room)!;
      const line = segment.line + side * (half + style.thickness / 2);
      const inRoom = (along: number) => (segment.axis === 'x' ? roomAt(plan, along, line) : roomAt(plan, line, along)) === room;
      const end = (at: number, outward: number) => {
        // The wall goes on beside the room (a door, another neighbour): the next run takes over.
        const goesOn = segments.some(other => other !== segment && other.axis === segment.axis && Math.abs(other.line - segment.line) < EPS &&
          Math.abs((outward > 0 ? other.from : other.to) - at) < EPS && (side < 0 ? other.before : other.after) === room);
        if (goesOn) return at;
        const wrap = segment.axis === 'x' ? half + style.thickness : half;
        const stop = segment.axis === 'x' ? half : half + style.thickness;
        return inRoom(at + outward * 0.01) ? at + outward * wrap : at - outward * stop;
      };
      const [from, to] = [end(segment.from, -1), end(segment.to, 1)];
      const base = roomFloorY(room);
      // Cut by the ducts' holes lower than the board, and by the interior walls and pillars at
      // the foot of the wall (PL-17b: their own skirting goes round them).
      const strip = segment.axis === 'x'
        ? { x: from, z: line - style.thickness / 2, width: to - from, depth: style.thickness }
        : { x: line - style.thickness / 2, z: from, width: style.thickness, depth: to - from };
      const cuts = [
        ...wallHoles(plan.ducts, segment.axis, segment.line, from, to, plan.wall).filter(hole => hole.bottom < base + style.height - EPS && hole.top > base + EPS)
          // A wall mouth's frame (PL-25) covers the foot of the wall beside its hole.
          .map(hole => (hole.mouth ? { ...hole, from: hole.from - FRAME_SIZES.crawl.jamb, to: hole.to + FRAME_SIZES.crawl.jamb } : hole)),
        ...feet.flatMap(rect => {
          const met = intersection(rect, strip);
          return met ? [segment.axis === 'x' ? { from: met.x, to: met.x + met.width } : { from: met.z, to: met.z + met.depth }] : [];
        }),
      ].sort((a, b) => a.from - b.from);
      let at = from;
      for (const cut of cuts) {
        if (cut.from - at > EPS) boards.push({ room, axis: segment.axis, line, from: at, to: cut.from, base });
        at = Math.max(at, cut.to);
      }
      if (to - at > EPS) boards.push({ room, axis: segment.axis, line, from: at, to, base });
    });
  }
  return boards;
}

/** What an interior wall leaves on the floor: nothing under an opening that starts there. */
const footBoxes = (plan: FloorPlan, partition: PlanPartition, segments: readonly Segment[]) =>
  (partition.openings ? partitionPanels(plan, partition, roomHeight(plan, partitionRoom(plan, partition)), segments).filter(panel => panel.y0 < EPS).map(panel => panel.box) : partitionBoxes(plan, partition, segments));

/** The feet of the interior walls and pillars, with the room each stands in. */
function skirtedFeet(plan: FloorPlan, segments: readonly Segment[]): { id: string; room: PlanRoom | undefined; boxes: Rect[] }[] {
  return [
    ...plan.partitions.map(partition => ({ id: `partition-${partition.id}`, room: partitionRoom(plan, partition), boxes: footBoxes(plan, partition, segments) })),
    ...plan.pillars.map(pillar => ({ id: `pillar-${pillar.id}`, room: roomAt(plan, pillar.x, pillar.z), boxes: [{ x: pillar.x - pillar.size / 2, z: pillar.z - pillar.size / 2, width: pillar.size, depth: pillar.size }] })),
  ];
}

/** The frames of the plan's openings (GR-8): each framed door's opening along its wall. */
function doorFrames(plan: FloorPlan, segments: readonly Segment[]) {
  return plan.doors.flatMap(door => {
    if (!door.frame || door.frame === 'none' || isWindow(door)) return [];
    const pieces = segments.filter(item => item.door === door);
    if (!pieces.length) return [];
    const first = pieces[0]!;
    const opening = {
      id: door.id, axis: first.axis, line: first.line, from: Math.min(...pieces.map(item => item.from)), to: Math.max(...pieces.map(item => item.to)),
      base: doorBase(door, segments), height: door.height, wall: plan.wall, ceiling: segmentHeight(plan, first),
    };
    const size = door.kind === 'crawl' ? 'crawl' as const : 'door' as const;
    return [{ door, opening, size, entity: { ...frameFor(opening, { style: door.frame, size }), id: `plan-frame-${door.id}`, label: nameOf(`Encadrement · ${doorRooms(plan, door, segments)}`), structure: 'lintel' } as Entity }];
  });
}

/** Where a frame covers the foot of its wall, on both faces (the skirting stops there). */
function frameFootprints(plan: FloorPlan, segments: readonly Segment[]): Rect[] {
  return doorFrames(plan, segments).filter(frame => frame.opening.base < 0.2).map(({ opening, size }) => {
    const { jamb, proud } = FRAME_SIZES[size];
    const across = plan.wall / 2 + proud;
    return opening.axis === 'x'
      ? { x: opening.from - jamb, z: opening.line - across, width: opening.to - opening.from + 2 * jamb, depth: 2 * across }
      : { x: opening.line - across, z: opening.from - jamb, width: 2 * across, depth: opening.to - opening.from + 2 * jamb };
  });
}

/** Skirting around an interior wall or a pillar of a room with skirting (PL-17b): its pieces. */
interface SkirtingRing { readonly id: string; readonly room: PlanRoom; readonly rects: readonly Rect[]; readonly base: number }

/**
 * The skirting around the interior walls and pillars of the rooms that have some (PL-17b): a band
 * as thick as the boards round each foot, cut where it meets a wall, another interior wall, a
 * pillar or a board along a wall. One ring per interior wall or pillar (an entity of its pieces).
 */
function skirtingRings(plan: FloorPlan, segments: readonly Segment[]): SkirtingRing[] {
  const grow = (rect: Rect, by: number): Rect => ({ x: rect.x - by, z: rect.z - by, width: rect.width + 2 * by, depth: rect.depth + 2 * by });
  const feet = skirtedFeet(plan, segments);
  if (!feet.some(foot => foot.room?.skirting)) return [];
  const half = plan.wall / 2;
  const walls = segments.map(segment => (segment.axis === 'x'
    ? { x: segment.from - half, z: segment.line - half, width: segment.to - segment.from + plan.wall, depth: plan.wall }
    : { x: segment.line - half, z: segment.from - half, width: plan.wall, depth: segment.to - segment.from + plan.wall }));
  const boards = skirtingBoards(plan, segments).map(board => {
    const thickness = skirtingLook(board.room)!.thickness;
    return board.axis === 'x'
      ? { x: board.from, z: board.line - thickness / 2, width: board.to - board.from, depth: thickness }
      : { x: board.line - thickness / 2, z: board.from, width: thickness, depth: board.to - board.from };
  });
  const solid = [...walls, ...feet.flatMap(foot => foot.boxes), ...boards];
  const rings: SkirtingRing[] = [];
  for (const foot of feet) {
    const room = foot.room;
    if (!room?.skirting) continue;
    const thickness = skirtingLook(room)!.thickness;
    const rects: Rect[] = [];
    for (const box of foot.boxes) rects.push(...subtractAll([grow(box, thickness)], [...solid, ...rects]));
    const inside = normalize(rects.flatMap(rect => roomRects(room).flatMap(part => intersection(rect, part) ?? []))).filter(rect => rect.width > EPS && rect.depth > EPS);
    if (inside.length) rings.push({ id: foot.id, room, rects: inside.slice(0, 12), base: roomFloorY(room) });
  }
  return rings;
}

/**
 * The skirting of each room in as few entities as can hold it (PL-17c): its boards along the walls
 * and round the interior walls and pillars, 12 pieces per entity (one collider each, painted
 * alone), so that skirting costs a room one structure element or two instead of one per board.
 */
function skirtingEntities(plan: FloorPlan, segments: readonly Segment[]): Entity[] {
  const byRoom = new Map<PlanRoom, Rect[]>();
  const add = (room: PlanRoom, rect: Rect) => {
    if (!byRoom.has(room)) byRoom.set(room, []);
    byRoom.get(room)!.push(rect);
  };
  for (const board of skirtingBoards(plan, segments)) {
    const { thickness } = skirtingLook(board.room)!;
    add(board.room, board.axis === 'x'
      ? { x: board.from, z: board.line - thickness / 2, width: board.to - board.from, depth: thickness }
      : { x: board.line - thickness / 2, z: board.from, width: thickness, depth: board.to - board.from });
  }
  for (const ring of skirtingRings(plan, segments)) for (const rect of ring.rects) add(ring.room, rect);
  const entities: Entity[] = [];
  for (const [room, rects] of byRoom) {
    const style = skirtingLook(room)!;
    const base = roomFloorY(room);
    for (let start = 0; start < rects.length; start += 12) {
      const chunk = rects.slice(start, start + 12);
      const { minX, maxX, minZ, maxZ } = bounds(chunk);
      const box = { x: minX, z: minZ, width: maxX - minX, depth: maxZ - minZ };
      const fraction = (value: number, from: number, size: number) => Math.min(1, Math.max(0, (value - from) / size));
      entities.push({
        id: `plan-skirting-${room.id}-${start / 12 + 1}`, label: `Plinthes · ${room.label}`, structure: 'wall', solid: true,
        // A cove casts its shadow like the floor it rises from: same batch as the floor (one draw call less).
        ...(style.fromFloor ? {} : { castShadow: false }),
        position: [box.x + box.width / 2, base + style.height / 2, box.z + box.depth / 2], size: [box.width, style.height, box.depth],
        color: colourOf(style.finish, '#6f7a80'), surface: finishOf(style.finish),
        ...(chunk.length > 1 ? {
          colliders: chunk.map(rect => ({
            min: [fraction(rect.x, box.x, box.width), 0, fraction(rect.z, box.z, box.depth)],
            max: [fraction(rect.x + rect.width, box.x, box.width), 1, fraction(rect.z + rect.depth, box.z, box.depth)],
          })),
        } : {}),
      } as Entity);
    }
  }
  return entities;
}

/**
 * The coverings of the foot of the walls (question 3191, `wall-bases.ts`): thin panels nothing bumps into, cut at
 * the openings and their frames, the ducts, the interior walls and the pillars. As few entities as can
 * hold them: one per covering and per 12 pieces, one more for its line.
 */
function wallBaseEntities(plan: FloorPlan, segments: readonly Segment[]): Entity[] {
  if (!plan.rooms.some(room => room.wallBases)) return [];
  const half = plan.wall / 2;
  const feet = skirtedFeet(plan, segments).flatMap(foot => foot.boxes);
  const frames = doorFrames(plan, segments);
  type Panel = { rect: Rect; low: number; high: number };
  const made = new Map<string, { room: PlanRoom; index: number; line: boolean; panels: Panel[] }>();
  // Runs of one wall, whatever its segments: the openings are gaps, not ends.
  const runs = new Map<string, { room: PlanRoom; axis: 'x' | 'z'; line: number; side: -1 | 1; from: number; to: number }[]>();
  for (const segment of segments) {
    ([[segment.before, -1], [segment.after, 1]] as const).forEach(([room, side]) => {
      if (!room?.wallBases) return;
      const key = `${room.id} ${segment.axis} ${segment.line.toFixed(3)} ${side}`;
      const list = runs.get(key) ?? [];
      const touching = list.find(run => Math.abs(run.to - segment.from) < EPS || Math.abs(run.from - segment.to) < EPS);
      if (touching) Object.assign(touching, { from: Math.min(touching.from, segment.from), to: Math.max(touching.to, segment.to) });
      else list.push({ room, axis: segment.axis, line: segment.line, side, from: segment.from, to: segment.to });
      runs.set(key, list);
    });
  }
  for (const { room, axis, line, side, from, to } of [...runs.values()].flat()) {
    const face = line + side * half;
    const base = roomFloorY(room);
    const inRoom = (along: number) => (axis === 'x' ? roomAt(plan, along, face + side * 0.01) : roomAt(plan, face + side * 0.01, along)) === room;
    // At a corner inside the room the panel stops at the other wall; at one jutting into it, it goes to the wall's end.
    const [a, b] = [inRoom(from - 0.01) ? from - half : from + half, inRoom(to + 0.01) ? to + half : to - half];
    const gaps: WallGap[] = [
      ...segments.flatMap(item => (item.door && item.axis === axis && Math.abs(item.line - line) < EPS && item.to > a && item.from < b
        ? [{ from: item.from, to: item.to, bottom: doorBase(item.door, segments) - base, top: doorBase(item.door, segments) + item.door.height - base }] : [])),
      ...frames.flatMap(({ opening, size }) => {
        if (opening.axis !== axis || Math.abs(opening.line - line) > EPS) return [];
        const { jamb, head } = FRAME_SIZES[size];
        return [{ from: opening.from - jamb, to: opening.to + jamb, bottom: opening.base - base, top: opening.base + opening.height + head - base }];
      }),
      ...wallHoles(plan.ducts, axis, line, a, b, plan.wall).map(hole => {
        const jamb = hole.mouth ? FRAME_SIZES.crawl.jamb : 0;
        return { from: hole.from - jamb, to: hole.to + jamb, bottom: hole.bottom - base, top: hole.top + jamb - base };
      }),
      ...feet.flatMap(foot => {
        const met = intersection(foot, axis === 'x' ? { x: a, z: Math.min(face, face + side * 0.02), width: b - a, depth: 0.02 } : { x: Math.min(face, face + side * 0.02), z: a, width: 0.02, depth: b - a });
        return met ? [{ from: axis === 'x' ? met.x : met.z, to: axis === 'x' ? met.x + met.width : met.z + met.depth, bottom: 0, top: Infinity }] : [];
      }),
    ];
    const wall = axis === 'x' ? (side > 0 ? 'north' : 'south') : (side > 0 ? 'west' : 'east');
    const ceiling = roomHeight(plan, room) - (room.raise ?? 0);
    for (const run of wallBaseRuns(room.wallBases!, wall, axis === 'x' ? room.x : room.z, a, b)) {
      const { height, trim } = room.wallBases![run.index]!;
      const high = Math.min(height, ceiling);
      const lay = (line: boolean, low: number, top: number, thickness: number) => {
        for (const piece of wallPieces(run.from, run.to, low, top, gaps)) {
          const key = `${room.id} ${run.index} ${line}`;
          if (!made.has(key)) made.set(key, { room, index: run.index, line, panels: [] });
          const across = Math.min(face, face + side * thickness);
          made.get(key)!.panels.push({ low: piece.low, high: piece.high, rect: axis === 'x'
            ? { x: piece.from, z: across, width: piece.to - piece.from, depth: thickness } : { x: across, z: piece.from, width: thickness, depth: piece.to - piece.from } });
        }
      };
      lay(false, 0, high, WALL_BASE.thickness);
      if (trim && high < ceiling - 0.01) lay(true, high - WALL_BASE.trim / 2, Math.min(ceiling, high + WALL_BASE.trim / 2), WALL_BASE.trimThickness);
    }
  }
  return [...made.values()].flatMap(({ room, index, line, panels }) => Array.from({ length: Math.ceil(panels.length / 12) }, (_, part) => {
    const chunk = panels.slice(part * 12, part * 12 + 12);
    const { minX, maxX, minZ, maxZ } = bounds(chunk.map(panel => panel.rect));
    const [low, high] = [Math.min(...chunk.map(panel => panel.low)), Math.max(...chunk.map(panel => panel.high))];
    const share = (value: number, start: number, end: number) => Math.min(1, Math.max(0, (value - start) / (end - start)));
    const { finish, trim } = room.wallBases![index]!;
    return {
      id: `plan-wallbase-${room.id}-${index + 1}${line ? '-line' : ''}-${part + 1}`, label: nameOf(`${line ? 'Filet du bas de mur' : 'Bas de mur'} · ${room.label}`), structure: 'wall', solid: false, castShadow: false, mesh: { outline: false },
      position: [(minX + maxX) / 2, roomFloorY(room) + (low + high) / 2, (minZ + maxZ) / 2], size: [maxX - minX, high - low, maxZ - minZ],
      ...(line ? { color: trim, surface: { material: 'plaster', tint: trim } } : { color: colourOf(finish, '#6f7a80'), surface: finishOf(finish) }),
      ...(chunk.length > 1 ? { colliders: chunk.map(({ rect, low: y0, high: y1 }) => ({
        min: [share(rect.x, minX, maxX), share(y0, low, high), share(rect.z, minZ, maxZ)],
        max: [share(rect.x + rect.width, minX, maxX), share(y1, low, high), share(rect.z + rect.depth, minZ, maxZ)],
      })) } : {}),
    } as unknown as Entity;
  }));
}

/**
 * The zones of the rooms' floors (question 3193, `floor-zones.ts`): thin sheets inside the walls, one entity per
 * zone and one for its border. A sheet stands just off those it covers.
 */
function floorZoneEntities(plan: FloorPlan): Entity[] {
  const half = plan.wall / 2;
  return plan.rooms.flatMap(room => {
    const zones = room.floorZones;
    if (!zones) return [];
    // The floor between the walls: two parts of one room touch without a wall.
    const rects = roomRects(room), open = (x: number, z: number) => rects.some(rect => x > rect.x && x < rect.x + rect.width && z > rect.z && z < rect.z + rect.depth);
    const parts = rects.map(rect => {
      const [cx, cz] = [rect.x + rect.width / 2, rect.z + rect.depth / 2], edge = (inside: boolean) => (inside ? 0 : half);
      const [w, e, n, s] = [edge(open(rect.x - 0.01, cz)), edge(open(rect.x + rect.width + 0.01, cz)), edge(open(cx, rect.z - 0.01)), edge(open(cx, rect.z + rect.depth + 0.01))];
      return { x: rect.x + w, z: rect.z + n, width: rect.width - w - e, depth: rect.depth - n - s };
    });
    const layers = zoneLayers(zones), base = roomFloorY(room);
    return zones.flatMap((zone, index) => {
      const { inner, border } = zonePieces(room, zone, parts), tall = FLOOR_ZONE.lift + layers[index]! * FLOOR_ZONE.over;
      const sheet = (pieces: readonly Rect[], line: boolean): Entity[] => {
        if (!pieces.length) return [];
        const { minX, maxX, minZ, maxZ } = bounds(pieces), share = (value: number, low: number, high: number) => Math.min(1, Math.max(0, (value - low) / (high - low)));
        return [{
          id: `plan-floorzone-${room.id}-${index + 1}${line ? '-border' : ''}`, label: nameOf(`${line ? 'Bordure de la zone' : 'Zone de sol'} · ${room.label}`), structure: 'floor', solid: false, castShadow: false, mesh: { outline: false },
          position: [(minX + maxX) / 2, base + tall / 2, (minZ + maxZ) / 2], size: [maxX - minX, tall, maxZ - minZ],
          ...(line ? { color: zone.border!.color, surface: { material: 'plaster', tint: zone.border!.color } } : { color: colourOf(zone.finish, '#6f7a80'), surface: finishOf(zone.finish) }),
          ...(pieces.length > 1 ? { colliders: pieces.map(rect => ({ min: [share(rect.x, minX, maxX), 0, share(rect.z, minZ, maxZ)], max: [share(rect.x + rect.width, minX, maxX), 1, share(rect.z + rect.depth, minZ, maxZ)] })) } : {}),
        } as unknown as Entity];
      };
      return [...sheet(inner, false), ...sheet(border, true)];
    });
  });
}

function structureCount(plan: FloorPlan, segments: readonly Segment[], tower?: DuctTower) {
  const openings = segments.filter(item => item.kind === 'door');
  const lintels = openings.filter(item => hasLintel(plan, item.door!, doorBase(item.door!, segments), segmentHeight(plan, item))).length;
  const climbs = doorClimbs(plan, segments).reduce((sum, climb) => sum + 1 + climb.steps.length, 0);
  const hasLeaf = hasLeafIn(plan, segments);
  const leaves = new Set(openings.filter(item => hasLeaf(item.door!) || isWindow(item.door!) || (item.door!.kind === 'crawl' && leadsNowhere(plan, item.door!, segments) && !ductThrough(plan, item.door!, segments))).map(item => item.door!.id)).size;
  const zones = plan.doors.filter(door => hasLeaf(door) && door.auto && !leadsNowhere(plan, door, segments)).length;
  const around = plan.ducts.length ? ductSurroundings(plan, segments, tower) : undefined;
  const partitions = plan.partitions.reduce((sum, partition) => sum + (partition.openings ? partitionPanels(plan, partition, roomHeight(plan, partitionRoom(plan, partition)), segments) : partitionBoxes(plan, partition, segments)).length, 0);
  return plan.rooms.reduce((sum, room) => sum + roomRects(room).reduce((count, item) => count + 1 + roomFloor(plan, room, item, '', '').length, 0), 0) + segments.filter(item => item.kind === 'wall').reduce((sum, item) => sum + 1 + wallHoles(plan.ducts, item.axis, item.line, item.from, item.to, plan.wall).reduce((holes, hole) => holes + 2 + (hole.bottom > EPS ? 1 : 0), 0), 0) + lintels + leaves +
    plan.pillars.length + roomLights(plan).length + zones + partitions +
    (around ? plan.ducts.reduce((sum, duct) => sum + ductEntities(duct, around).length, 0) : 0) +
    plan.portals.reduce((sum, portal) => sum + (portal.both && portal.fromEnd === undefined ? 2 : 1), 0) + climbs + skirtingEntities(plan, segments).length + wallBaseEntities(plan, segments).length + floorZoneEntities(plan).length + doorFrames(plan, segments).length;
}

/** Whether two rectangles overlap (touching is not overlapping). */
const overlaps = (a: Rect, b: Rect) => Boolean(intersection(a, b));

/** The sides of an interior wall: from one corner to the next, along X or Z. */
function partitionSides(partition: Pick<PlanPartition, 'points'>) {
  return partition.points.slice(1).map((to, index) => {
    const from = partition.points[index]!;
    return { from, to, axis: Math.abs(from[1] - to[1]) < EPS ? 'x' as const : 'z' as const };
  });
}

/** The room an interior wall stands in: the room around the middle of its first side. */
export function partitionRoom(plan: Pick<FloorPlan, 'rooms'>, partition: Pick<PlanPartition, 'points'>) {
  const [a, b] = partition.points as [[number, number], [number, number]];
  const [x, z] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  // On the seam of two rectangles of one room: just beside it.
  return roomAt(plan, x, z) ?? [[0.01, 0], [-0.01, 0], [0, 0.01], [0, -0.01]].map(([dx, dz]) => roomAt(plan, x + dx!, z + dz!)).find(Boolean);
}

/**
 * Why an interior wall cannot be built (a phrase that follows « Le mur intérieur n »), or
 * undefined: its sides run along X or Z, never back on themselves, inside one room and off the
 * openings of its walls.
 */
export function partitionProblem(plan: FloorPlan, partition: Pick<PlanPartition, 'points'>, segments: readonly Segment[] = planSegments(plan)): string | undefined {
  const sides = partitionSides(partition);
  const half = plan.wall / 2;
  for (const [index, side] of sides.entries()) {
    const dx = side.to[0] - side.from[0];
    const dz = side.to[1] - side.from[1];
    if (Math.abs(dx) > EPS && Math.abs(dz) > EPS) return 'a un côté en biais : ses côtés suivent X ou Z.';
    if (Math.hypot(dx, dz) < plan.wall - EPS) return `a un côté de moins de ${plan.wall} m.`;
    const previous = sides[index - 1];
    if (previous && previous.axis === side.axis) {
      const before = side.axis === 'x' ? previous.to[0] - previous.from[0] : previous.to[1] - previous.from[1];
      const now = side.axis === 'x' ? dx : dz;
      if (before * now < 0) return 'revient sur lui-même.';
    }
  }
  const room = partitionRoom(plan, partition);
  if (!room) return 'doit être tracé dans une pièce.';
  for (const side of sides) {
    const length = Math.hypot(side.to[0] - side.from[0], side.to[1] - side.from[1]);
    const count = Math.max(2, Math.ceil(length / 0.1));
    for (let i = 0; i <= count; i++) {
      // Along the side (its ends just inside), a little to each side of its faces.
      const t = Math.min(1 - 1e-3, Math.max(1e-3, i / count));
      const x = side.from[0] + (side.to[0] - side.from[0]) * t;
      const z = side.from[1] + (side.to[1] - side.from[1]) * t;
      const aside = side.axis === 'x' ? [[x, z - half - 0.01], [x, z + half + 0.01]] : [[x - half - 0.01, z], [x + half + 0.01, z]];
      if (aside.some(([px, pz]) => roomAt(plan, px!, pz!) !== room)) return `sort de « ${room.label} » ou longe un de ses murs : il reste dans une seule pièce.`;
    }
  }
  // An end against a wall of the room must not close an opening.
  for (const end of [partition.points[0]!, partition.points.at(-1)!]) {
    for (const segment of segments.filter(item => item.kind === 'door')) {
      const across = segment.axis === 'x' ? end[1] : end[0];
      const along = segment.axis === 'x' ? end[0] : end[1];
      if (Math.abs(across - segment.line) <= half + 0.05 && along > segment.from - half - EPS && along < segment.to + half + EPS) return 'bouche une ouverture.';
    }
  }
  return undefined;
}

/**
 * The boxes of an interior wall, one per side, seen from above (x, z, width, depth): at a corner
 * the side along X covers the corner and the side along Z stops at its face (no two boxes
 * overlap); an end against a wall of the room stops at the wall's face.
 */
export function partitionBoxes(plan: FloorPlan, partition: Pick<PlanPartition, 'points'>, segments: readonly Segment[] = planSegments(plan)): Rect[] {
  const sides = partitionSides(partition);
  const half = plan.wall / 2;
  return sides.map((side, index) => {
    const direction = side.axis === 'x' ? Math.sign(side.to[0] - side.from[0]) : Math.sign(side.to[1] - side.from[1]);
    const end = (point: readonly [number, number], neighbour: typeof side | undefined, outward: number) => {
      const at = side.axis === 'x' ? point[0] : point[1];
      if (neighbour) {
        if (neighbour.axis === side.axis) return at;
        return side.axis === 'x' ? at + outward * half : at - outward * half;
      }
      // A free end against (or in) a wall of the room stops at its face, 5 mm inside it.
      const across = side.axis === 'x' ? point[1] : point[0];
      const against = segments.find(item => item.axis !== side.axis && item.from <= across + EPS && item.to >= across - EPS &&
        (item.line - at) * outward >= -half - EPS && (item.line - at) * outward <= half + 0.02);
      return against ? against.line - outward * (half - 0.005) : at;
    };
    const start = end(side.from, sides[index - 1], -direction);
    const stop = end(side.to, sides[index + 1], direction);
    const [low, high] = [Math.min(start, stop), Math.max(start, stop)];
    return side.axis === 'x'
      ? { x: round(low), z: round(side.from[1] - half), width: round(high - low), depth: plan.wall }
      : { x: round(side.from[0] - half), z: round(low), width: plan.wall, depth: round(high - low) };
  }).filter(box => box.width > EPS && box.depth > EPS);
}

/** How tall an interior wall is drawn: its room's height, on its storey. */
export function partitionHeight(whole: FloorPlan, id: string): number {
  const storey = whole.partitions.find(item => item.id === id)?.storey ?? 0, plan = storeyPlan(whole, storey), wall = plan.partitions.find(item => item.id === id);
  return roomHeight(plan, wall && partitionRoom(plan, wall));
}

/** What stands of an interior wall `height` tall: its boxes, cut round its openings (question 3192). */
export function partitionPanels(plan: FloorPlan, partition: Pick<PlanPartition, 'points' | 'openings'>, height: number, segments: readonly Segment[] = planSegments(plan)): { readonly box: Rect; readonly y0: number; readonly y1: number }[] {
  const boxes = partitionBoxes(plan, partition, segments);
  const { openings, points } = partition;
  if (!openings?.length) return boxes.map(box => ({ box, y0: 0, y1: height }));
  return partitionSides(partition).flatMap((side, part) => {
    const along = side.axis === 'x' ? 0 : 1, line = side.from[1 - along]!, box = boxes.find(item => {
      const [low, wide, across, deep] = along ? [item.z, item.depth, item.x, item.width] : [item.x, item.width, item.z, item.depth];
      const middle = (side.from[along]! + side.to[along]!) / 2;
      return Math.abs(across + deep / 2 - line) < EPS && middle > low && middle < low + wide;
    });
    if (!box) return [];
    const from = side.from[along]!, to = side.to[along]!, length = Math.abs(to - from), sign = Math.sign(to - from);
    const [low, high] = along ? [box.z, box.z + box.depth] : [box.x, box.x + box.width];
    return panelsOf(length, height, holesOf(partLengths(points), height, openings)[part]!).flatMap(({ s0, s1, y0, y1 }) => {
      // The part's own ends are those of its box (trimmed at a wall, or over a corner).
      const ends = [s0, s1].map(s => (s < EPS ? (sign > 0 ? low : high) : s > length - EPS ? (sign > 0 ? high : low) : from + sign * s)).sort((a, b) => a - b) as [number, number];
      const [start, wide] = [round(ends[0]), round(ends[1] - ends[0])];
      return wide > EPS ? [{ box: along ? { ...box, z: start, depth: wide } : { ...box, x: start, width: wide }, y0, y1 }] : [];
    });
  });
}

/**
 * Ends of the wall runs, so that boxes never overlap (no flickering faces):
 * - L corner: the 'x' run covers the corner square, the 'z' run stops at its face;
 * - T junction: the run that ends stops at the face of the run that goes on (the one that goes on
 *   may be made of several runs, one per pair of rooms);
 * - crossing (+): the 'z' runs go on, the 'x' runs stop at their faces;
 * - a run that goes on in line (another wall, a door opening) keeps its end.
 */
function trimmed(segment: Segment, all: readonly Segment[], half: number): [number, number] {
  const end = (at: number, outward: number) => {
    const inLine = all.some(other => other !== segment && other.axis === segment.axis && Math.abs(other.line - segment.line) < EPS &&
      (Math.abs(other.from - at) < EPS || Math.abs(other.to - at) < EPS));
    const crossing = all.filter(other => other.axis !== segment.axis && other.kind === 'wall' && Math.abs(other.line - at) < EPS &&
      other.from <= segment.line + EPS && other.to >= segment.line - EPS);
    if (!crossing.length) return at;
    const below = crossing.some(other => other.from < segment.line - EPS);
    const above = crossing.some(other => other.to > segment.line + EPS);
    const stop = at - outward * half;
    if (segment.axis === 'x') {
      if (below && above) return stop;
      return inLine ? at : at + outward * half;
    }
    return inLine ? at : stop;
  };
  return [end(segment.from, -1), end(segment.to, 1)];
}

/** The surface a finish of the plan gives its slabs and walls: material, tint and the preset's settings (MS-1). */
const finishOf = (finish: Finish) => {
  const { material, tint, ...settings } = finish;
  return { material, ...(tint ? { tint } : {}), ...Object.fromEntries(Object.entries(settings).filter(([, value]) => value !== undefined)) } as NonNullable<Entity['surface']>;
};
const colourOf = (finish: Finish, fallback: string) => finish.tint ?? fallback;

/** The covering of a stretch of wall on its first side, for what shows one colour only. */
const segmentFinish = ({ axis, line, before, after }: Segment) => wallFinishAt((before ?? after)!, axis === 'x' ? (before ? 'north' : 'south') : before ? 'west' : 'east', line);

/** The face materials of a wall box: each side gets the walls of the room it faces. */
function wallSurface(plan: FloorPlan, position: Vec3, size: Vec3): NonNullable<Entity['surface']> {
  const faces: Record<string, ReturnType<typeof finishOf>> = {};
  const [x, , z] = position;
  const [w, , d] = size;
  const sides = { north: [x, z - d / 2 - 0.02], south: [x, z + d / 2 + 0.02], west: [x - w / 2 - 0.02, z], east: [x + w / 2 + 0.02, z] } as const;
  // The end faces of a wall (the sides of an opening, the jambs) stand on the line between two
  // rooms: they are sampled a little to either side, so they take a room's finish, not the
  // outside concrete.
  const alongX = w >= d;
  const aside = (face: string) => (alongX ? face === 'west' || face === 'east' : face === 'north' || face === 'south');
  for (const [face, [px, pz]] of Object.entries(sides)) {
    const side = face as FinishSide;
    const facing = roomAt(plan, px, pz);
    if (facing) faces[face] = finishOf(wallFinishAt(facing, side, side === 'north' || side === 'south' ? pz : px));
    else if (aside(face)) {
      // In the covering of the wall it opens (PIECES-32).
      const low = alongX ? roomAt(plan, px, pz - 0.05) : roomAt(plan, px - 0.05, pz);
      const room = low ?? (alongX ? roomAt(plan, px, pz + 0.05) : roomAt(plan, px + 0.05, pz));
      if (room) faces[face] = finishOf(wallFinishAt(room, alongX ? (low ? 'north' : 'south') : low ? 'west' : 'east', alongX ? z : x));
    }
  }
  return { ...finishOf(EXTERIOR), faces };
}

/**
 * A door of the plan given another kind or look (ADR 0084): a new kind takes its usual height (an
 * arch goes up to the ceiling); a look that does not fit the kind is dropped.
 */
export function restyleDoor(plan: FloorPlan, doorId: string, pick: { readonly kind: OpeningKind; readonly look?: DoorLook | undefined; readonly motion?: DoorMotion | undefined; readonly flip?: boolean | undefined; readonly tint?: string | undefined }): FloorPlan {
  return { ...plan, doors: plan.doors.map(door => {
    if (door.id !== doorId) return door;
    // PORTES-1: a door that becomes a sliding door (or back) keeps its height: only the motion changes.
    const leaves = (kind: OpeningKind) => kind === 'door' || kind === 'sliding';
    const height = pick.kind === door.kind || (leaves(pick.kind) && leaves(door.kind)) ? door.height : pick.kind === 'arch' ? plan.height : Math.min(OPENING_DEFAULTS[pick.kind].height, round(plan.height - 0.2));
    // AC-1: the motion chosen, else the door's own while its kind stays; dropped when the look refuses it.
    const motion = pick.motion ?? (pick.kind === door.kind ? door.motion : undefined);
    const flip = pick.flip ?? door.flip;
    const next: typeof door = { ...door, kind: pick.kind, height, look: pick.look, motion, flip: flip || undefined };
    if (!pick.look || !DOOR_LOOK_SPECS[pick.look].kinds.includes(pick.kind)) delete next.look;
    if (pick.tint !== undefined) next.tint = pick.tint || undefined;
    if (!next.tint) delete next.tint;
    // AC-5: a low passage keeps a motion only with a robot flap or a grille.
    if (!motion || !doorMotionsFor(next.look).includes(motion) || (pick.kind === 'crawl' && !next.look) || pick.kind === 'passage' || pick.kind === 'arch') delete next.motion;
    if (!next.flip) delete next.flip;
    return next;
  }) };
}

/** A door of two leaves (AC-1): its second leaf follows the first. */
const isDouble = (door: PlanDoor) => ['slide2', 'swing2'].includes(doorMotion(door, doorLook(door, false)));

type Leaf = { position: Vec3; size: Vec3; mechanism: Extract<NonNullable<Entity['mechanism']>, { type: 'door' }> };

/**
 * The leaves of a door of the plan and how they open (lot AC-1, docs/93): one leaf, or two halves
 * for a double door (`plan-leaf-…` follows `plan-door-…`, floorPlanLinks). `base` is the closed leaf
 * across the whole opening, and the old rising `travel`. A swinging leaf opens into the larger room
 * (question 741), the other one with `flip`; a sliding leaf slides towards +axis, the other way with `flip`.
 * A door of an upper storey never sinks (it would pass through the room below): it rises.
 */
function doorLeaves(door: PlanDoor, motion: DoorMotion, first: Segment, base: { position: Vec3; size: Vec3; travel: Vec3 }): Leaf[] {
  const along = first.axis === 'x' ? 0 : 2;
  const width = base.size[along];
  const area = (room: PlanRoom | undefined) => room ? room.width * room.depth + (room.parts ?? []).reduce((sum, part) => sum + part.width * part.depth, 0) : -1;
  const intoAfter = (area(first.after) >= area(first.before)) !== Boolean(door.flip);
  const sign = door.flip ? -1 : 1;
  const axisName = first.axis === 'x' ? 'x' : 'z';
  const crossName = first.axis === 'x' ? 'z' : 'x';
  const half = (side: -1 | 1): { position: Vec3; size: Vec3 } => {
    const position = [...base.position] as Vec3;
    position[along] = round(position[along] + side * width / 4);
    const size = [...base.size] as Vec3;
    size[along] = round(width / 2);
    return { position, size };
  };
  const slideBy = (length: number, side: number): Vec3 => {
    const travel: Vec3 = [0, 0, 0];
    travel[along] = round(side * length * 0.95);
    return travel;
  };
  const swing = (side: -1 | 1) => ({ hinge: `${side < 0 ? '-' : '+'}${axisName}` as const, toward: `${intoAfter ? '+' : '-'}${crossName}` as const });
  switch (motion === 'down' && door.storey ? 'up' : motion) {
    // All of it, and a centimetre: what was left over the floor stopped R-01 (docs/219).
    case 'down': return [{ position: base.position, size: base.size, mechanism: { type: 'door', travel: [0, -round(base.size[1] + 0.01), 0] } }];
    case 'slide': return [{ position: base.position, size: base.size, mechanism: { type: 'door', travel: slideBy(width, sign) } }];
    case 'slide2': return ([-1, 1] as const).map(side => ({ ...half(side), mechanism: { type: 'door', travel: slideBy(width / 2, side) } }));
    case 'swing': return [{ position: base.position, size: base.size, mechanism: { type: 'door', travel: [0, 0, 0], swing: swing(door.flip ? 1 : -1) } }];
    case 'swing2': return ([-1, 1] as const).map(side => ({ ...half(side), mechanism: { type: 'door', travel: [0, 0, 0], swing: swing(side) } }));
    default: return [{ position: base.position, size: base.size, mechanism: { type: 'door', travel: base.travel } }];
  }
}

/**
 * A kit model in a wall opening: the model's front (+z) turned to the room (towards -z or -x when
 * the room is on the smaller side). The entity's size stays the box in the world.
 */
function looked(model: string, first: Segment) {
  const yaw = first.axis === 'x' ? (first.before ? 2 : 0) : first.before ? 3 : 1;
  return { model, ...(yaw ? { yaw } : {}) };
}

/**
 * The floor of one rectangle of a room. A raised floor (PL-10b-3) is the same slab, thicker: its
 * top at the room's height. Where ducts run under it (PL-10b-3b) the slab is cut along them: under
 * each duct the ground slab stays, over it a thin deck, open over the stairs of a way out. The
 * largest piece keeps the floor's id.
 */
function roomFloor(plan: FloorPlan, room: PlanRoom, item: Rect, id: string, label: string): Entity[] {
  const raise = roomFloorY(room);
  const look = { structure: 'floor', solid: true, color: colourOf(room.floor, '#6f7a80'), surface: finishOf(room.floor) } as const;
  const slab = (rect: Rect, bottom: number, top: number, key: string, name: string) => ({
    id: key, label: name, ...look,
    position: [round(rect.x + rect.width / 2), round((bottom + top) / 2), round(rect.z + rect.depth / 2)], size: [rect.width, round(top - bottom), rect.depth],
  }) as Entity;
  // Set in the air (PIECES-23): a slab at that height, nothing under it (a duct on the ground passes there).
  if (room.elevation) return [slab(item, round(room.elevation - SLAB), raise, id, label)];
  const raiseAt = (x: number, z: number) => roomFloorY(roomAt(plan, x, z));
  const cuts = raise > EPS ? plan.ducts.filter(duct => Math.min(...ductLevels(duct)) < raise + 2).flatMap(duct => ductFootprint(duct).flatMap(rect => intersection(rect, item) ?? [])) : [];
  // The ways up out of a stairwell or a lift, sunk into it.
  const notches = raise > EPS && plan.rooms.some(other => other.core !== undefined) ? doorClimbs(plan).flatMap(climb => climb.steps.flatMap(step => (step.notch && step.room.id === room.id ? intersection(step.notch, item) ?? [] : []))) : [];
  if (!cuts.length && !notches.length) return [slab(item, -SLAB, raise, id, label)];
  const openings = plan.ducts.flatMap(duct => ductEnds(duct, raiseAt, plan.ducts).flatMap(end => (end.exit ? [end.exit.open] : [])));
  const pieces = normalize(subtractAll([item], [...cuts, ...notches])).sort((a, b) => area(b) - area(a));
  return [
    ...pieces.map((rect, index) => slab(rect, -SLAB, raise, index ? `${id}-c${index + 1}` : id, label)),
    ...normalize(cuts).map((rect, index) => slab(rect, -SLAB, 0, `${id}-b${index + 1}`, `${label} (sous un conduit)`)),
    ...normalize(subtractAll(cuts, [...openings, ...notches])).map((rect, index) => slab(rect, round(raise - DUCT_DECK), raise, `${id}-d${index + 1}`, `${label} (au-dessus d’un conduit)`)),
    ...normalize(subtractAll(notches, cuts)).map((rect, index) => slab(rect, -SLAB, 0, `${id}-e${index + 1}`, `${label} (devant la cage)`)),
  ];
}

/** The structure entities of a plan: floors, ceilings, walls and lintels, with stable ids. */
export function floorPlanEntities(input: FloorPlanInput): Entity[] {
  // Storeys (PL-5): each built as a plan of its own, raised to its elevation.
  // A room taller than its storey (PIECES-19) built as itself, then open rooms over it.
  const whole = withCoreHeights(parsedPlan(input));
  const plan = withTallRooms(whole);
  // Falls between storeys (PL-6c): the lower duct's roof is opened where the upper one falls in.
  // An opening in a duct's floor upstairs falls into a room of the storey below (PL-21).
  const built = storeyEntities(plan, (own, storey) => storeyFloorEntities(own, fallRoofHoles(plan, storey), storeyBelow(plan, storey), { whole, storey }));
  const done = withClearRises(whole, withPiercedBands(whole, withOnePieceTallWalls(withStoreyVoids(plan, withStoreyLifts(plan, withFloorHatches(plan, withStoreyPortals(plan, withOpeningFalls(plan, withShaftHoles(plan, withStoreyFalls(plan, withStairs(plan, built)))))))))), { segments: planSegments, base: doorBase });
  // The posts of a tall room go up to its ceiling.
  return withTallPosts(whole, done, ({ pillar, partition }) => {
    const own = { rooms: whole.rooms.filter(room => (room.storey ?? 0) === ((pillar ?? partition)!.storey ?? 0)) };
    return pillar ? roomAt(own, pillar.x, pillar.z) : partitionRoom(own, partition!);
  });
}

/** The holes of the ducts in a wall between two heights (lot CONDUITS-15: a duct may pass well over a wall, or under it). */
const holesBetween = (ducts: FloorPlan['ducts'], axis: 'x' | 'z', line: number, from: number, to: number, thickness: number, bottom: number, top: number) =>
  wallHoles(ducts, axis, line, from, to, thickness).filter(hole => hole.bottom < top - EPS && hole.top > bottom + EPS);

/** A box of wall cut around the ducts that go through it (lot CONDUITS-15): the lintels, and the bands between two storeys. */
function withDuctHoles(entity: Entity, ducts: FloorPlan['ducts'], axis: 'x' | 'z', line: number, wall: number): Entity[] {
  const along = axis === 'x' ? 0 : 2;
  const [from, to] = [entity.position[along] - entity.size[along] / 2, entity.position[along] + entity.size[along] / 2];
  const [low, high] = [entity.position[1] - entity.size[1] / 2, entity.position[1] + entity.size[1] / 2];
  const holes = holesBetween(ducts, axis, line, from, to, wall, low, high);
  if (!holes.length) return [entity];
  const pieces: Entity[] = [];
  const piece = (a: number, b: number, bottom: number, top: number) => {
    if (b - a < 0.001 || top - bottom < 0.001) return;
    const position = [...entity.position] as Vec3, size = [...entity.size] as Vec3;
    [position[along], position[1], size[along], size[1]] = [round((a + b) / 2), round((bottom + top) / 2), round(b - a), round(top - bottom)];
    pieces.push({ ...entity, id: pieces.length ? `${entity.id}-c${pieces.length + 1}` : entity.id, position, size });
  };
  let at = from;
  for (const hole of holes) {
    piece(at, hole.from, low, high);
    piece(Math.max(at, hole.from), hole.to, low, Math.min(high, hole.bottom));
    piece(Math.max(at, hole.from), hole.to, Math.max(low, hole.top), high);
    at = Math.max(at, hole.to);
  }
  piece(at, to, low, high);
  return pieces;
}

/** The bands of wall between two storeys of a tall volume pierced by the ducts that go through them (lot CONDUITS-15). */
function withPiercedBands(plan: FloorPlan, entities: Entity[]): Entity[] {
  if (!plan.ducts.length || storeyCount(plan) < 2) return entities;
  const ducts = plan.ducts.map(duct => ({ ...duct, levels: ductLevels(duct).map(level => round(level + storeyElevation(plan, duct.storey ?? 0))) }));
  return entities.flatMap(entity => {
    if (!/^plan-(?:void|well)-.+-\d+$/.test(entity.id) || /-rail-\d+$/.test(entity.id)) return [entity];
    const axis = entity.size[0] > entity.size[2] ? 'x' as const : 'z' as const;
    return withDuctHoles(entity, ducts, axis, entity.position[axis === 'x' ? 2 : 0], plan.wall);
  });
}

function storeyFloorEntities(plan: FloorPlan, roofHoles: Readonly<Record<string, readonly Rect[]>> = {}, below?: (rect: Rect) => boolean, tower?: DuctTower): Entity[] {
  const { wall } = plan;
  const segments = planSegments(plan);
  // Its walls are pierced by its ducts and by those that come up from the storeys under it (lot CONDUITS-15).
  const passing = tower ? passingDucts(tower.whole, tower.storey) : [];
  const pierced = passing.length ? { ...plan, ducts: [...plan.ducts, ...passing] } : plan;
  const entities: Entity[] = [];
  for (const room of plan.rooms) {
    // One floor and one ceiling per rectangle of the room (its parts are numbered from 2).
    roomRects(room).forEach((item, index) => {
      const centre = [round(item.x + item.width / 2), 0, round(item.z + item.depth / 2)] as const;
      const part = index ? ` (${index + 1})` : '';
      entities.push(...roomFloor(plan, room, item, floorId(room.id, index), `Sol · ${room.label}${part}`), {
        id: index ? `plan-ceiling-${room.id}-p${index + 1}` : `plan-ceiling-${room.id}`, label: `Plafond · ${room.label}${part}`, structure: 'ceiling', solid: true, castShadow: false,
        position: [centre[0], round(roomCeilingY(plan, room) + SLAB / 2), centre[2]], size: [item.width, SLAB, item.depth],
        color: colourOf(room.ceiling, '#c9ccc8'), surface: roomGlows(room)
          // The whole ceiling as a LED panel (MS-3): its underside a grid of glowing tiles.
          ? { ...finishOf(room.ceiling), faces: { bottom: { material: 'ceiling-tiles', tint: '#ffffff', emission: GLOW_EMISSION } } }
          : finishOf(room.ceiling),
      } as Entity);
    });
  }
  let count = 0;
  for (const segment of segments) {
    if (segment.kind === 'wall') {
      const [from, to] = trimmed(segment, segments, wall / 2);
      const height = segmentHeight(plan, segment);
      const bottom = segmentBottom(segment);
      const names = [segment.before, segment.after].filter(Boolean).map(room => room!.label);
      // A box of the wall: along it from `a` to `b`, from `low` to `high` (a whole height without ducts).
      const piece = (a: number, b: number, low: number, high: number) => {
        if (b - a < EPS || high - low < EPS) return;
        // Exact centre and length (a rounded centre would make neighbouring runs overlap).
        const middle = (a + b) / 2;
        const position: Vec3 = segment.axis === 'x' ? [middle, (low + high) / 2, segment.line] : [segment.line, (low + high) / 2, middle];
        const size: Vec3 = segment.axis === 'x' ? [b - a, high - low, wall] : [wall, high - low, b - a];
        entities.push({
          id: `plan-wall-${++count}`, label: `Mur · ${names.join(' / ')}`, structure: 'wall', solid: true,
          position, size, color: colourOf(segmentFinish(segment), '#b9b4aa'),
          surface: wallSurface(plan, position, size),
        } as Entity);
      };
      // The ducts that cross it go through holes of their inside (PL-16): the wall stands around them.
      let at = from;
      for (const hole of holesBetween(pierced.ducts, segment.axis, segment.line, from, to, plan.wall, bottom, height)) {
        piece(at, hole.from, bottom, height);
        piece(hole.from, hole.to, bottom, Math.max(bottom, hole.bottom));
        piece(hole.from, hole.to, Math.min(height, Math.max(bottom, hole.top)), height);
        at = Math.max(at, hole.to);
      }
      piece(at, to, bottom, height);
    } else if (hasLintel(plan, segment.door!, doorBase(segment.door!, segments), segmentHeight(plan, segment))) {
      const door = segment.door!;
      const height = segmentHeight(plan, segment);
      const top = doorBase(door, segments) + door.height;
      const middle = (segment.from + segment.to) / 2;
      const y = (top + height) / 2;
      const position: Vec3 = segment.axis === 'x' ? [middle, y, segment.line] : [segment.line, y, middle];
      const length = segment.to - segment.from;
      const size: Vec3 = segment.axis === 'x' ? [length, height - top, wall] : [wall, height - top, length];
      const surface = wallSurface(plan, position, size);
      entities.push(...withDuctHoles({
        id: `plan-lintel-${door.id}`, label: `Linteau · ${[segment.before, segment.after].filter(Boolean).map(room => room!.label).join(' / ')}`, structure: 'lintel', solid: true,
        position, size, color: colourOf(segmentFinish(segment), '#b9b4aa'),
        surface: { ...surface, faces: { ...surface.faces, bottom: finishOf(segmentFinish(segment)) } },
      } as Entity, pierced.ducts, segment.axis, segment.line, wall));
    }
  }
  // Frames round the openings (GR-8): jambs and head in one painted entity.
  for (const frame of doorFrames(plan, segments)) entities.push(frame.entity);
  // Skirting (PL-17, PL-17b): the boards of a room gathered into a few entities (PL-17c).
  entities.push(...skirtingEntities(pierced, segments));
  // Coverings of the foot of the walls (question 3191).
  entities.push(...wallBaseEntities(pierced, segments));
  // Zones of the floors (question 3193).
  entities.push(...floorZoneEntities(plan));
  // Interior walls: one box per side, floor to ceiling, in the walls' finish of their room on every face.
  for (const partition of plan.partitions) {
    const room = partitionRoom(plan, partition);
    const height = roomHeight(plan, room);
    const base = room?.elevation ?? 0;
    partitionPanels(plan, partition, height, segments).forEach(({ box, y0, y1 }, index) => {
      entities.push({
        id: `plan-partition-${partition.id}-${index + 1}`, label: `Mur intérieur · ${room?.label ?? 'hors pièce'}`, structure: 'wall', solid: true,
        position: [box.x + box.width / 2, base + (y0 + y1) / 2, box.z + box.depth / 2], size: [box.width, y1 - y0, box.depth],
        color: colourOf(room?.walls ?? EXTERIOR, '#b9b4aa'), surface: finishOf(room?.walls ?? EXTERIOR),
      } as Entity);
    });
  }
  // A low passage on an outside wall: shut by the kit's robot flap, its front to the room (no
  // mechanism: nothing is behind it).
  for (const door of plan.doors.filter(item => item.kind === 'crawl' && leadsNowhere(plan, item, segments) && !ductThrough(plan, item, segments))) {
    const pieces = segments.filter(item => item.door === door);
    if (!pieces.length) continue;
    const first = pieces[0]!;
    const from = Math.min(...pieces.map(item => item.from));
    const to = Math.max(...pieces.map(item => item.to));
    const middle = (from + to) / 2;
    const thickness = Math.max(0.04, wall * 0.4);
    const look = DOOR_LOOK_SPECS[doorLook(door, true)!];
    entities.push({
      id: `plan-door-${door.id}`, label: nameOf(`${look.label} condamnée · ${doorRooms(plan, door, segments)}`), structure: 'door', solid: true,
      position: first.axis === 'x' ? [middle, round(doorBase(door, segments) + door.height / 2), first.line] : [first.line, round(doorBase(door, segments) + door.height / 2), middle],
      size: first.axis === 'x' ? [to - from, door.height, thickness] : [thickness, door.height, to - from],
      ...looked(look.model, first), color: door.tint ?? kitColors[look.model] ?? '#d8822e',
    } as Entity);
  }
  // Door leaves: one per door, closed in the opening. A door rises (into the lintel and the
  // ceiling); a sliding door slides along the wall. Both open while their signal is on.
  const hasLeaf = hasLeafIn(plan, segments);
  for (const door of plan.doors.filter(hasLeaf)) {
    const pieces = segments.filter(item => item.door === door);
    if (!pieces.length) continue;
    const first = pieces[0]!;
    const from = Math.min(...pieces.map(item => item.from));
    const to = Math.max(...pieces.map(item => item.to));
    const middle = (from + to) / 2;
    const thickness = Math.max(0.04, wall * 0.4);
    const centre = round(doorBase(door, segments) + door.height / 2);
    const position: Vec3 = first.axis === 'x' ? [middle, centre, first.line] : [first.line, centre, middle];
    const size: Vec3 = first.axis === 'x' ? [to - from, door.height, thickness] : [thickness, door.height, to - from];
    const travel: Vec3 = [0, door.height * 0.95, 0];
    const nowhere = leadsNowhere(plan, door, segments);
    const id = doorLook(door, nowhere);
    const look = id ? DOOR_LOOK_SPECS[id] : undefined;
    // A kit look: its model, turned to the room, in its own colour; else a plain panel.
    // AC-5: a leaf may carry its own colour (`tint`), the robot flaps above all.
    const drawn = look ? { ...looked(look.model, first), color: door.tint ?? kitColors[look.model] ?? '#7f8f99' } : { color: door.tint ?? '#7f8f99' };
    const named = look ? ` ${look.label.toLowerCase()}` : '';
    if (nowhere) {
      // Leads nowhere: a shut leaf, no mechanism (nothing opens it, nothing wires to it).
      const side = doorRooms(plan, door, segments);
      entities.push({
        id: `plan-door-${door.id}`, label: nameOf(id === 'bricked' ? `Porte murée · ${side}` : `Porte${named} condamnée · ${side}`), structure: 'door', solid: true,
        position, size, ...drawn,
      } as Entity);
      continue;
    }
    const label = `${door.kind === 'crawl' ? look?.label ?? 'Trappe' : `Porte${named}`} · ${doorRooms(plan, door, segments)}`;
    entities.push(...doorLeaves(door, doorMotion(door, id), first, { position, size, travel }).map((leaf, index) => ({
      id: index ? `plan-leaf-${door.id}` : `plan-door-${door.id}`, label: nameOf(index ? `${label} (2e vantail)` : label), structure: 'door', solid: true,
      position: leaf.position, size: leaf.size, ...drawn, mechanism: leaf.mechanism,
    } as Entity)));
  }
  // Windows (docs/259): one box across the opening, drawn by their own lot. It stops R-01, not the light nor the sight.
  for (const door of plan.doors.filter(isWindow)) {
    const pieces = segments.filter(item => item.door === door);
    const first = pieces[0];
    if (!first) continue;
    const from = Math.min(...pieces.map(item => item.from)), to = Math.max(...pieces.map(item => item.to));
    const centre = round(doorBase(door, segments) + door.height / 2), look = windowLook(door);
    const yaw = looked('', first).yaw;
    entities.push({
      id: `plan-door-${door.id}`, label: nameOf(`Fenêtre · ${doorRooms(plan, door, segments)}`), structure: 'door', solid: true, castShadow: false,
      position: first.axis === 'x' ? [(from + to) / 2, centre, first.line] : [first.line, centre, (from + to) / 2],
      size: first.axis === 'x' ? [to - from, door.height, wall] : [wall, door.height, to - from],
      ...(yaw ? { yaw } : {}), color: door.frame && door.frame !== 'none' ? FRAME_STYLES[door.frame].tint : FRAME_STYLES.dark.tint,
      window: { look, ...(door.tint ? { glass: door.tint } : {}), ...(leadsNowhere(plan, door, segments) ? { view: door.view ?? DEFAULT_VIEW } : {}) },
      ...(hidesBehind(door) ? {} : { mesh: { optics: false } }),
    } as Entity);
  }
  // Pillars: floor to ceiling, in the wall finish (or tint) of their room, in their shape.
  for (const pillar of plan.pillars) {
    const room = roomAt(plan, pillar.x, pillar.z);
    const height = roomHeight(plan, room);
    const shape = PILLAR_LOOKS[pillar.shape ?? 'square'];
    entities.push({
      id: `plan-pillar-${pillar.id}`, label: `Pilier${shape.model ? ` ${shape.label.toLowerCase()}` : ''} · ${room?.label ?? 'hors pièce'}`, structure: 'pillar', solid: true,
      position: [pillar.x, (room?.elevation ?? 0) + height / 2, pillar.z], size: [pillar.size, height, pillar.size],
      color: colourOf(room?.walls ?? EXTERIOR, '#b9b4aa'),
      ...(shape.model ? { model: shape.model } : { surface: finishOf(room?.walls ?? EXTERIOR) }),
    } as Entity);
  }
  // Openings between floors of different heights (PL-10b-3): a sill, and the way up from below.
  for (const climb of doorClimbs(plan, segments)) {
    const { door, base, sill } = climb;
    if (sill) {
      const position: Vec3 = [round(sill.rect.x + sill.rect.width / 2), round((sill.low + base) / 2), round(sill.rect.z + sill.rect.depth / 2)];
      const size: Vec3 = [sill.rect.width, round(base - sill.low), sill.rect.depth];
      const walls = sill.wall ? wallSurface(plan, position, size) : undefined;
      const under = {
        id: `plan-sill-${door.id}`, label: nameOf(`${climb.window ? 'Allège' : 'Seuil'} · ${doorRooms(plan, door, segments)}`), structure: climb.window ? 'wall' : 'floor', solid: true,
        position, size, color: colourOf(sill.wall ? sill.room.walls : sill.room.floor, '#6f7a80'),
        // Under an opening high in a wall, the wall goes on: only its top is the floor of the room behind.
        surface: !walls ? finishOf(sill.room.floor) : climb.window ? walls : { ...walls, faces: { ...walls.faces, top: finishOf(sill.room.floor) } },
      } as Entity;
      const { axis, line } = segments.find(item => item.door === door)!;
      entities.push(...(climb.window ? withDuctHoles(under, pierced.ducts, axis, line, wall) : [under]));
    }
    for (const step of climb.steps) {
      const rise = round(base - step.bottom);
      entities.push({
        id: `plan-step-${door.id}-${step.side + 1}`, label: nameOf(`${step.stairs ? 'Marches' : 'Rampe'} · ${doorRooms(plan, door, segments)} · côté ${step.room.label}`),
        structure: 'floor', solid: false, shape: step.stairs ? 'stairs' : 'ramp', slope: step.slope, color: colourOf(step.room.floor, '#8a9aa3'),
        position: [round(step.rect.x + step.rect.width / 2), round(step.bottom + rise / 2), round(step.rect.z + step.rect.depth / 2)], size: [step.rect.width, rise, step.rect.depth],
      } as Entity);
    }
  }
  for (const door of plan.doors) entities.push(...doorRail(plan, door, segments));
  // Ventilation ducts (PL-10): walls, roof, hatches and the volume that keeps R-01 folded up.
  if (plan.ducts.length) {
    const around = { ...ductSurroundings(plan, segments, tower), roofHoles, ...(below ? { below } : {}) };
    for (const duct of plan.ducts) entities.push(...ductEntities(duct, around));
    // Hidden teleports between ducts (PL-11).
    for (const portal of plan.portals) entities.push(...portalEntities(plan.ducts, portal));
  }
  entities.push(...roomLights(plan));
  // Doors that open as the robot comes: a trigger volume across the opening drives the leaf.
  for (const door of plan.doors.filter(item => hasLeaf(item) && item.auto && !leadsNowhere(plan, item, segments))) {
    const place = doorPlacement(plan, door);
    if (!place) continue;
    const middle = (place.from + place.to) / 2;
    const centre = round(doorBase(door, segments) + door.height / 2);
    const position: Vec3 = place.axis === 'x' ? [middle, centre, place.line] : [place.line, centre, middle];
    const size: Vec3 = place.axis === 'x' ? [door.width, door.height, APPROACH * 2] : [APPROACH * 2, door.height, door.width];
    entities.push({
      id: `plan-zone-${door.id}`, label: nameOf(`Approche · ${doorRooms(plan, door, segments)}`), structure: 'trigger', solid: false,
      position, size, color: '#4cd9ff', mechanism: { type: 'zone' },
    } as Entity);
  }
  return entities;
}

/** How far in front of a self-opening door the robot opens it (m, on each side). */
const APPROACH = 0.9;



/** Emission of a glowing ceiling's tiles (MS-3, « plafond lumineux »). */
export const GLOW_EMISSION = 1.1;

/** Floor area each generated light covers (m²). */
const AREA_PER_LIGHT = 9;
type PlanLampData = FloorPlan['lamps'][number];

/**
 * Why a lamp cannot hang where it is (undefined: it can): out of every room, or over a pillar or
 * an interior wall (its light would be shut in it).
 */
export function lampProblem(plan: FloorPlan, lamp: Pick<PlanLampData, 'x' | 'z'>, segments: readonly Segment[] = planSegments(plan)): string | undefined {
  if (!roomAt(plan, lamp.x, lamp.z)) return 'est hors des pièces.';
  const spot = { x: lamp.x - 0.05, z: lamp.z - 0.05, width: 0.1, depth: 0.1 };
  if (plan.pillars.some(pillar => overlaps(spot, { x: pillar.x - pillar.size / 2, z: pillar.z - pillar.size / 2, width: pillar.size, depth: pillar.size }))) return 'est au-dessus d’un pilier.';
  if (plan.partitions.some(partition => partitionBoxes(plan, partition, segments).some(box => overlaps(spot, box)))) return 'est au-dessus d’un mur intérieur.';
  return undefined;
}

/** The look of a lamp of a room without its own: its light mode's (EX-1), else its theme's. */
const roomLamp = (room: Pick<PlanRoom, 'theme' | 'light'>) => (room.light && ROOM_LIGHT_MODES[room.light].lamp) || themeLamp(room.theme);

/** A lamp of the plan as the editor shows it: generated (`own` absent) or placed (`own`: its id). */
export interface PlanLamp {
  readonly entity: string;
  readonly x: number;
  readonly z: number;
  readonly look: LampLook;
  readonly turn: boolean;
  readonly room: string;
  readonly own?: string;
}

/** Whether a room lights its ceiling with generated lamps: its `fixtures` (MS-3), else `lights`. */
export function roomHasLamps(room: PlanRoom) {
  if (room.light && ROOM_LIGHT_MODES[room.light].dark) return false;
  return room.fixtures ? room.fixtures.kind === 'ceiling' || room.fixtures.kind === 'pendant' : Boolean(room.lights);
}

/** Whether the whole ceiling of a room is its light (MS-3, « plafond lumineux »). */
export function roomGlows(room: Pick<PlanRoom, 'fixtures' | 'light'>) {
  return room.fixtures?.kind === 'glow' && !(room.light && ROOM_LIGHT_MODES[room.light].dark);
}

/** The look of a room's generated lamps: its preset's, else its light mode's or theme's (of the preset's kind). */
export function fixtureLook(room: PlanRoom): LampLook {
  const own = roomLamp(room);
  const kind = room.fixtures?.kind;
  if (room.fixtures?.look) return room.fixtures.look;
  if (kind === 'pendant') return LAMP_LOOK_SPECS[own].pendant ? own : 'cone';
  if (kind === 'ceiling') return LAMP_LOOK_SPECS[own].pendant ? 'ceiling' : own;
  return own;
}

/**
 * The places of a room's generated lamps in one of its rectangles (MS-3): as many as its area over
 * `density` (9 m² by default, 6 at most), in a grid of cells as square as the rectangle allows,
 * one line along its length, or two rows along its long walls; `margin` puts the outer lamps at
 * that distance from the walls (absent: centred in equal cells, as before).
 */
function lampPlaces(item: { x: number; z: number; width: number; depth: number }, fixtures: PlanRoom['fixtures']) {
  const wanted = Math.max(1, Math.min(6, Math.round(item.width * item.depth / (fixtures?.density ?? AREA_PER_LIGHT))));
  const alongX = item.width >= item.depth;
  const layout = fixtures?.layout ?? 'grid';
  let columns: number;
  let rows: number;
  if (layout === 'line') [columns, rows] = alongX ? [wanted, 1] : [1, wanted];
  else if (layout === 'edges') {
    const per = Math.max(1, Math.min(3, Math.round(wanted / 2)));
    [columns, rows] = alongX ? [per, 2] : [2, per];
  } else {
    columns = Math.max(1, Math.min(wanted, Math.round(Math.sqrt(wanted * item.width / item.depth))));
    rows = Math.max(1, Math.min(Math.floor(6 / columns), Math.round(wanted / columns)));
  }
  const at = (from: number, size: number, count: number, index: number) => {
    const margin = fixtures?.margin;
    if (margin === undefined || 2 * margin >= size) return from + size * (index + 0.5) / count;
    return count === 1 ? from + size / 2 : from + margin + (size - 2 * margin) * index / (count - 1);
  };
  // Two rows along the long walls: at the margin from each (0.6 m by default).
  const edge = (from: number, size: number, index: number) => {
    const margin = Math.min(fixtures?.margin ?? 0.6, size / 2 - 0.05);
    return index ? from + size - margin : from + margin;
  };
  const places: [number, number][] = [];
  for (let row = 0; row < rows; row++) for (let column = 0; column < columns; column++) {
    const x = layout === 'edges' && !alongX ? edge(item.x, item.width, column) : at(item.x, item.width, columns, column);
    const z = layout === 'edges' && alongX ? edge(item.z, item.depth, row) : at(item.z, item.depth, rows, row);
    places.push([round(x), round(z)]);
  }
  return { places, alongX };
}

/** Every lamp of the plan: the generated grids of the rooms whose `lights` (or `fixtures`) are on, then the placed ones. */
export function planLamps(input: FloorPlanInput): PlanLamp[] {
  const plan = parsedPlan(input);
  const lamps: PlanLamp[] = [];
  // A pitch dark room (EX-1) gets no lamp of its own grid; lamps placed there by hand stay.
  for (const room of plan.rooms.filter(roomHasLamps)) {
    const look = fixtureLook(room);
    let count = 0;
    for (const item of roomRects(room)) {
      const { places, alongX } = lampPlaces(item, room.fixtures);
      // Long lamps run along the room, or across it (MS-3); without a preset, along X as before.
      const turn = Boolean(LAMP_LOOK_SPECS[look].long) && Boolean(room.fixtures) && alongX === Boolean(room.fixtures?.across);
      for (const [x, z] of places) lamps.push({ entity: `plan-light-${room.id}-${++count}`, look, turn, room: room.id, x, z });
    }
  }
  for (const lamp of plan.lamps) {
    const room = roomAt({ rooms: plan.rooms.filter(item => (item.storey ?? 0) === (lamp.storey ?? 0)) }, lamp.x, lamp.z);
    if (!room) continue;
    lamps.push({ entity: `plan-lamp-${lamp.id}`, x: lamp.x, z: lamp.z, look: lamp.look ?? roomLamp(room), turn: Boolean(lamp.turn), room: room.id, own: lamp.id });
  }
  return lamps;
}

/** Ceiling lights of the plan: the generated ones (about one per 9 m², on a grid in each part) and the placed ones. */
export function roomLights(input: FloorPlanInput): Entity[] {
  const plan = parsedPlan(input);
  const lit = new Set<string>();
  const lamps = planLamps(plan), ranks = new Map<string, number>();
  return lamps.map(lamp => {
    const room = plan.rooms.find(item => item.id === lamp.room)!;
    const theme = THEME_LIGHTS[room.theme ?? 'none'];
    const mode = room.light ? ROOM_LIGHT_MODES[room.light] : undefined;
    const spec = LAMP_LOOK_SPECS[lamp.look];
    const size = (lamp.turn ? [spec.size[2], spec.size[1], spec.size[0]] : [...spec.size]) as Vec3;
    // A hanging lamp of the room's preset hangs `drop` m (MS-3): its box (cord and shade) that
    // tall, its top on the ceiling; a bulb (its own short cord) that far below the ceiling.
    // What the author set on this very lamp (PIECES-22) wins over its room.
    const own = lamp.own ? plan.lamps.find(item => item.id === lamp.own) : undefined;
    const drop = spec.pendant ? (lamp.own ? own?.drop : room.fixtures?.drop) : undefined;
    if (drop !== undefined && lamp.look !== 'bulb') size[1] = drop;
    // A bulb hangs below the ceiling (as it always did); the other lamps touch it.
    const top = roomCeilingY(plan, room);
    const y = (lamp.look === 'bulb' ? top - (drop ?? 0.35) : top - size[1] / 2) - (own?.lower ?? 0);
    // One light per room carries shadows when the level asks for them (budgets per profile).
    const first = !lit.has(room.id);
    lit.add(room.id);
    // FINITION-6: several lamps of one room had the same name, and lists could not tell them apart.
    const rank = (ranks.get(room.id) ?? 0) + 1;
    ranks.set(room.id, rank);
    const named = lamps.some(other => other !== lamp && other.room === room.id) ? `Lumière ${rank}` : 'Lumière';
    return {
      id: lamp.entity, label: `${named} · ${room.label}`, structure: 'light', solid: false, castShadow: false,
      position: [lamp.x, round(y), lamp.z], size, color: own?.color ?? mode?.color ?? theme.color, ...(spec.model ? { model: spec.model } : {}),
      mechanism: { type: 'light', kind: 'point', style: spec.style, intensity: own?.intensity ?? round((mode?.intensity ?? theme.intensity) * (room.lightLevel ?? 1)), range: own?.range ?? theme.range, on: own?.on ?? true, shadows: own?.shadows ?? (Boolean(plan.ambience?.shadows) && first) },
    } as Entity;
  });
}

/**
 * The generated lamps of a room become placed lamps, where they were and as they were (ADR 0085):
 * a lamp of the grid edited by hand (moved, removed, another look) is then one of them.
 * Returns the plan and the placed lamp of each generated one (entity id → lamp id).
 */
export function ownRoomLamps(input: FloorPlanInput, roomId: string): { plan: FloorPlan; owned: Map<string, string> } {
  const plan = parsedPlan(input);
  const owned = new Map<string, string>();
  const room = plan.rooms.find(item => item.id === roomId);
  if (!room || !roomHasLamps(room)) return { plan, owned };
  const lamps = [...plan.lamps];
  for (const lamp of planLamps(plan).filter(item => item.room === roomId && !item.own)) {
    let n = lamps.length + 1;
    while (lamps.some(item => item.id === `lampe-${n}`)) n++;
    lamps.push({ id: `lampe-${n}`, ...(room.storey ? { storey: room.storey } : {}), x: lamp.x, z: lamp.z, ...(room.fixtures?.drop !== undefined ? { drop: room.fixtures.drop } : {}), ...(lamp.look !== roomLamp(room) ? { look: lamp.look } : {}), ...(lamp.turn ? { turn: true } : {}) });
    owned.set(lamp.entity, `lampe-${n}`);
  }
  // The room's preset goes with its grid (MS-3): its lamps are placed ones now.
  return { plan: floorPlanSchema.parse({ ...plan, rooms: plan.rooms.map(item => {
    if (item !== room) return item;
    const next = { ...item, lights: false };
    delete next.fixtures;
    return next;
  }), lamps }), owned };
}

/**
 * Changes one lamp, generated or placed, by its entity id (`plan-light-…` or `plan-lamp-…`):
 * `change` gives the lamp anew, or undefined to remove it. A generated lamp first makes its room's
 * lamps placed ones. Returns the plan and the lamp's entity id after the change.
 */
export function editLamp(input: FloorPlanInput, entity: string, change: (lamp: PlanLampData) => PlanLampData | undefined): { plan: FloorPlan; entity?: string } {
  let plan = parsedPlan(input);
  let id = plan.lamps.find(lamp => `plan-lamp-${lamp.id}` === entity)?.id;
  if (!id) {
    const generated = planLamps(plan).find(lamp => lamp.entity === entity && !lamp.own);
    if (!generated) return { plan };
    const result = ownRoomLamps(plan, generated.room);
    plan = result.plan;
    id = result.owned.get(entity);
  }
  const lamp = plan.lamps.find(item => item.id === id)!;
  const next = change(lamp);
  plan = floorPlanSchema.parse({ ...plan, lamps: next ? plan.lamps.map(item => item === lamp ? next : item) : plan.lamps.filter(item => item !== lamp) });
  return next ? { plan, entity: `plan-lamp-${next.id}` } : { plan };
}

/** Whether an entity is a ceiling lamp of the plan, generated or placed: it is moved, set and removed in the 3D view (PIECES-22). */
export const isPlanLamp = (entity: Pick<Entity, 'id' | 'structure'>) => entity.structure === 'light' && /^plan-(?:light|lamp)-/.test(entity.id);

/**
 * PIECES-22 (greg 2026-12-22: the lights made with a room « ça doit être modifiable et
 * supprimable »): the lamps of the plan changed in the 3D view — removed, moved, turned, their light
 * set — written in the plan, so that they stay so when a room is drawn again. A generated lamp makes
 * its room's lamps placed ones: `renamed` gives their new entity ids. Undefined when none changed.
 */
export function planWithEditedLamps(before: Pick<Room, 'entities' | 'floorPlan'>, after: Pick<Room, 'entities'>): { plan: FloorPlan; renamed: Map<string, string> } | undefined {
  if (!before.floorPlan) return undefined;
  const next = new Map(after.entities.map(entity => [entity.id, entity]));
  const renamed = new Map<string, string>();
  let plan: FloorPlan | undefined;
  for (const was of before.entities) {
    if (!isPlanLamp(was) || was.mechanism?.type !== 'light') continue;
    const now = next.get(was.id);
    if (now === was) continue;
    const light = now?.mechanism?.type === 'light' ? now.mechanism : undefined;
    const old = was.mechanism;
    const [dx, dy, dz] = now ? now.position.map((value, axis) => value - was.position[axis]!) as [number, number, number] : [0, 0, 0];
    const same = (a: number, b: number) => Math.abs(a - b) <= EPS;
    const turned = now !== undefined && !same(was.size[0], was.size[2]) && same(now.size[0], was.size[2]) && same(now.size[2], was.size[0]);
    if (now && !turned && now.size.some((value, axis) => !same(value, was.size[axis]!))) throw new Error('La taille d’une lampe vient de son modèle : choisissez-en un autre dans l’inspecteur.');
    const patch: Partial<PlanLampData> = {
      ...(now && now.color !== was.color ? { color: now.color } : {}),
      ...(light && light.intensity !== old.intensity ? { intensity: light.intensity } : {}),
      ...(light && light.range !== old.range ? { range: light.range } : {}),
      ...(light && light.on !== old.on ? { on: light.on } : {}),
      ...(light && light.shadows !== old.shadows ? { shadows: light.shadows } : {}),
    };
    const moved = !same(dx, 0) || !same(dy, 0) || !same(dz, 0);
    if (now && !moved && !turned && !Object.keys(patch).length) continue;
    plan ??= floorPlanSchema.parse(before.floorPlan);
    if (!renamed.has(was.id)) {
      const generated = planLamps(plan).find(lamp => lamp.entity === was.id && !lamp.own);
      if (generated) {
        const made = ownRoomLamps(plan, generated.room);
        plan = made.plan;
        for (const [entity, id] of made.owned) renamed.set(entity, `plan-lamp-${id}`);
      }
    }
    plan = editLamp(plan, renamed.get(was.id) ?? was.id, lamp => {
      if (!now) return undefined;
      const lower = Math.min(10, Math.max(0, round((lamp.lower ?? 0) - dy)));
      const changed: PlanLampData = { ...lamp, ...patch, x: round(lamp.x + dx), z: round(lamp.z + dz), lower, ...(turned ? { turn: !lamp.turn } : {}) };
      if (!lower) delete changed.lower;
      if (!changed.turn) delete changed.turn;
      return changed;
    }).plan;
  }
  return plan && { plan, renamed };
}

/** Every lamp of a room in one look, or in its style's (its generated lamps become placed ones). */
export function roomLampLook(input: FloorPlanInput, roomId: string, look: LampLook | undefined): FloorPlan {
  const { plan } = ownRoomLamps(input, roomId);
  return floorPlanSchema.parse({ ...plan, lamps: plan.lamps.map(lamp => {
    if (roomAt(plan, lamp.x, lamp.z)?.id !== roomId) return lamp;
    const next: typeof lamp = { ...lamp, look };
    if (!look) delete next.look;
    return next;
  }) });
}

/** Wires of the generated structure: each self-opening door obeys its approach volume. */
export function floorPlanLinks(input: FloorPlanInput): { from: string; to: string }[] {
  const plan = parsedPlan(input);
  // Closets under stairs (greg 2026-12-11, answer 284): each low door obeys its approach volume.
  if (storeyCount(plan) > 1) return [...Array.from({ length: storeyCount(plan) }, (_, storey) => floorPlanLinks({ ...storeyPlan(plan, storey), stairs: [] })).flat(), ...closetLinks(plan)];
  const segments = planSegments(plan);
  const hasLeaf = hasLeafIn(plan, segments);
  const doors = plan.doors.filter(door => hasLeaf(door) && door.auto && doorPlacement(plan, door) && !leadsNowhere(plan, door, segments))
    .map(door => ({ from: `plan-zone-${door.id}`, to: `plan-door-${door.id}` }));
  // AC-1: the second leaf of a double door follows the first (its zone, a wire or a reaction).
  const leaves = plan.doors.filter(door => hasLeaf(door) && doorPlacement(plan, door) && !leadsNowhere(plan, door, segments) && isDouble(door))
    .map(door => ({ from: `plan-door-${door.id}`, to: `plan-leaf-${door.id}` }));
  // Self-opening hatches (lot CD-3); an end joined to another duct has no hatch.
  const hatches = autoHatchLinks(plan.ducts.map(duct => ({ ...duct, hatch: duct.hatch?.map((on, end) => on && !junctionAt(duct, end as 0 | 1, plan.ducts)) as [boolean, boolean] | undefined })));
  const keyed = keyHatchLinks(plan.ducts.map(duct => ({ ...duct, hatch: duct.hatch?.map((on, end) => on && !junctionAt(duct, end as 0 | 1, plan.ducts)) as [boolean, boolean] | undefined })));
  return [...doors, ...leaves, ...hatches, ...keyed, ...gateLinks(plan.ducts), ...trapGrateLinks(plan.ducts)];
}

/** Whether R-01 (a disc of `margin` m) would stand in a pillar or an interior wall at (x, z). */
export function blockedAt(plan: FloorPlan, x: number, z: number, margin = 0.3) {
  const spot = { x: x - margin, z: z - margin, width: 2 * margin, depth: 2 * margin };
  return plan.pillars.some(pillar => overlaps(spot, { x: pillar.x - pillar.size / 2, z: pillar.z - pillar.size / 2, width: pillar.size, depth: pillar.size })) ||
    plan.partitions.some(partition => partitionBoxes(plan, partition).some(box => overlaps(spot, box)));
}

/** Where R-01 starts: the middle of the first room, or the free spot of that room nearest to it. */
function startOf(plan: FloorPlan): Vec3 {
  const room = plan.rooms[0]!;
  const [cx, cz] = [room.x + room.width / 2, room.z + room.depth / 2];
  let best: [number, number] = [cx, cz];
  if (blockedAt(plan, cx, cz)) {
    let distance = Infinity;
    for (const item of roomRects(room)) {
      for (let x = item.x + 0.5; x < item.x + item.width - 0.4; x += 0.25) for (let z = item.z + 0.5; z < item.z + item.depth - 0.4; z += 0.25) {
        const away = Math.hypot(x - cx, z - cz);
        if (away < distance && roomAt(plan, x, z) === room && !blockedAt(plan, x, z)) [best, distance] = [[x, z], away];
      }
    }
  }
  return [round(best[0]), roomFloorY(room), round(best[1])];
}

/** Ambience level of a plan that sets none: the standard light. */
const PLAN_LEVEL = 0.9;

/**
 * The light of a plan at an ambience level (ADR 0137): the level scales the standard light as a
 * whole, ambience and fill suns together, since the suns carry the ambience of a room whose lamps
 * are traces. An existing light keeps its colours, its sun and its other settings.
 */
export function planLighting(level: number, light: Room['lighting'] = STANDARD_LIGHTING): Room['lighting'] {
  const scale = level / PLAN_LEVEL;
  const fill = light.fill ?? STANDARD_LIGHTING.fill;
  return {
    ...light, ambient: Math.min(4, round(STANDARD_LIGHTING.ambient * scale)),
    fill: { ...fill, intensity: Math.min(2, round(STANDARD_LIGHTING.fill.intensity * scale)) },
  };
}

/**
 * Keeps the reader of a hatch opened by an object (lot CD-4) only while its key or floppy is an
 * object of the room that no other socket takes: a room may hold one socket per object.
 */
function readerFor(content: readonly Entity[]) {
  const items = new Set(content.filter(entity => entity.mechanism?.type === 'item').map(entity => entity.id));
  const taken = new Set(content.flatMap(entity => (entity.mechanism?.type === 'socket' ? [entity.mechanism.item] : [])));
  return (entity: Entity) => {
    if (!isHatchReader(entity.id) || entity.mechanism?.type !== 'socket') return true;
    const item = entity.mechanism.item;
    if (!items.has(item) || taken.has(item)) return false;
    taken.add(item);
    return true;
  };
}

/**
 * The readers of hatches opened by an object (lot CD-4) that the content of a room makes possible,
 * with their wires: for a room built in code (demo maps), whose objects come after its plan.
 */
export function hatchReaders(input: FloorPlanInput, content: readonly Entity[]): { entities: Entity[]; links: { from: string; to: string }[] } {
  const plan = parsedPlan(input);
  const entities = floorPlanEntities(plan).filter(entity => isHatchReader(entity.id)).filter(readerFor(content));
  const ids = new Set(entities.map(entity => entity.id));
  return { entities, links: floorPlanLinks(plan).filter(link => ids.has(link.from)) };
}

/** The floors of a storey's rooms, for the tubes of its ducts. */
const floorsOf = (own: FloorPlan) => (x: number, z: number) => roomFloorY(roomAt(own, x, z));

/** A new room document built from a plan, with the standard light (no sun, fill suns, ADR 0137). */
export function floorPlanRoom(input: FloorPlanInput, id: string, title: string): Room {
  const plan = parsedPlan(input);
  const problems = checkFloorPlan(plan);
  if (problems.length) throw new Error(problems.join(' '));
  // A new room has no object yet: the readers of hatches opened by an object (CD-4) wait for one.
  const entities = floorPlanEntities(plan).filter(entity => !isHatchReader(entity.id));
  const ids = new Set(entities.map(entity => entity.id));
  const tubes = withDuctTubes(undefined, plan, floorsOf);
  return currentRoomSchema.parse({
    schemaVersion: ROOM_SCHEMA_VERSION, id, title, spawn: startOf(storeyPlan(plan, 0)),
    lighting: planLighting(plan.ambience?.level ?? PLAN_LEVEL),
    entities, links: floorPlanLinks(plan).filter(link => ids.has(link.from) && ids.has(link.to)), ...(tubes ? { routes: tubes } : {}), floorPlan: plan,
  });
}

/** What the author sets on an object of the plan and the plan knows nothing of: its sounds, its particles. */
const AUTHOR_FIELDS = ['soundCues', 'soundGain', 'soundReach', 'soundTransmission', 'soundPurpose', 'soundDecor', 'soundLoop', 'soundEvents', 'particles'] as const;

/** `entity` with what the author set on `before` (the same object of the plan, redrawn). */
function withAuthorOf(entity: Entity, before: Entity): Entity {
  const kept = AUTHOR_FIELDS.filter(field => before[field] !== undefined);
  return kept.length ? { ...entity, ...Object.fromEntries(kept.map(field => [field, before[field]])) } : entity;
}

/** A wall numbered in the order of the plan: another room drawn gives its number to another wall. */
export const isNumberedWall = (id: string) => /^plan-wall-\d+(?:-e\d+)?$/.test(id);

/**
 * Rebuilds the structure of a room from a plan: entities marked `structure` are replaced, every
 * other entity, link and setting stays. R-01 moves to the first room if its start is now outside.
 */
export function applyFloorPlan(room: Room, input: FloorPlanInput): Room {
  return currentRoomSchema.parse(rebuiltByPlan(room, input));
}

/**
 * The routes after the plan changed from `before` to `after` (lot MURET-1): a low wall standing in a
 * room that was moved goes with it, as its interior walls do. The other routes stay where they are.
 */
function routesAfter(routes: Room['routes'], before: FloorPlan | undefined, after: FloorPlan): Room['routes'] {
  if (!before || !routes?.some(route => route.kind === 'low-wall')) return routes;
  const moves = new Map(after.rooms.flatMap(room => {
    const old = before.rooms.find(item => item.id === room.id);
    const moved = old && old.width === room.width && old.depth === room.depth && (old.storey ?? 0) === (room.storey ?? 0) && (old.x !== room.x || old.z !== room.z);
    return moved ? [[room.id, [room.x - old.x, room.z - old.z] as const] as const] : [];
  }));
  if (!moves.size) return routes;
  return routes.map(route => {
    if (route.kind !== 'low-wall') return route;
    const points = route.points as readonly (readonly number[])[];
    const homes = new Set(points.map(([x, y, z]) => roomAtPoint(before, x!, y!, z!)?.id));
    const move = homes.size === 1 ? moves.get([...homes][0] ?? '') : undefined;
    return move ? { ...route, points: points.map(([x, y, z, ...face]) => [round(x! + move[0]), y, round(z! + move[1]), ...face]) } as typeof route : route;
  });
}

/**
 * The same room, not yet checked: a reaction may still name a door the plan took away. For the
 * tools of the Lab, whose `commitPlan` says so and checks the room (LIENS-16, docs/140).
 */
export function rebuiltByPlan(room: Room, input: FloorPlanInput): Room {
  const asked = parsedPlan(input);
  // A stairwell follows its opening moved (docs/252).
  const plan = settledCores(fittedStairs(room.floorPlan ? withStepsOnlyAsked(parsedPlan(room.floorPlan), asked) : asked, room.floorPlan), room.floorPlan);
  const problems = checkFloorPlan(plan);
  if (problems.length) throw new Error(problems.join(' '));
  const previous = new Map(room.entities.map(entity => [entity.id, entity]));
  // A name the plan gave follows it (a room renamed, a lamp added); one the author wrote stays.
  let given: ReadonlyMap<string, Entity> | undefined;
  const drawn = (id: string) => (given ??= new Map(room.floorPlan ? floorPlanEntities(room.floorPlan).map(entity => [entity.id, entity]) : [])).get(id);
  const givenName = (id: string) => drawn(id)?.label;
  // A side opened in a duct (level 3 looks out of one) stays open while the plan draws that part the same.
  const opened = (entity: Entity, before: Entity): Entity => {
    if (!entity.colliders || !before.colliders || before.colliders.length === entity.colliders.length) return entity;
    const old = drawn(entity.id);
    const shape = (item: Entity) => JSON.stringify([item.position, item.size, item.colliders]);
    return old && shape(old) === shape(entity) ? { ...entity, colliders: before.colliders } : entity;
  };
  // A door leaf keeps what the author set on it (its signal settings), the plan gives its place.
  const structure = floorPlanEntities(plan).map(generated => {
    const before = previous.get(generated.id);
    // Its sounds too (atelier Sons, docs/76): a door of the plan keeps its sound, reach and transmission.
    const entity = before ? opened(withAuthorOf(generated, before), before) : generated;
    // A floor of the plan keeps its physical material (v60): its id is the room's, whatever the plan redraws.
    if (entity.structure === 'floor' && before?.structure === 'floor' && before.physics) return { ...entity, physics: before.physics } as Entity;
    if (!entity.mechanism || before?.mechanism?.type !== entity.mechanism.type) return entity;
    if (entity.mechanism.type === 'conveyor' && before.mechanism?.type === 'conveyor' && isDuctBelt(entity)) {
      const conveyor = (item: Entity | undefined) => (item?.mechanism?.type === 'conveyor' ? item.mechanism : undefined);
      const label = ductBeltLabel(before.label, givenName(entity.id));
      return {
        ...entity, label: label === givenName(entity.id) ? entity.label : label,
        mechanism: ductBeltRun(entity.mechanism, before.mechanism, conveyor(drawn(entity.id)), entity.mechanism.lead ? conveyor(previous.get(entity.mechanism.lead)) : undefined),
      };
    }
    const mechanism: Record<string, unknown> = { ...before.mechanism, ...entity.mechanism };
    // AC-1: how a leaf opens is the plan's (a door made to rise again loses its hinges).
    if (entity.mechanism.type === 'door' && !entity.mechanism.swing) delete mechanism.swing;
    const label = before.label !== entity.label && before.label === givenName(entity.id) ? entity.label : before.label;
    return { ...entity, label, mechanism } as Entity;
  }).filter(readerFor(room.entities.filter(entity => !entity.structure)));
  const ids = new Set([...structure.map(entity => entity.id), ...room.entities.filter(entity => !entity.structure).map(entity => entity.id)]);
  // Content resting on a floor (or hanging from a wall) that the new plan removes is set free.
  // Content on the floor of a room whose floor goes up or down (PL-10b-3) goes with it.
  const before = room.floorPlan ? parsedPlan(room.floorPlan) : undefined;
  // Everything in a room set higher or lower (PIECES-23: `elevation`, another storey, a storey under it
  // that grows) goes with it; only what stands on the floor follows a raised floor.
  const placeOf = (whole: FloorPlan, item: PlanRoom) => round(storeyElevation(whole, item.storey ?? 0) + (item.elevation ?? 0));
  const homeOf = (x: number, y: number, z: number) => {
    const from = before && roomAtPoint(before, x, y, z);
    const to = from && plan.rooms.find(item => item.id === from.id);
    return to && roomRects(to).some(item => contains(item, x, z)) ? { from, to, moved: round(placeOf(plan, to) - placeOf(before, from)) } : undefined;
  };
  const shift = (x: number, y: number, z: number) => {
    const home = homeOf(x, y, z);
    if (home) return home.moved + roomRaise(home.to) - roomRaise(home.from);
    return storeyCount(plan) > 1 ? 0 : roomRaise(roomAt(plan, x, z)) - (before ? roomRaise(roomAt(before, x, z)) : 0);
  };
  // What hangs on a wall of the plan stays on that wall, whatever number the new plan gives it.
  const walls = structure.filter(entity => isNumberedWall(entity.id));
  const onItsWall = (entity: Entity, wall: Entity): Entity => {
    const [x, y, z] = entity.position;
    const along = wall.size[0] >= wall.size[2] ? 0 : 2;
    const across = along === 0 ? 2 : 0;
    const home = homeOf(x, y, z);
    const place: Vec3 = [x, y, z];
    if (home) {
      const olds = roomRects(home.from);
      const index = olds.findIndex(rect => contains(rect, x, z));
      const old = olds[index];
      const now = roomRects(home.to)[index];
      place[1] = round(y + home.moved + roomRaise(home.to) - roomRaise(home.from));
      if (old && now) {
        const span = (rect: Rect, axis: 0 | 2) => (axis === 0 ? [rect.x, rect.x + rect.width] as const : [rect.z, rect.z + rect.depth] as const);
        const [low, high] = span(old, across);
        const side = Math.abs(wall.position[across] - low) <= Math.abs(wall.position[across] - high) ? 0 : 1;
        place[across] = round(place[across] + span(now, across)[side] - span(old, across)[side]);
        // A room moved as it is takes the object along; one made longer leaves it where it is.
        const [from, to] = [span(old, along), span(now, along)];
        if (Math.abs(to[1] - to[0] - from[1] + from[0]) < EPS) place[along] = round(place[along] + to[0] - from[0]);
      }
    }
    const gap = Math.abs(entity.position[across] - wall.position[across]);
    const holds = (item: Entity) => (item.size[0] >= item.size[2] ? 0 : 2) === along
      && Math.abs(Math.abs(place[across] - item.position[across]) - gap) < 0.02
      && Math.abs(place[along] - item.position[along]) <= item.size[along] / 2 + EPS
      && Math.abs(place[1] - item.position[1]) <= item.size[1] / 2 + EPS;
    const found = walls.find(holds);
    if (found) return { ...entity, parent: found.id, position: place };
    // Its wall went somewhere else under the same number and between the same rooms: it follows it.
    const same = walls.find(item => item.id === wall.id && item.label === wall.label && (item.size[0] >= item.size[2] ? 0 : 2) === along);
    if (same) return { ...entity, position: entity.position.map((value, k) => round(value + same.position[k]! - wall.position[k]!)) as unknown as Vec3 };
    const free = { ...entity };
    delete free.parent;
    return free;
  };
  const kept = room.entities.filter(entity => !entity.structure).map(entity => {
    const [x, y, z] = standsAt(entity);
    const wall = entity.parent && isNumberedWall(entity.parent) ? previous.get(entity.parent) : undefined;
    if (wall?.structure === 'wall') return onItsWall(entity, wall);
    const home = entity.parent ? undefined : homeOf(x, y, z);
    const floor = home ? placeOf(before!, home.from) + roomRaise(home.from) : roomFloorY(before && roomAt(before, x, z));
    const resting = y - entity.size[1] / 2 <= floor + 0.05;
    // (Under a room set in the air, an object on the ground is not in it.)
    const inside = home !== undefined && y >= placeOf(before!, home.from) - 0.2;
    const lift = entity.parent || (home && !inside) ? 0 : resting ? shift(x, y, z) : home?.moved ?? 0;
    const moved = Math.abs(lift) > EPS ? { ...entity, position: [entity.position[0], round(entity.position[1] + lift), entity.position[2]] as Vec3 } : entity;
    if (!moved.parent || ids.has(moved.parent)) return moved;
    const free = { ...moved };
    delete free.parent;
    return free;
  });
  const inside = roomAt(plan, room.spawn[0], room.spawn[2]) && !blockedAt(plan, room.spawn[0], room.spawn[2], 0.2);
  const spawn: Vec3 = inside ? [room.spawn[0], round(room.spawn[1] + shift(room.spawn[0], room.spawn[1], room.spawn[2])), room.spawn[2]] : startOf(plan);
  // Wires to a door that the plan no longer has (now a passage, or removed) go with it; the
  // approach wires are rebuilt, except for a door the author drives with a signal of their own.
  // A door that now leads nowhere has no mechanism: what was wired to it goes too.
  const shut = new Set(structure.filter(entity => entity.structure === 'door' && !entity.mechanism).map(entity => entity.id));
  const authored = room.links.filter(link => ids.has(link.from) && ids.has(link.to) && !shut.has(link.to) && !shut.has(link.from) && !link.from.startsWith('plan-zone-') && !/^plan-duct-.+-(?:approach-\d+|gatezone-\d+|reader-\d+|opening-\d+-(?:sensor|timer))$/.test(link.from) && !(link.from.startsWith('plan-stairs-') && link.from.endsWith('-placard-zone')));
  const driven = new Set(authored.map(link => link.to));
  const approach = floorPlanLinks(plan).filter(link => !driven.has(link.to) && ids.has(link.from) && ids.has(link.to));
  const used = new Set(approach.map(link => link.from));
  // A duct's volume (PL-10) is kept for its rule, wired or not.
  const ducted = (entity: Entity) => (entity.mechanism?.type === 'zone' && entity.mechanism.duct === true) || entity.mechanism?.type === 'teleport';
  const entities = [...structure.filter(entity => entity.structure !== 'trigger' || used.has(entity.id) || ducted(entity) || isHatchReader(entity.id) || isGateZone(entity.id)), ...kept];
  // The room keeps its light: its ambience is set in the tree's « Lumière globale » (réponse 178).
  const routes = withDuctTubes(routesAfter(room.routes, before, plan), plan, floorsOf);
  return { ...room, spawn, entities, links: [...authored, ...approach.map(link => ({ input: 'in', ...link }))], ...(routes ? { routes } : {}), floorPlan: plan };
}

/**
 * What a structure entity may not do in the 3D editor: move, resize, turn or disappear. Returns
 * the reason when `after` changes the structure of `before` (the plan is where walls change).
 */
export function structureChange(before: Room, after: Room, unlocked: ReadonlySet<string> = new Set()): string | undefined {
  const next = new Map(after.entities.map(entity => [entity.id, entity]));
  for (const entity of before.entities) {
    // Unlocked in the scene tree (its crossed arrows): the author edits it by hand.
    if (!entity.structure || unlocked.has(entity.id)) continue;
    const now = next.get(entity.id);
    // LIENS-7: the approach volume of a door the author now commands leaves with its wire.
    if (!now && entity.structure === 'trigger' && after.floorPlan?.doors.some(door => `plan-zone-${door.id}` === entity.id && !door.auto)) continue;
    const moved = !now || now.structure !== entity.structure || now.position.some((value, axis) => Math.abs(value - entity.position[axis]!) > EPS) ||
      now.size.some((value, axis) => Math.abs(value - entity.size[axis]!) > EPS) || (now.yaw ?? 0) !== (entity.yaw ?? 0) ||
      JSON.stringify(now.tilt ?? null) !== JSON.stringify(entity.tilt ?? null);
    if (moved) return `« ${entity.label} » suit sa pièce : dans l’inspecteur, « Modifier dans l’outil » la règle dans la vue.`;
  }
  return undefined;
}

const finish = (material: string, tint?: string): Finish => ({ material, ...(tint ? { tint } : {}) }) as Finish;

/** One room of `width` × `depth` metres (any size the schema allows), centred on the origin. */
export function singleRoomPlan(width = 6, depth = 5, height = 2.6): FloorPlan {
  return floorPlanSchema.parse({
    version: 1, height, wall: 0.15, doors: [],
    rooms: [{ id: 'piece-1', label: 'Pièce', x: round(-width / 2), z: round(-depth / 2), width, depth,
      floor: finish('concrete', '#7d8589'), ceiling: finish('ceiling-tiles'), walls: finish('plaster', '#d9d4ca') }],
  });
}

/**
 * « Étage de bureau » : a 2 m corridor between four offices to the north and a meeting room, a
 * break room and a storeroom to the south, 16 × 10 m, every room opening on the corridor.
 */
export function officeFloorPlan(): FloorPlan {
  const office = (n: number, x: number) => ({
    id: `bureau-${n}`, label: `Bureau ${n}`, x, z: -5, width: 4, depth: 4,
    floor: finish('carpet', '#a9b6c6'), ceiling: finish('ceiling-tiles'), walls: finish('plaster', '#e1ddd3'),
  });
  return floorPlanSchema.parse({
    version: 1, height: 2.6, wall: 0.15,
    rooms: [
      { id: 'couloir', label: 'Couloir', x: -8, z: -1, width: 16, depth: 2, floor: finish('tiles', '#c9c4b8'), ceiling: finish('ceiling-tiles'), walls: finish('wallpaper', '#cfd6d2') },
      office(1, -8), office(2, -4), office(3, 0), office(4, 4),
      { id: 'reunion', label: 'Salle de réunion', x: -8, z: 1, width: 8, depth: 4, floor: finish('wood'), ceiling: finish('ceiling-tiles'), walls: finish('plaster', '#d7dde3') },
      { id: 'pause', label: 'Salle de pause', x: 0, z: 1, width: 4, depth: 4, floor: finish('checker'), ceiling: finish('ceiling-tiles'), walls: finish('painted', '#d8e4d0') },
      { id: 'reserve', label: 'Réserve', x: 4, z: 1, width: 4, depth: 4, floor: finish('concrete'), ceiling: finish('panels'), walls: finish('brick') },
    ],
    doors: [
      { id: 'porte-bureau-1', x: -6, z: -1 }, { id: 'porte-bureau-2', x: -2, z: -1 },
      { id: 'porte-bureau-3', x: 2, z: -1 }, { id: 'porte-bureau-4', x: 6, z: -1 },
      { id: 'porte-reunion', x: -4, z: 1 }, { id: 'porte-pause', x: 2, z: 1 }, { id: 'porte-reserve', x: 6, z: 1 },
    ],
  });
}



/** Applies a style preset to a room of the plan (its finishes, and the theme it came from). */
export function applyRoomTheme(input: FloorPlanInput, roomId: string, theme: RoomTheme): FloorPlan {
  const plan = parsedPlan(input);
  const preset = ROOM_THEMES[theme];
  return floorPlanSchema.parse({ ...plan, rooms: plan.rooms.map(room => room.id === roomId
    ? { ...room, theme, floor: preset.floor, ceiling: preset.ceiling, walls: preset.walls } : room) });
}



/**
 * A straight wall of the plan as the author sees it: every piece of wall and opening on one line
 * that touch each other, from one end to the other. Moving it moves all of them.
 */
export interface WallRun {
  readonly axis: 'x' | 'z';
  readonly line: number;
  readonly from: number;
  readonly to: number;
}

/** The straight walls of the plan (contiguous pieces on the same line). */
export function wallRuns(input: FloorPlanInput): WallRun[] {
  const segments = planSegments(parsedPlan(input));
  const runs: WallRun[] = [];
  for (const segment of [...segments].sort((a, b) => a.axis.localeCompare(b.axis) || a.line - b.line || a.from - b.from)) {
    const last = runs.at(-1);
    if (last && last.axis === segment.axis && Math.abs(last.line - segment.line) < EPS && segment.from <= last.to + EPS) {
      runs[runs.length - 1] = { ...last, to: Math.max(last.to, segment.to) };
    } else runs.push({ axis: segment.axis, line: segment.line, from: segment.from, to: segment.to });
  }
  return runs;
}

/** The wall under a point of the ground (within `reach` metres of its line), if any. */
export function wallAt(input: FloorPlanInput, x: number, z: number, reach = 0.25) {
  let best: { run: WallRun; distance: number } | undefined;
  for (const run of wallRuns(input)) {
    const across = run.axis === 'x' ? z : x;
    const along = run.axis === 'x' ? x : z;
    const distance = Math.abs(across - run.line);
    if (distance <= reach && along >= run.from - EPS && along <= run.to + EPS && (!best || distance < best.distance)) best = { run, distance };
  }
  return best?.run;
}

/**
 * Moves a straight wall to another line: the ground it sweeps passes from the room it moves
 * towards to the room it leaves (or is added and removed at the outside), so both sides grow or
 * shrink together, whatever their shape. Its openings move with it. Refused (Error) when a room
 * would get narrower than 1 m or vanish.
 */
export function moveWall(input: FloorPlanInput, run: WallRun, line: number): FloorPlan {
  const plan = parsedPlan(input);
  if (Math.abs(line - run.line) < EPS) return plan;
  const forward = line > run.line;
  const gains = new Map<string, Rect[]>();
  const losses = new Map<string, Rect[]>();
  const add = (map: Map<string, Rect[]>, id: string, item: Rect) => map.set(id, [...(map.get(id) ?? []), item]);
  for (const segment of planSegments(plan)) {
    if (segment.axis !== run.axis || Math.abs(segment.line - run.line) > EPS || segment.from < run.from - EPS || segment.to > run.to + EPS) continue;
    const [low, high] = forward ? [run.line, line] : [line, run.line];
    const swept: Rect = run.axis === 'x'
      ? { x: segment.from, z: low, width: segment.to - segment.from, depth: high - low }
      : { x: low, z: segment.from, width: high - low, depth: segment.to - segment.from };
    // Moving forward (+X or +Z), the wall leaves the room before it and enters the one after.
    const [grows, shrinks] = forward ? [segment.before, segment.after] : [segment.after, segment.before];
    if (grows) add(gains, grows.id, swept);
    if (shrinks) add(losses, shrinks.id, swept);
  }
  const rooms = plan.rooms.map(room => {
    const gained = gains.get(room.id) ?? [];
    const lost = losses.get(room.id) ?? [];
    if (!gained.length && !lost.length) return room;
    return withRects(room, [...subtractAll(roomRects(room), lost), ...gained]);
  });
  const doors = plan.doors.map(door => {
    const across = run.axis === 'x' ? door.z : door.x;
    const along = run.axis === 'x' ? door.x : door.z;
    if (Math.abs(across - run.line) > ON_WALL || along < run.from - EPS || along > run.to + EPS) return door;
    return run.axis === 'x' ? { ...door, z: round(line) } : { ...door, x: round(line) };
  });
  return floorPlanSchema.parse({ ...plan, rooms, doors });
}

/** Moves a room and all its parts: the openings on its walls move with it (they stay on their walls). */
export function moveRoom(input: FloorPlanInput, roomId: string, x: number, z: number): FloorPlan {
  const plan = parsedPlan(input);
  const room = plan.rooms.find(item => item.id === roomId);
  if (!room) return plan;
  const dx = x - room.x;
  const dz = z - room.z;
  const onEdge = (door: PlanDoor) => roomRects(room).some(item => {
    const near = (a: number, b: number) => Math.abs(a - b) <= ON_WALL;
    const alongX = door.x >= item.x - EPS && door.x <= item.x + item.width + EPS;
    const alongZ = door.z >= item.z - EPS && door.z <= item.z + item.depth + EPS;
    return ((near(door.z, item.z) || near(door.z, item.z + item.depth)) && alongX) || ((near(door.x, item.x) || near(door.x, item.x + item.width)) && alongZ);
  });
  const shift = (item: Rect) => ({ ...item, x: round(item.x + dx), z: round(item.z + dz) });
  return floorPlanSchema.parse({
    ...plan,
    rooms: plan.rooms.map(item => item.id === roomId ? { ...item, x: round(x), z: round(z), ...(item.parts ? { parts: item.parts.map(shift) } : {}), ...(item.ziaZones ? { ziaZones: item.ziaZones.map(zone => ({ ...zone, ...shift(zone) })) } : {}) } : item),
    doors: plan.doors.map(door => onEdge(door) ? { ...door, x: round(door.x + dx), z: round(door.z + dz) } : door),
    // Its pillars and interior walls go with it.
    pillars: plan.pillars.map(pillar => roomAt(plan, pillar.x, pillar.z) === room ? { ...pillar, x: round(pillar.x + dx), z: round(pillar.z + dz) } : pillar),
    partitions: plan.partitions.map(partition => partitionRoom(plan, partition) === room ? shiftPartition(partition, dx, dz) : partition),
    lamps: plan.lamps.map(lamp => roomAt(plan, lamp.x, lamp.z) === room ? { ...lamp, x: round(lamp.x + dx), z: round(lamp.z + dz) } : lamp),
  });
}

const shiftPartition = (partition: PlanPartition, dx: number, dz: number): PlanPartition =>
  ({ ...partition, points: partition.points.map(([x, z]) => [round(x + dx), round(z + dz)] as [number, number]) });

/** Moves an interior wall by (dx, dz) (the plan check says whether it still stands in its room). */
export function movePartition(input: FloorPlanInput, partitionId: string, dx: number, dz: number): FloorPlan {
  const plan = parsedPlan(input);
  return floorPlanSchema.parse({ ...plan, partitions: plan.partitions.map(item => item.id === partitionId ? shiftPartition(item, dx, dz) : item) });
}

/** Moves a pillar to (x, z) (the plan check says whether it still stands inside a room). */
export function movePillar(input: FloorPlanInput, pillarId: string, x: number, z: number): FloorPlan {
  const plan = parsedPlan(input);
  return floorPlanSchema.parse({ ...plan, pillars: plan.pillars.map(pillar => pillar.id === pillarId ? { ...pillar, x: round(x), z: round(z) } : pillar) });
}

/** Slides an opening along its wall to `along` (clamped to the wall), keeping it on the wall. */
export function slideOpening(input: FloorPlanInput, doorId: string, along: number): FloorPlan {
  const plan = parsedPlan(input);
  const door = plan.doors.find(item => item.id === doorId);
  const at = door && doorPlacement(plan, door);
  if (!door || !at) return plan;
  const run = wallRuns(plan).find(item => item.axis === at.axis && Math.abs(item.line - at.line) < EPS && item.from <= at.from + door.width / 2 + EPS && item.to >= at.to - door.width / 2 - EPS);
  const low = (run?.from ?? at.from) + door.width / 2;
  const high = (run?.to ?? at.to) - door.width / 2;
  const value = round(Math.min(high, Math.max(low, along)));
  return floorPlanSchema.parse({ ...plan, doors: plan.doors.map(item => item.id === doorId
    ? at.axis === 'x' ? { ...item, x: value, z: round(at.line) } : { ...item, z: value, x: round(at.line) } : item) });
}

/**
 * Lot AC-2 (docs/93): the doors of the plan whose leaf was moved in the 3D view (or on the plan of
 * « Construire »), slid along their wall by as much as the leaf moved; undefined when none moved.
 * A move across the wall is ignored: the door stays in its wall (the plan moves it to another one).
 */
export function planWithMovedDoors(before: Pick<Room, 'entities' | 'floorPlan'>, after: Pick<Room, 'entities'>): FloorPlan | undefined {
  if (!before.floorPlan) return undefined;
  let plan = floorPlanSchema.parse(before.floorPlan);
  const old = new Map(before.entities.map(entity => [entity.id, entity]));
  let moved = false;
  const done = new Set<string>();
  for (const entity of after.entities) {
    // The low door of a closet under stairs (docs/255): in the wall of the closet nearest to where it was put.
    const under = closetDoorOf(entity);
    const put = under && old.get(entity.id);
    if (put && (Math.abs(entity.position[0] - put.position[0]) > EPS || Math.abs(entity.position[2] - put.position[2]) > EPS)) {
      const stairs = plan.stairs.find(item => item.id === under);
      if (!stairs) continue;
      const rooms = plan.rooms.filter(room => (room.storey ?? 0) === (stairs.storey ?? 0));
      const closetDoor = closetDoorTo(stairs, rooms, stairsShape(plan, stairs), entity.position[0], entity.position[2]);
      plan = { ...plan, stairs: plan.stairs.map(item => (item === stairs ? { ...item, closetDoor } : item)) };
      moved = true;
      continue;
    }
    const match = /^plan-(?:door|leaf)-(.+)$/.exec(entity.id);
    const was = old.get(entity.id);
    if (!match || !was || done.has(match[1]!)) continue;
    const door = plan.doors.find(item => item.id === match[1]);
    const at = door && doorPlacement(plan, door);
    if (!door || !at) continue;
    const k = at.axis === 'x' ? 0 : 2;
    const delta = entity.position[k]! - was.position[k]!;
    // A window goes up and down its wall too (docs/259).
    const up = entity.position[1] - was.position[1];
    if (isWindow(door) && Math.abs(up) > EPS) {
      const sill = Math.min(SILL.max, Math.max(SILL.min, Math.round((sillOf(door) + up) * 100) / 100));
      const next = { ...plan, doors: plan.doors.map(item => (item === door ? { ...item, sill } : item)) };
      if (!checkFloorPlan(next).length) {
        plan = next;
        moved = true;
      }
    }
    if (Math.abs(delta) < EPS) continue;
    done.add(door.id);
    // As far as the plan allows: off the corners and the other openings (else a shorter slide).
    const from = at.axis === 'x' ? door.x : door.z;
    const coordinate = (next: FloorPlan) => { const item = next.doors.find(other => other.id === door.id)!; return at.axis === 'x' ? item.x : item.z; };
    const end = coordinate(slideOpening(plan, door.id, from + delta));
    let fits: FloorPlan | undefined;
    for (let back = 0; back <= Math.abs(end - from) + EPS && !fits; back += 0.05) {
      const next = slideOpening(plan, door.id, end - Math.sign(end - from) * back);
      if (Math.abs(coordinate(next) - from) > EPS && !checkFloorPlan(next).length) fits = next;
    }
    if (!fits) continue;
    plan = fits;
    moved = true;
  }
  return moved ? plan : undefined;
}

/** Whether an entity is a leaf of a door of the plan (AC-2: it moves along its wall in the 3D view). */
export const isPlanDoorLeaf = (entity: Pick<Entity, 'id' | 'structure'>) => entity.structure === 'door' && /^plan-(?:door|leaf)-/.test(entity.id);
export { closetDoorOf };
