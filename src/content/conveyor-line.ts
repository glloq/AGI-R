/**
 * Conveyor lines laid by 3D points (lot CONVOYEURS-1, docs/132; greg 2026-12-21 « des points 3D
 * dans l'espace qui utilisent la logique des conduits, mais avec juste un support »). A line is
 * edit data (`room.conveyorLines`): its points are the top of the belt; each side between two
 * points becomes one ordinary conveyor of the engine (`<id>-1`, `<id>-2`…), so the game, the
 * inspector and « Orchestrer » see plain conveyors and nothing is hidden.
 *
 * - Sides run along X or Z (the engine's conveyors carry along an axis); a click off the axes
 *   gets a corner at right angles, as the ducts do.
 * - A flat side is a bed 10 cm thick at its height, on legs down to the floor (`legs`); low
 *   (under 25 cm) it comes down to the floor as one block.
 * - A side whose ends differ in height is a slope (a ramp-shaped conveyor), 60 cm per metre at
 *   most, its legs down to the floor too.
 * - At a corner one of the two sides covers the corner square: what comes in is carried across
 *   the corner on a diagonal and leaves centred on the next side. A slope never covers it.
 * - With `curve` (docs/223) each corner that has room for it is a curved belt of its own
 *   (`<id>-v1` at the second point…), level or banked, the sides stop where it begins.
 * Pure (tested in Node).
 */
import { bankRise, holdSpeed } from './belt-curve';
import { withBeltLead } from './belt-lead';
import { foldedPoints, followedPoints, straightTo, turnsBack } from './points-3d';
import type { Entity, Room } from './room';

export type ConveyorLine = NonNullable<Room['conveyorLines']>[number];
export type LinePoint = ConveyorLine['points'][number];
export type ConveyorSides = NonNullable<ConveyorLine['sides']>;
type Conveyor = Extract<NonNullable<Entity['mechanism']>, { type: 'conveyor' }>;

/** What a new line takes when nothing is said. */
export const LINE_DEFAULTS = { width: 0.6, speed: 0.6, color: '#3d4a52' } as const;
/** Limits of a line, in metres. */
export const LINE_LIMITS = { width: [0.3, 1.5], height: [0.06, 6], points: 24, lines: 16, steepest: 0.6, shortest: 0.3, radius: [0.3, 3] } as const;
/** The turns of a new line: curves of this radius (middle line). */
export const LINE_CURVE = { radius: 0.8 } as const;
/** How a line turns at its corners (docs/223). */
export type LineTurn = 'square' | 'curve' | 'banked';
export const LINE_TURNS: readonly (readonly [LineTurn, string, string])[] = [
  ['square', 'Angle droit', 'Un tapis passe sous l’autre au coin : ce qu’ils portent change de direction d’un coup'],
  ['curve', 'Courbe', 'La bande tourne en arrondi et fait tourner avec elle ce qu’elle porte'],
  ['banked', 'Courbe relevée', 'Le bord extérieur monte dans le virage : R-01 tient à grande vitesse sans glisser dehors'],
];
/** Bank of a line first banked (degrees). */
export const LINE_BANK = 18;
export const turnOf = (line: Pick<ConveyorLine, 'curve'>): LineTurn => (line.curve?.bank ? 'banked' : line.curve ? 'curve' : 'square');
/** The curve a line gets with this way to turn, keeping its radius. */
export const curveFor = (turn: LineTurn, now?: ConveyorLine['curve']): ConveyorLine['curve'] => (turn === 'square' ? undefined
  : { radius: now?.radius ?? LINE_CURVE.radius, ...(turn === 'banked' ? { bank: now?.bank ?? LINE_BANK } : {}) });
/** The line with its turns changed. */
export function withTurns(line: ConveyorLine, curve: ConveyorLine['curve']): ConveyorLine {
  const { curve: _old, ...rest } = line;
  void _old;
  return curve ? { ...rest, curve } : rest;
}
/** What is left straight between two curves, or beside one (m). */
const CURVE_REST = 0.05;
/** Thickness of the bed of a belt in the air. */
export const LINE_BED = 0.1;
/** Under this height, a flat side is one block down to the floor (no legs). */
export const LINE_LOW = 0.25;
/** The heights offered for the next point (m above the floor). */
export const LINE_LEVELS = [0.06, 0.25, 0.4, 0.6, 0.8, 1, 1.2, 1.6, 2, 2.5] as const;
/** The dressings of the edges, with their names in the Lab. */
export const LINE_SIDES: readonly (readonly [ConveyorSides | 'bare', string, string])[] = [
  ['bare', 'Nu', 'Juste la bande sur ses pieds'],
  ['guide', 'Barres de guidage', 'Une barre basse de chaque côté qui guide les caisses'],
  ['grid', 'Grilles', 'Grilles de protection le long des bords'],
  ['wall', 'Rebords', 'Rebords pleins : rien ne tombe sur les côtés'],
];
/** The two pieces at a corner differ by this much in height: their belts never flicker. */
const CORNER_STEP = 0.004;
const EPS = 1e-6;

const round = (value: number) => Math.round(value * 1000) / 1000;

/** A side of a line: from point `index` to the next, along `axis`, `way` +1 or −1. */
export interface LineSide { readonly index: number; readonly axis: 0 | 2; readonly way: 1 | -1; readonly length: number; readonly rise: number }

export function lineSides(points: readonly LinePoint[]): LineSide[] {
  const sides: LineSide[] = [];
  for (let index = 0; index + 1 < points.length; index++) {
    const a = points[index]!;
    const b = points[index + 1]!;
    const dx = b[0] - a[0];
    const dz = b[2] - a[2];
    const axis = Math.abs(dx) >= Math.abs(dz) ? 0 : 2;
    const length = Math.abs(axis === 0 ? dx : dz);
    sides.push({ index, axis, way: (axis === 0 ? dx : dz) < 0 ? -1 : 1, length, rise: b[1] - a[1] });
  }
  return sides;
}

/**
 * The points with a right-angle corner added where a side is not along X or Z (the corner at the
 * height of the point before: the slope, if any, comes after it), and points repeated dropped.
 */
export function squaredPoints(points: readonly LinePoint[]): LinePoint[] {
  const out: LinePoint[] = [];
  for (const point of points) {
    const last = out.at(-1);
    const p: LinePoint = [round(point[0]), round(point[1]), round(point[2])];
    if (!last) { out.push(p); continue; }
    const dx = Math.abs(p[0] - last[0]);
    const dz = Math.abs(p[2] - last[2]);
    if (dx < EPS && dz < EPS) continue;
    if (dx > EPS && dz > EPS) out.push(dx >= dz ? [p[0], last[1], last[2]] : [last[0], last[1], p[2]]);
    out.push(p);
  }
  return out;
}

/**
 * The points a click at `to` adds after `points` (TAPIS-3): a corner first when it is off the
 * axes, on the side that keeps the line possible (never a half-turn when the other corner works);
 * or why it adds none.
 */
export function nextPoints(points: readonly LinePoint[], to: LinePoint, shape: LineShape = {}): { added: LinePoint[] } | { reason: string } {
  const last = points.at(-1);
  const [x, z] = last ? straightTo([last[0], last[2]], [to[0], to[2]], LINE_LIMITS.shortest) : [to[0], to[2]];
  const usual = squaredPoints([...(last ? [last] : []), [x, to[1], z]]).slice(last ? 1 : 0);
  if (!last || !usual.length) return { added: usual };
  const reasonOf = (added: readonly LinePoint[]) => lineProblem({ ...shape, points: squaredPoints([...points, ...added]) });
  const reason = reasonOf(usual);
  if (!reason) return { added: usual };
  if (usual.length === 2) {
    const [corner, end] = usual as [LinePoint, LinePoint];
    const other: LinePoint = corner[0] === last[0] ? [end[0], last[1], last[2]] : [last[0], last[1], end[2]];
    if (!reasonOf([other, end])) return { added: [other, end] };
  }
  return { reason };
}

const ground = (points: readonly LinePoint[]) => points.map(([x, , z]) => [x, 0, z] as [number, number, number]);
const raised = (flat: readonly (readonly [number, number, number])[], heights: readonly number[]) => flat.map(([x, , z], index) => [round(x), round(heights[index]!), round(z)] as LinePoint);

/**
 * The points with those of `moves` moved (POINTS-2): the sides stay along X or Z, the points across them follow
 * along a straight run, every other point keeps its height, and none is added.
 */
export function movedLine(points: readonly LinePoint[], moves: ReadonlyMap<number, LinePoint>): LinePoint[] {
  const flat = new Map([...moves].map(([index, to]) => [index, [to[0], 0, to[2]] as const]));
  return raised(followedPoints(ground(points), flat), points.map((point, index) => moves.get(index)?.[1] ?? point[1]));
}

/**
 * A point pulled out of the middle of side `part` to `to` (its « + », POINTS-2): along the side or
 * up, one point more; across it, the belt turns there and what comes after follows.
 */
export function pulledLine(points: readonly LinePoint[], part: number, to: LinePoint): { points: LinePoint[]; index: number } {
  const a = points[part]!;
  const b = points[part + 1]!;
  const alongX = Math.abs(b[0] - a[0]) >= Math.abs(b[2] - a[2]);
  const across = alongX ? to[2] - a[2] : to[0] - a[0];
  const before = points.slice(0, part + 1);
  // Only what comes after the new point follows it.
  const after = movedLine([to, ...points.slice(part + 1)].map((point, index) => (index ? point : alongX ? [to[0], to[1], a[2]] : [a[0], to[1], to[2]]) as LinePoint), new Map([[0, to]]));
  if (Math.abs(across) < EPS) return { points: [...before, ...after], index: part + 1 };
  const corner: LinePoint = alongX ? [to[0], a[1], a[2]] : [a[0], a[1], to[2]];
  return { points: [...before, corner, ...after], index: part + 2 };
}

/** The points without point `index`: a corner is folded onto the next one, never replaced by another. */
export function lineWithout(points: readonly LinePoint[], index: number): LinePoint[] {
  const rest = raised(foldedPoints(ground(points), index), points.filter((_, at) => at !== index).map(point => point[1]));
  // Folding a bend can lay a side back over the next one: its end goes too.
  for (let at = 1; at < rest.length - 1; at++) {
    const [before, here, after] = ground(rest.slice(at - 1, at + 2));
    if (turnsBack(before!, here!, after!)) rest.splice(at--, 1);
  }
  return rest;
}

/** What of a line shapes its turns. */
export type LineShape = Pick<ConveyorLine, 'width' | 'curve'>;

/**
 * The radius of the curve at each point of a line (its middle line): the one asked for, less where
 * a side beside it is too short or needs its length to climb; undefined where there is no turn, or
 * no room for a curve as wide as the belt (a square corner then).
 */
export function curveRadius(line: Pick<ConveyorLine, 'points'> & LineShape): (number | undefined)[] {
  const { points, curve } = line;
  const half = (line.width ?? LINE_DEFAULTS.width) / 2;
  const sides = lineSides(points);
  const turnsAt = (index: number) => turns(sides[index - 1], sides[index]);
  const free = (side: LineSide) => side.length - (sloped(side) ? Math.max(CURVE_REST, Math.abs(side.rise) / LINE_LIMITS.steepest) : CURVE_REST);
  /** What a side leaves to the turn at one of its ends, when the other end turns too or not. */
  const share = (side: LineSide, other: number) => (turnsAt(other) ? free(side) / 2 : free(side));
  return points.map((_, index) => {
    if (!curve || !turnsAt(index)) return undefined;
    const most = Math.min(Math.max(curve.radius, half), share(sides[index - 1]!, index - 1), share(sides[index]!, index + 1));
    return most >= half - EPS ? Math.max(half, Math.floor(most * 1000 + 1e-6) / 1000) : undefined;
  });
}

/** The turns of a line that stay square though it asks for curves: the points (from 1) with too little room. */
export const tightTurns = (line: Pick<ConveyorLine, 'points'> & LineShape): number[] => {
  if (!line.curve) return [];
  const sides = lineSides(line.points);
  return curveRadius(line).flatMap((radius, index) => (radius === undefined && turns(sides[index - 1], sides[index]) ? [index + 1] : []));
};

/** The fastest the curves of a line may run (m/s) without R-01 slipping outwards; undefined without curve. */
export function lineHold(line: Pick<ConveyorLine, 'points'> & LineShape): number | undefined {
  const width = line.width ?? LINE_DEFAULTS.width;
  const speeds = curveRadius(line).flatMap(radius => (radius === undefined ? [] : [holdSpeed(radius, width, bankRise(radius - width / 2, radius + width / 2, line.curve?.bank ?? 0))]));
  return speeds.length ? Math.min(...speeds) : undefined;
}

/** The middle of the belt from end to end, its curves followed (what the Lab outlines). */
export function linePath(line: Pick<ConveyorLine, 'points'> & LineShape): LinePoint[] {
  const radii = curveRadius(line);
  return line.points.flatMap((point, index) => {
    const radius = radii[index];
    if (radius === undefined) return [[...point] as LinePoint];
    const [before, after] = [line.points[index - 1]!, line.points[index + 1]!];
    const way = (to: LinePoint) => [Math.sign(round(to[0] - point[0])), Math.sign(round(to[2] - point[2]))] as const;
    const [a, b] = [way(before), way(after)];
    return Array.from({ length: 7 }, (_, k): LinePoint => {
      const t = k / 6 * Math.PI / 2;
      const [back, on] = [radius * (1 - Math.sin(t)), radius * (1 - Math.cos(t))];
      return [round(point[0] + a[0] * back + b[0] * on), point[1], round(point[2] + a[1] * back + b[1] * on)];
    });
  });
}

/** What keeps a line from being laid, in the author's words; undefined when it is fine. */
export function lineProblem(line: Pick<ConveyorLine, 'points'> & LineShape): string | undefined {
  const points = line.points;
  if (points.length < 2) return 'Il faut au moins deux points.';
  if (points.length > LINE_LIMITS.points) return `Une ligne a au plus ${LINE_LIMITS.points} points.`;
  const sides = lineSides(points);
  for (const side of sides) {
    const a = points[side.index]!;
    const b = points[side.index + 1]!;
    if (Math.abs(b[0] - a[0]) > EPS && Math.abs(b[2] - a[2]) > EPS) return `Le tronçon ${side.index + 1} n’est pas droit : ses côtés vont selon X ou Z.`;
    if (side.length < LINE_LIMITS.shortest) return `Le tronçon ${side.index + 1} est trop court (30 cm au moins).`;
    if (Math.abs(side.rise) > LINE_LIMITS.steepest * side.length + EPS) return `Le tronçon ${side.index + 1} est trop raide : ${Math.round(LINE_LIMITS.steepest * 100)} cm par mètre au plus.`;
  }
  const radii = curveRadius(line);
  for (let index = 0; index + 1 < sides.length; index++) {
    const [a, b] = [sides[index]!, sides[index + 1]!];
    if (a.axis === b.axis && a.way !== b.way) return `Demi-tour au point ${index + 2} : faites un virage en deux coins.`;
    if (a.axis !== b.axis && radii[index + 1] === undefined && Math.abs(a.rise) > EPS && Math.abs(b.rise) > EPS) return `Virage entre deux pentes au point ${index + 2} : mettez un bout plat au virage.`;
  }
  return undefined;
}

const sloped = (side: LineSide) => Math.abs(side.rise) > EPS;
const turns = (a: LineSide | undefined, b: LineSide | undefined) => Boolean(a && b && a.axis !== b.axis);

/** The name of a line in the Lab: « Tapis 1 » for `convoyeur-1`, « Tapis hall » for `convoyeur-hall`. */
export const lineName = (line: Pick<ConveyorLine, 'id'>) => `Tapis ${line.id.replace(/^convoyeur-/, '')}`;

/** The id of the piece of side `index` of a line (from 1). */
export const pieceId = (line: Pick<ConveyorLine, 'id'>, index: number) => `${line.id}-${index + 1}`;

/** The id of the curve at point `index` of a line (from 1; the first and the last have none). */
export const curveId = (line: Pick<ConveyorLine, 'id'>, index: number) => `${line.id}-v${index}`;

/** Whether an entity is a piece of a line (its id and its kind). */
export function isLinePiece(line: Pick<ConveyorLine, 'id'>, entity: Entity) {
  return entity.mechanism?.type === 'conveyor' && entity.model === 'conveyor' && new RegExp(`^${line.id}-v?\\d+$`).test(entity.id);
}

/** The pieces of a line: one conveyor per side (none while it has a problem). */
export function lineEntities(line: ConveyorLine): Entity[] {
  if (lineProblem(line)) return [];
  const width = line.width ?? LINE_DEFAULTS.width;
  const half = width / 2;
  const speed = line.speed ?? LINE_DEFAULTS.speed;
  const floor = line.floor ?? 0;
  const color = line.color ?? LINE_DEFAULTS.color;
  const sides = lineSides(line.points);
  const radii = curveRadius(line);
  const straight = sides.map((side, k) => {
    const a = line.points[side.index]!;
    const b = line.points[side.index + 1]!;
    const before = sides[k - 1];
    const after = sides[k + 1];
    // The corner square goes to the flat side after the corner, else to the flat side before it.
    // A curve takes its radius from both sides instead.
    const [curvedStart, curvedEnd] = [radii[k], radii[k + 1]];
    const squareStart = turns(before, side) && curvedStart === undefined;
    const squareEnd = turns(side, after) && curvedEnd === undefined;
    const coversStart = squareStart && !sloped(side);
    const coversEnd = squareEnd && !sloped(side) && sloped(after!);
    const start = a[side.axis] - side.way * (coversStart ? half : -(curvedStart ?? 0));
    const end = b[side.axis] + side.way * (coversEnd ? half : -(curvedEnd ?? 0));
    const across = side.axis === 0 ? 2 : 0;
    const position: [number, number, number] = [0, 0, 0];
    const size: [number, number, number] = [0, 0, 0];
    position[side.axis] = round((start + end) / 2);
    size[side.axis] = round(Math.abs(end - start));
    position[across] = a[across];
    size[across] = round(width);
    const mechanism: Conveyor = { type: 'conveyor', axis: side.axis === 0 ? 'x' : 'z', speed: round(side.way * speed), acceleration: 2, on: true };
    if (line.look) mechanism.look = line.look;
    if (line.tint) mechanism.tint = line.tint;
    if (line.sides) mechanism.sides = line.sides;
    // At a corner, the side facing the other piece stays open over the corner square: towards
    // the next piece at this one's end, towards the previous one at its start.
    const open: [number, number, number, number] = [0, 0, 0, 0];
    const cut = (atEnd: boolean, towards: 1 | -1, length: number) => {
      const plusEnd = atEnd ? side.way > 0 : side.way < 0;
      open[(towards > 0 ? 2 : 0) + (plusEnd ? 1 : 0)] = round(length);
    };
    if (squareEnd) cut(true, after!.way, coversEnd ? width : half);
    if (squareStart) cut(false, (-before!.way) as 1 | -1, coversStart ? width : half);
    if (open.some(value => value > 0)) mechanism.sidesOpen = open;
    // TAPIS-4: the first piece commands the line, unless the author wants each piece on its own.
    if (side.index > 0 && !line.apart) mechanism.lead = pieceId(line, 0);
    const base = {
      id: pieceId(line, side.index), label: `${lineName(line)} · ${side.index || line.apart || sides.length < 2 ? `tronçon ${side.index + 1}` : 'toute la ligne'}`, model: 'conveyor', color, position, size, mechanism,
    } as Entity;
    if (sloped(side)) {
      const low = Math.min(a[1], b[1]);
      const high = Math.max(a[1], b[1]);
      size[1] = round(high - low);
      position[1] = round((low + high) / 2);
      if (low - floor > EPS) mechanism.legs = round(low - floor);
      const rising = (side.rise > 0 ? side.way : -side.way) > 0 ? '+' : '-';
      return { ...base, solid: false, shape: 'ramp', slope: `${rising}${side.axis === 0 ? 'x' : 'z'}` } as Entity;
    }
    // Pieces after a square corner sit a few millimetres higher, so that the two belts never flicker.
    const top = round(a[1] + (k % 2 && (squareStart || squareEnd || !line.curve) ? CORNER_STEP : 0));
    if (top - floor < LINE_LOW) {
      size[1] = round(top - floor);
      position[1] = round(floor + size[1] / 2);
    } else {
      size[1] = LINE_BED;
      position[1] = round(top - LINE_BED / 2);
      mechanism.legs = round(top - LINE_BED - floor);
    }
    return { ...base, solid: true } as Entity;
  });
  return straight.flatMap((piece, k) => {
    const radius = radii[k + 1];
    return radius === undefined ? [piece] : [piece, curveEntity(line, k + 1, radius, sides[k]!, sides[k + 1]!)];
  });
}

/** The curved belt at point `index` of a line, between the side that comes to it and the one that leaves it. */
function curveEntity(line: ConveyorLine, index: number, radius: number, before: LineSide, after: LineSide): Entity {
  const [px, top, pz] = line.points[index]!;
  const half = (line.width ?? LINE_DEFAULTS.width) / 2;
  const floor = line.floor ?? 0;
  const speed = line.speed ?? LINE_DEFAULTS.speed;
  const [inner, outer] = [round(radius - half), round(radius + half)];
  const bank = line.curve?.bank ? round(bankRise(inner, outer, line.curve.bank)) : 0;
  // From the corner, back along the side that comes, then on along the one that leaves: the centre of the turn.
  const back = -before.way as 1 | -1;
  const towards = before.axis === 0 ? [back, after.way] as const : [after.way, back] as const;
  const middle = (at: number, way: number) => round(at + way * (radius - outer / 2));
  const low = top - floor < LINE_LOW;
  const bed = low ? round(top - floor) : LINE_BED;
  const mechanism: Conveyor = {
    // Round the centre from x to z when it comes along z: that is a positive speed.
    type: 'conveyor', axis: 'x', speed: round((before.axis === 0 ? -1 : 1) * speed), acceleration: 2, on: true,
    ...(line.look ? { look: line.look } : {}), ...(line.tint ? { tint: line.tint } : {}), ...(line.sides ? { sides: line.sides } : {}),
    ...(line.apart ? {} : { lead: pieceId(line, 0) }), ...(low ? {} : { legs: round(top - bed - floor) }),
    curve: { centre: [towards[0], towards[1]], inner, ...(bank ? { bank } : {}) },
  };
  return {
    id: curveId(line, index), label: `${lineName(line)} · virage ${index}`, model: 'conveyor', color: line.color ?? LINE_DEFAULTS.color, solid: false, shape: 'curve',
    position: [middle(px, towards[0]), round(top - bed + (bed + bank) / 2), middle(pz, towards[1])], size: [outer, round(bed + bank), outer], mechanism,
  } as Entity;
}

/**
 * The room with `line` laid (added, or put in place of the line of the same id): its pieces made
 * again from its points, keeping their ids, so that the wires and reactions to them stay. Wires
 * to a piece that no longer exists are dropped. A line with a problem is refused (`reason`).
 */
/** Whether a piece still has a name its line gave it (« Convoyeur convoyeur-1 · … » before FINITION-3). */
const madeLabel = (line: ConveyorLine, label: string) => [lineName(line), `Convoyeur ${line.id}`].some(name => label.startsWith(`${name} · `));

/** Whether two belts run at the same times. */
const sameRun = (a: Conveyor, b: Conveyor) => a.on === b.on && a.approach === b.approach;

const SOUND_FIELDS = ['soundCues', 'soundGain', 'soundReach', 'soundTransmission', 'soundLoop', 'soundEvents'] as const;
/** The sound settings of a piece (atelier Sons), to keep through a redraw of its line. */
function soundOf(entity: Entity): Partial<Entity> {
  return Object.fromEntries(SOUND_FIELDS.filter(field => entity[field] !== undefined).map(field => [field, entity[field]]));
}

export function withConveyorLine(room: Room, line: ConveyorLine): { room: Room } | { reason: string } {
  const problem = lineProblem(line);
  if (problem) return { reason: problem };
  const pieces = lineEntities(line);
  const lines = room.conveyorLines ?? [];
  if (!lines.some(item => item.id === line.id) && lines.length >= LINE_LIMITS.lines) return { reason: `Au plus ${LINE_LIMITS.lines} lignes de convoyeurs par niveau.` };
  // Settings the author gave a piece in the inspector or Orchestrer stay with it.
  const old = new Map(room.entities.filter(entity => isLinePiece(line, entity)).map(entity => [entity.id, entity]));
  const firstRun = old.get(pieceId(line, 0))?.mechanism;
  const head = firstRun?.type === 'conveyor' ? firstRun : undefined;
  const kept = pieces.map((piece, index) => {
    const was = old.get(piece.id);
    // SONS-CACHES: a line is one machine, its first piece sounds for all (the others set silent,
    // shown so in Sons); a piece keeps the sound settings the author gave it.
    // Its motor and what it is plugged to too (docs/172).
    // And the name the author gave it: only those written by the line follow it.
    const named = was && !madeLabel(line, was.label) ? { label: was.label } : {};
    const sound = { ...named, ...(was ? soundOf(was) : index > 0 ? { soundGain: 0 } : {}), ...(was?.fittings ? { fittings: was.fittings } : {}) };
    if (!was || was.mechanism?.type !== 'conveyor' || piece.mechanism?.type !== 'conveyor') return { ...piece, ...sound } as Entity;
    const mechanism = { ...piece.mechanism };
    // A piece set apart by hand before the line had one command keeps its own run settings.
    if (mechanism.lead && head && !was.mechanism.lead && !sameRun(was.mechanism, head)) delete mechanism.lead;
    const { on, approach, acceleration } = mechanism.lead && head ? head : was.mechanism;
    return { ...piece, ...sound, mechanism: { ...mechanism, on, acceleration, ...(approach !== undefined ? { approach } : {}) } } as Entity;
  });
  const ids = new Set(kept.map(piece => piece.id));
  const gone = new Set([...old.keys()].filter(id => !ids.has(id)));
  const first = room.entities.findIndex(entity => old.has(entity.id));
  const others = room.entities.filter(entity => !old.has(entity.id));
  const at = first < 0 ? others.length : room.entities.slice(0, first).filter(entity => !old.has(entity.id)).length;
  const entities = [...others.slice(0, at), ...kept, ...others.slice(at)];
  const nextLines = lines.some(item => item.id === line.id) ? lines.map(item => (item.id === line.id ? line : item)) : [...lines, line];
  return {
    room: {
      ...room, entities, conveyorLines: nextLines,
      links: gone.size ? room.links.filter(link => !gone.has(link.from) && !gone.has(link.to)) : room.links,
    },
  };
}

/**
 * After a change of the room's objects (POINTS-2): the pieces of a line moved by hand take its
 * points with them, so that the belt and its points are never in two places; a line whose pieces
 * are all gone is gone too. `next` itself when no line is concerned.
 */
export function followLinePieces(previous: Room, next: Room): Room {
  if (!next.conveyorLines?.length || previous.entities === next.entities) return next;
  const before = new Map(previous.entities.map(entity => [entity.id, entity]));
  let room = next;
  for (const line of next.conveyorLines) {
    // Its points changed with them (the tool, the inspector): already right.
    if (JSON.stringify(previous.conveyorLines?.find(item => item.id === line.id)) !== JSON.stringify(line)) continue;
    const pieces = next.entities.filter(entity => isLinePiece(line, entity));
    const had = previous.entities.some(entity => isLinePiece(line, entity));
    if (!pieces.length) {
      if (had) room = withoutConveyorLine(room, line.id);
      continue;
    }
    const moves = new Map<number, LinePoint>();
    for (const piece of pieces) {
      const old = before.get(piece.id);
      const suffix = piece.id.slice(line.id.length + 1);
      // A curve takes its own point with it, a side its two ends.
      const taken = suffix[0] === 'v' ? [Number(suffix.slice(1))] : [Number(suffix) - 1, Number(suffix)];
      if (!old || taken.some(index => !line.points[index])) continue;
      const by = piece.position.map((value, axis) => value - old.position[axis]!);
      if (by.every(value => Math.abs(value) < EPS)) continue;
      for (const index of taken) moves.set(index, line.points[index]!.map((value, axis) => round(value + by[axis]!)) as LinePoint);
    }
    if (!moves.size) continue;
    const made = withConveyorLine(room, { ...line, points: movedLine(line.points, moves) });
    // Refused (too steep, too short, under the floor): the pieces go back on their points.
    const kept = 'reason' in made ? withConveyorLine(room, line) : made;
    if ('room' in kept) room = kept.room;
  }
  return room;
}

/** The line commanded as a whole by its first piece, or piece by piece (`apart`, TAPIS-4). */
export function withLineCommand(room: Room, line: ConveyorLine, together: boolean): Room {
  const { apart: _apart, ...rest } = line;
  void _apart;
  const ids = lineEntities(line).map(piece => piece.id);
  const made = withConveyorLine(withBeltLead(room, ids, together), together ? rest : { ...rest, apart: true });
  return 'reason' in made ? room : made.room;
}

/** The room without the line `id` and its pieces. */
export function withoutConveyorLine(room: Room, id: string): Room {
  const line = room.conveyorLines?.find(item => item.id === id);
  if (!line) return room;
  const gone = new Set(room.entities.filter(entity => isLinePiece(line, entity)).map(entity => entity.id));
  const lines = (room.conveyorLines ?? []).filter(item => item.id !== id);
  const { conveyorLines: _drop, ...rest } = room;
  void _drop;
  return {
    ...rest, ...(lines.length ? { conveyorLines: lines } : {}),
    entities: room.entities.filter(entity => !gone.has(entity.id)),
    links: room.links.filter(link => !gone.has(link.from) && !gone.has(link.to)),
  } as Room;
}

/** A free id for a new line (« convoyeur-1 », « convoyeur-2 »…), never one an object already has. */
export function nextLineId(room: Pick<Room, 'entities' | 'conveyorLines'>) {
  let serial = 1;
  const taken = (id: string) => room.conveyorLines?.some(item => item.id === id) || room.entities.some(entity => entity.id === id || entity.id.startsWith(`${id}-`));
  while (taken(`convoyeur-${serial}`)) serial++;
  return `convoyeur-${serial}`;
}

/** The line a piece belongs to, if any. */
export function lineOfPiece(room: Pick<Room, 'conveyorLines'>, entity: Entity) {
  return room.conveyorLines?.find(line => isLinePiece(line, entity));
}
