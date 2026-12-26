import { roomRects } from './floor-plan-data';
import { numberedName } from './numbered-name';
import { cutSlabs, storeyElevation, storeyHeight, storeyLabel } from './floor-plan-storeys';
import { subtractAll, type Rect } from './plan-rects';
import type { Entity, FloorPlan } from './room';

/**
 * Rooms open onto the storey below (lot PIECES-14, greg 2026-12-18: « relier une pièce de 20 m de
 * haut avec 3 pièces sur 3 étages différents, avec des trous entre les étages »), pure. A room of
 * an upper storey marked `open` has no floor: its floor and the ceiling under it are cut over its
 * whole footprint (`cutSlabs`, as for a hatch or a lift), and a band of wall closes the thickness
 * between the ceiling below and the floor above along its outline. Rooms stacked open on each
 * storey make one tall volume; each storey keeps its own walls, doors and passages, so the volume
 * joins the rooms beside it on every storey. No mechanism: R-01 that walks into it falls.
 */
type PlanRoom = FloorPlan['rooms'][number];

const round = (value: number) => Math.round(value * 10000) / 10000;
const storeyOf = (room: PlanRoom) => room.storey ?? 0;

/** The rooms of a storey that a rectangle overlaps (the room under an open one). */
function roomsUnder(plan: FloorPlan, storey: number, rect: Rect) {
  return plan.rooms.filter(room => storeyOf(room) === storey && roomRects(room).some(item =>
    item.x < rect.x + rect.width - 1e-6 && rect.x < item.x + item.width - 1e-6 && item.z < rect.z + rect.depth - 1e-6 && rect.z < item.z + item.depth - 1e-6));
}

/** What is wrong with the open rooms of a plan (French, for the author). */
export function voidProblems(plan: FloorPlan): string[] {
  return plan.rooms.filter(room => room.open).flatMap(room => voidProblem(plan, room) ?? []);
}

/** What is wrong with one open room, if anything. */
function voidProblem(plan: FloorPlan, room: PlanRoom): string | undefined {
  const name = `Pièce « ${room.label} »`;
  if (!storeyOf(room)) return `${name} : seule une pièce d’étage peut être ouverte sur l’étage du dessous.`;
  const below = plan.rooms.filter(item => storeyOf(item) === storeyOf(room) - 1).flatMap(roomRects);
  // Its whole footprint over rooms of the storey below: else the hole would open onto nothing.
  if (subtractAll(roomRects(room), below).some(rect => rect.width * rect.depth > 1e-4)) return `${name} : ouverte sur le dessous, elle doit tenir au-dessus de pièces de ${storeyLabel(plan, storeyOf(room) - 1)}.`;
  return undefined;
}

/** The sides of a room's outline (the sides of its rectangles that no other rectangle of it shares). */
export function outlineSides(rects: readonly Rect[]): { axis: 'x' | 'z'; line: number; from: number; to: number }[] {
  const sides: { axis: 'x' | 'z'; line: number; from: number; to: number }[] = [];
  for (const rect of rects) {
    const own = [
      { axis: 'x' as const, line: rect.z, from: rect.x, to: rect.x + rect.width },
      { axis: 'x' as const, line: rect.z + rect.depth, from: rect.x, to: rect.x + rect.width },
      { axis: 'z' as const, line: rect.x, from: rect.z, to: rect.z + rect.depth },
      { axis: 'z' as const, line: rect.x + rect.width, from: rect.z, to: rect.z + rect.depth },
    ];
    for (const side of own) {
      // What other rectangles of the room cover on the same line is inside the room, not its edge.
      let pieces = [[side.from, side.to] as [number, number]];
      for (const other of rects) {
        if (other === rect) continue;
        const [line0, line1, from, to] = side.axis === 'x' ? [other.z, other.z + other.depth, other.x, other.x + other.width] : [other.x, other.x + other.width, other.z, other.z + other.depth];
        if (Math.abs(line0 - side.line) > 1e-6 && Math.abs(line1 - side.line) > 1e-6) continue;
        pieces = pieces.flatMap(([a, b]) => [[a, Math.min(b, from)], [Math.max(a, to), b]].filter(([c, d]) => d! - c! > 1e-6) as [number, number][]);
      }
      for (const [from, to] of pieces) sides.push({ axis: side.axis, line: side.line, from, to });
    }
  }
  return sides;
}

/**
 * A hole through the floor of `storey` (rectangles `rects`): the slabs cut from the floor above
 * down to the ceiling below, the lamps of that ceiling left out, a band of wall closing the
 * thickness along the outline (`finish` of the walls), and a guard rail on the floor when asked.
 */
function openHole(plan: FloorPlan, entities: Entity[], storey: number, rects: readonly Rect[], key: string, label: string, finish: PlanRoom['walls'], rail: boolean, raise = 0): Entity[] {
  const wall = plan.wall;
  const floor = round(storeyElevation(plan, storey));
  const base = storeyElevation(plan, storey - 1);
  let all = entities;
  for (const rect of rects) all = cutSlabs(all, rect, round(floor + raise + 0.02), round(base + 0.6));
  // The generated ceiling lamps of the room below, under the hole, would hang in the air: left out.
  const inHole = (x: number, z: number) => rects.some(hole => x > hole.x && x < hole.x + hole.width && z > hole.z && z < hole.z + hole.depth);
  all = all.filter(entity => !(entity.id.startsWith('plan-light-') && entity.position[1] > base + 0.6 && entity.position[1] < floor && inHole(entity.position[0], entity.position[2])));
  // The ceiling below, under the hole: the lowest one there (the band starts at it).
  const under = rects.flatMap(rect => roomsUnder(plan, storey - 1, rect));
  const ceiling = Math.min(...under.map(item => base + (item.raise ?? 0) + (item.height ?? plan.height)));
  const surface = { material: finish.material, ...(finish.tint ? { tint: finish.tint } : {}) } as NonNullable<Entity['surface']>;
  const sides = outlineSides(rects);
  const box = (id: string, name: string, side: (typeof sides)[number], low: number, high: number, thick: number, extra: Partial<Entity> = {}) => {
    const middle = (side.from + side.to) / 2;
    all.push({
      id, label: name, structure: 'wall', solid: true, color: finish.tint ?? '#b9b4aa', surface,
      position: side.axis === 'x' ? [round(middle), round((low + high) / 2), side.line] : [side.line, round((low + high) / 2), round(middle)],
      size: side.axis === 'x' ? [round(side.to - side.from + thick), round(high - low), thick] : [thick, round(high - low), round(side.to - side.from + thick)],
      ...extra,
    } as Entity);
  };
  if (Number.isFinite(ceiling) && floor - ceiling > 0.005) sides.forEach((side, index) => box(`plan-${key}-${index + 1}`, `Bord du vide · ${label}`, side, ceiling, floor, wall));
  // A guard rail (PIECES-15): a steel bar at 1 m on posts, closed (R-01 does not slip under it).
  if (rail) sides.forEach((side, index) => box(`plan-${key}-rail-${index + 1}`, `Garde-corps · ${label}`, side, floor + raise, floor + raise + 1, 0.05,
    { color: '#c9a227', surface: { material: 'painted', tint: '#c9a227' } as NonNullable<Entity['surface']> }));
  return all;
}

/** The open rooms' holes: slabs cut over them, a band of wall along their outline. */
export function withStoreyVoids(plan: FloorPlan, entities: Entity[]): Entity[] {
  let all = entities;
  for (const room of plan.rooms) {
    if (!room.open || voidProblem(plan, room)) continue;
    all = openHole(plan, all, storeyOf(room), roomRects(room), `void-${room.id}`, room.label, room.walls, false, room.raise ?? 0);
  }
  for (const well of plan.wells ?? []) {
    if (wellProblem(plan, well)) continue;
    const room = roomHolding(plan, well.storey, wellRect(well))!;
    all = openHole(plan, all, well.storey, [wellRect(well)], `well-${well.id}`, `trémie ${well.id}`, room.walls, well.rail === true, room.raise ?? 0);
  }
  return all;
}

/** An open hole in a floor (PIECES-15). */
export type PlanWell = NonNullable<FloorPlan['wells']>[number];
export const wellRect = (well: PlanWell): Rect => ({ x: round(well.x - well.width / 2), z: round(well.z - well.depth / 2), width: well.width, depth: well.depth });

function roomHolding(plan: FloorPlan, storey: number, rect: Rect) {
  return plan.rooms.find(room => storeyOf(room) === storey && roomRects(room).some(item =>
    rect.x >= item.x - 1e-6 && rect.z >= item.z - 1e-6 && rect.x + rect.width <= item.x + item.width + 1e-6 && rect.z + rect.depth <= item.z + item.depth + 1e-6));
}

function wellProblem(plan: FloorPlan, well: PlanWell): string | undefined {
  const name = numberedName('Trémie', well.id);
  const rect = wellRect(well);
  if (!roomHolding(plan, well.storey, rect)) return `${name} : elle doit tenir dans une pièce de ${storeyLabel(plan, well.storey)}.`;
  const below = plan.rooms.filter(item => storeyOf(item) === well.storey - 1).flatMap(roomRects);
  if (subtractAll([rect], below).some(item => item.width * item.depth > 1e-4)) return `${name} : il faut une pièce sous elle, à ${storeyLabel(plan, well.storey - 1)}.`;
  return undefined;
}

/** What is wrong with the holes of a plan (French, for the author). */
export function wellProblems(plan: FloorPlan): string[] {
  const ids = new Set<string>();
  return (plan.wells ?? []).flatMap(well => {
    if (ids.has(well.id)) return [`Deux trémies portent l’identifiant « ${well.id} ».`];
    ids.add(well.id);
    return wellProblem(plan, well) ?? [];
  });
}

/** A hole laid by a click at (x, z) of `storey` (the tool « Pièces »), 2 × 2 m, or smaller to fit its room. */
export function addWell(plan: FloorPlan, storey: number, x: number, z: number, id: string, rail = true): { plan: FloorPlan; id: string } | { reason: string } {
  if (storey < 1) return { reason: 'Trémie : elle se pose dans une pièce d’étage, au-dessus d’une pièce du dessous (choisissez l’étage en haut de l’outil).' };
  for (const size of [2, 1.5, 1.2, 1, 0.8]) {
    const well = { id, storey, x: round(x), z: round(z), width: size, depth: size, ...(rail ? { rail: true as const } : {}) };
    const next = { ...plan, wells: [...(plan.wells ?? []), well] } as FloorPlan;
    if (!wellProblem(next, well)) return { plan: next, id };
    if (size === 0.8) return { reason: wellProblem(next, well)! };
  }
  return { reason: 'Trémie refusée ici.' };
}

/**
 * Rooms taller than their storey (PIECES-19, greg 2026-12-18: « gérer la hauteur des pièces d'un étage,
 * des pièces plus grandes ou plus petites sur un même étage »). A storey of a fixed height keeps the
 * storey above where it is; a room taller than it goes up through the storeys above: built as itself up
 * to its storey's height, then as open rooms (no floor, PIECES-14) of the same footprint on each storey
 * it crosses, up to its own ceiling. Nothing may stand over it there.
 */
function tallRoomPieces(plan: FloorPlan, room: PlanRoom): { storey: number; height: number }[] {
  const storey = storeyOf(room);
  const count = plan.storeys?.length ?? 1;
  const top = storeyElevation(plan, storey) + (room.raise ?? 0) + (room.height ?? plan.height);
  const pieces: { storey: number; height: number }[] = [];
  for (let above = storey + 1; above < count && top > storeyElevation(plan, above) + 0.05; above++) {
    const floor = storeyElevation(plan, above);
    pieces.push({ storey: above, height: round(Math.max(0.3, Math.min(top - floor, storeyHeight(plan, above)))) });
  }
  return pieces;
}

/** What stands over a room taller than its storey (French, for the author). */
export function tallRoomProblems(plan: FloorPlan): string[] {
  return plan.rooms.flatMap(room => tallRoomPieces(plan, room).flatMap(piece => {
    const over = roomsUnder(plan, piece.storey, roomRects(room)[0]!).concat(...roomRects(room).slice(1).map(rect => roomsUnder(plan, piece.storey, rect)));
    const first = over[0];
    return first ? [`Pièce « ${room.label} » : plus haute que ${storeyLabel(plan, storeyOf(room))} (${String(storeyHeight(plan, storeyOf(room))).replace('.', ',')} m), elle traverse ${storeyLabel(plan, piece.storey)}, où « ${first.label} » est au-dessus d’elle ; baissez-la, montez la hauteur de l’étage ou déplacez « ${first.label} ».`] : [];
  }));
}

/** The plan as built (PIECES-19): each room taller than its storey cut at it, open rooms above for the rest. */
export function withTallRooms(plan: FloorPlan): FloorPlan {
  if ((plan.storeys?.length ?? 1) < 2 || !plan.storeys?.some(item => item.height !== undefined)) return plan;
  const added: PlanRoom[] = [];
  const rooms = plan.rooms.map(room => {
    const pieces = tallRoomPieces(plan, room);
    if (!pieces.length) return room;
    const { raise: _raise, ...rest } = room;
    void _raise;
    pieces.forEach((piece, index) => added.push({ ...rest, id: `${room.id}-haut-${index + 1}`, storey: piece.storey, height: piece.height, open: true, lights: index === pieces.length - 1 ? room.lights : false } as PlanRoom));
    return { ...room, height: round(storeyHeight(plan, storeyOf(room)) - (room.raise ?? 0)) };
  });
  return added.length ? { ...plan, rooms: [...rooms, ...added] } : plan;
}
