import { intersection, normalize, subtractAll, type Point, type Rect } from './plan-rects';
import type { Entity, FloorPlan } from './room';

/**
 * Ventilation ducts of the floor plan (PL-10, docs/57 § 2.2), pure: a low tunnel on the floor,
 * drawn corner by corner along X or Z, that goes from room to room through low passages. This
 * module checks a duct and builds it (two side walls and a roof, as boxes), with the volume that
 * holds the robot view inside, and the hatches that shut its ends.
 * It knows nothing of rooms: floor-plan.ts gives it what it needs (no import cycle).
 */

export type PlanDuct = FloorPlan['ducts'][number];
type Side = { readonly from: Point; readonly to: Point; readonly axis: 'x' | 'z' };

/**
 * Inside of a duct (m): high enough for R-01 in the compact mode (0.28 m), too low for it standing
 * (0.38 m): the player folds it up to get in (docs/57 § 2.2, decision of 2026-12-08).
 */
export const DUCT = { width: 0.6, height: 0.34, shell: 0.05 } as const;
/**
 * Inside heights offered for a duct (PL-10c): any value from 0.23 to 1.5 m may be typed. R-01
 * folded up (0.28 m) needs 0.30, standing (0.38 m) 0.45.
 */
export const DUCT_HEIGHTS = [0.23, DUCT.height, 0.45, 0.6, 0.8, 1, 1.5] as const;
export const DUCT_HEIGHT_RANGE = { min: 0.23, max: 1.5 } as const;
/** What R-01 does in a duct of that inside height. */
export const ductFit = (height: number) => height < 0.3 ? 'closed' as const : height < 0.45 ? 'folded' as const : 'standing' as const;
/** A typed inside height (cm) as metres, within the range. */
export const clampDuctHeight = (centimetres: number) => Math.round(Math.min(DUCT_HEIGHT_RANGE.max * 100, Math.max(DUCT_HEIGHT_RANGE.min * 100, Number.isFinite(centimetres) ? centimetres : DUCT.height * 100))) / 100;
/** What the author reads of that fit. */
export const DUCT_FIT_TEXT = { closed: 'R-01 n’y entre pas', folded: 'R-01 replié', standing: 'R-01 debout' } as const;
/** Looks of a duct's shell (PL-10c): a metal each, from the surface materials. */
export const DUCT_LOOKS = {
  alu: { label: 'Alu brossé', material: 'brushed-metal', tint: '#8d969c' },
  galva: { label: 'Tôle galvanisée', material: 'corrugated', tint: '#a9b2b7' },
  painted: { label: 'Tôle peinte', material: 'panels', tint: '#4f6f7f' },
  inox: { label: 'Inox', material: 'brushed-metal', tint: '#d3d9dc' },
  rust: { label: 'Métal rouillé', material: 'rust', tint: '#9a6a4a' },
} as const;
export type DuctLook = keyof typeof DUCT_LOOKS;
export const ductLook = (duct: { readonly look?: DuctLook | undefined }): DuctLook => duct.look ?? 'alu';
/** A duct's inside height. */
export const ductHeight = (duct: { readonly height?: number }) => duct.height ?? DUCT.height;
/** The heights a duct may be laid at (PL-10b-2): on the floor, or raised on a slab up to 1 m. */
export const DUCT_ELEVATIONS = [0, 0.25, 0.5, 0.75, 1] as const;
/** Height of a duct's inside floor above the room's floor (m). */
export const ductElevation = (duct: { readonly elevation?: number }) => duct.elevation ?? 0;
/**
 * The way up to a raised duct's mouths: a ramp up to 30 cm (the steepest the robot drives up,
 * 30 cm a metre), stairs above (50 cm a metre, risers of 6 cm at most).
 */
export const DUCT_CLIMB = { ramp: 0.3, rampSlope: 0.3, stairsSlope: 0.5 } as const;
const EPS = 1e-6;
const round = (value: number) => Math.round(value * 1000) / 1000;
const HALF = DUCT.width / 2;
const OUTER = HALF + DUCT.shell;

/** What a duct needs to know of its plan: which room a point is in, and the walls with their openings. */
export interface DuctSurroundings {
  readonly inRoom: (x: number, z: number) => boolean;
  /** Walls and openings (from `planSegments`), with the low passage of each opening. */
  readonly walls: readonly { readonly axis: 'x' | 'z'; readonly line: number; readonly from: number; readonly to: number; readonly crawl: boolean; readonly height?: number }[];
  readonly thickness: number;
  /** What a duct may not cross: pillars, interior walls. */
  readonly obstacles: readonly Rect[];
  /** Height of the room's floor at a point (PL-10b-3b, a raised floor); absent, 0 everywhere. */
  readonly raiseAt?: (x: number, z: number) => number;
}

/** Open length before the stairs of a way out through the floor: R-01's length, and a little more. */
const EXIT_CLEAR = 0.4;
/** Thickness of the metal plate inside a duct on the ground (PL-10c), climbed like a threshold. */
const PLATE = 0.01;
/** Thickness of a raised floor over a duct that runs under it (PL-10b-3b). */
export const DUCT_DECK = 0.05;
/** Top of a duct's roof above the ground. */
export const ductTop = (duct: { readonly height?: number; readonly elevation?: number }) => round(ductElevation(duct) + ductHeight(duct) + DUCT.shell);

/**
 * How a duct ends (PL-10b-3b), from the floor of the room around its end: a mouth (the floor at or
 * under its inside floor: a ramp or stairs up from that floor when it is lower), a way out through
 * a raised floor over it (stairs inside the duct up to that floor, through an opening of the floor
 * that a floor hatch may shut), or buried (a floor between its inside and its roof).
 */
export interface DuctEnd {
  readonly end: 0 | 1;
  readonly point: Point;
  readonly axis: 'x' | 'z';
  /** Way along the duct towards the end. */
  readonly way: 1 | -1;
  /** Floor of the room there. */
  readonly floor: number;
  readonly kind: 'mouth' | 'floor' | 'buried';
  /**
   * A way out through the floor: its stairs inside the duct (inside width); the opening of the
   * floor and roof over them, longer by EXIT_CLEAR so that R-01 climbing is never under the roof's
   * edge; that opening with the duct's walls.
   */
  readonly exit?: { readonly rect: Rect; readonly open: Rect; readonly outer: Rect; readonly run: number };
}

export function ductEnds(duct: Pick<PlanDuct, 'points' | 'height' | 'elevation'>, raiseAt: (x: number, z: number) => number = () => 0): DuctEnd[] {
  const sides = ductSides(duct);
  const inside = ductElevation(duct);
  return ([0, 1] as const).map(end => {
    const side = end ? sides.at(-1)! : sides[0]!;
    const point = end ? duct.points.at(-1)! : duct.points[0]!;
    const way = (end ? direction(side) : -direction(side)) as 1 | -1;
    const floor = raiseAt(point[0], point[1]);
    const base = { end, point, axis: side.axis, way, floor };
    if (floor <= inside + EPS) return { ...base, kind: 'mouth' as const };
    if (floor < ductTop(duct) + DUCT_DECK - EPS) return { ...base, kind: 'buried' as const };
    // Stairs inside the duct, from its inside floor up to the room's, ending at the end point.
    const run = Math.ceil((floor - inside) / DUCT_CLIMB.stairsSlope / 0.05 - EPS) * 0.05;
    const along = side.axis === 'x' ? point[0] : point[1];
    const across = side.axis === 'x' ? point[1] : point[0];
    const box = (half: number, length: number): Rect => {
      const [low, high] = [round(Math.min(along, along - way * length)), round(Math.max(along, along - way * length))];
      return side.axis === 'x'
        ? { x: low, z: round(across - half), width: round(high - low), depth: round(half * 2) }
        : { x: round(across - half), z: low, width: round(half * 2), depth: round(high - low) };
    };
    return { ...base, kind: 'floor' as const, exit: { rect: box(HALF, run), open: box(HALF, run + EXIT_CLEAR), outer: box(OUTER, run + EXIT_CLEAR), run } };
  });
}


export function ductSides(duct: Pick<PlanDuct, 'points'>): Side[] {
  return duct.points.slice(1).map((to, index) => {
    const from = duct.points[index]!;
    return { from, to, axis: Math.abs(from[1] - to[1]) < EPS ? 'x' as const : 'z' as const };
  });
}

const direction = (side: Side) => side.axis === 'x' ? Math.sign(side.to[0] - side.from[0]) : Math.sign(side.to[1] - side.from[1]);

/**
 * The ground a side covers, `half` on each side of its line. At a corner the side along X covers
 * the corner and the side along Z stops at it (no two pieces overlap); a free end stops at its point.
 */
function footprint(sides: readonly Side[], index: number, half: number): Rect {
  const side = sides[index]!;
  const sign = direction(side);
  const [a, b] = side.axis === 'x' ? [side.from[0], side.to[0]] : [side.from[1], side.to[1]];
  const across = side.axis === 'x' ? side.from[1] : side.from[0];
  const reach = side.axis === 'x' ? half : -half;
  const start = index > 0 ? a - sign * reach : a;
  const end = index < sides.length - 1 ? b + sign * reach : b;
  const [low, high] = [Math.min(start, end), Math.max(start, end)];
  return side.axis === 'x'
    ? { x: round(low), z: round(across - half), width: round(high - low), depth: round(half * 2) }
    : { x: round(across - half), z: round(low), width: round(half * 2), depth: round(high - low) };
}

/** The slab of each wall and opening (seen from above). */
const wallSlabs = (around: DuctSurroundings): Rect[] => around.walls.map(wall => wall.axis === 'x'
  ? { x: wall.from, z: wall.line - around.thickness / 2, width: wall.to - wall.from, depth: around.thickness }
  : { x: wall.line - around.thickness / 2, z: wall.from, width: around.thickness, depth: wall.to - wall.from });

/**
 * Why a duct cannot be built (a phrase that follows « Le conduit n »), or undefined: its sides run
 * along X or Z, never back on themselves, cross walls only straight through a low passage at least
 * as wide as the duct, and end in rooms; between, they may run outside the rooms (PL-10d), never
 * in a wall's thickness; no pillar or interior wall in the way.
 */
export function ductProblem(duct: Pick<PlanDuct, 'points' | 'height' | 'elevation'>, around: DuctSurroundings): string | undefined {
  const sides = ductSides(duct);
  for (const [index, side] of sides.entries()) {
    const dx = side.to[0] - side.from[0];
    const dz = side.to[1] - side.from[1];
    if (Math.abs(dx) > EPS && Math.abs(dz) > EPS) return 'a un côté en biais : ses côtés suivent X ou Z.';
    if (Math.hypot(dx, dz) < DUCT.width - EPS) return `a un côté de moins de ${DUCT.width} m.`;
    const previous = sides[index - 1];
    if (previous && previous.axis === side.axis && direction(previous) !== direction(side)) return 'revient sur lui-même.';
  }
  const half = around.thickness / 2;
  for (const side of sides) {
    const length = Math.hypot(side.to[0] - side.from[0], side.to[1] - side.from[1]);
    const count = Math.max(2, Math.ceil(length / 0.05));
    for (let i = 0; i <= count; i++) {
      const t = i / count;
      const x = side.from[0] + (side.to[0] - side.from[0]) * t;
      const z = side.from[1] + (side.to[1] - side.from[1]) * t;
      for (const offset of [-OUTER + 0.01, 0, OUTER - 0.01]) {
        const [px, pz] = side.axis === 'x' ? [x, z + offset] : [x + offset, z];
        if (around.inRoom(px, pz)) continue;
        // In a wall: only straight across it, through a low passage that spans the whole duct.
        const crossed = around.walls.find(wall => wall.axis !== side.axis && Math.abs((wall.axis === 'x' ? pz : px) - wall.line) <= half + 0.01 &&
          (wall.axis === 'x' ? px : pz) >= wall.from - EPS && (wall.axis === 'x' ? px : pz) <= wall.to + EPS);
        if (!crossed) {
          // Outside the rooms (PL-10d): free, but never along a wall, in its thickness.
          if (around.walls.some(wall => wall.axis === side.axis && Math.abs((wall.axis === 'x' ? pz : px) - wall.line) < half - 0.01 &&
            (wall.axis === 'x' ? px : pz) > wall.from + EPS && (wall.axis === 'x' ? px : pz) < wall.to - EPS)) return 'longe un mur dans son épaisseur : écartez-le du mur, ou traversez-le tout droit.';
          continue;
        }
        // Its own walls end in the wall it crosses: only the inside needs the passage.
        if (Math.abs(offset) > HALF) continue;
        if (!crossed.crawl) return 'traverse un mur sans passage bas : posez un passage bas de 60 cm où il passe.';
        const across = side.axis === 'x' ? z : x;
        const opening = around.walls.filter(wall => wall.crawl && wall.axis === crossed.axis && Math.abs(wall.line - crossed.line) < EPS);
        const through = opening.filter(wall => wall.from <= across - HALF + EPS && wall.to >= across + HALF - EPS);
        if (!through.length) return 'est plus large que le passage bas qu’il traverse.';
        const top = round(ductElevation(duct) + ductHeight(duct));
        if (through.every(wall => (wall.height ?? Infinity) < top - EPS)) return `est plus haut que le passage bas qu’il traverse : ouvrez-le à ${Math.round(top * 100)} cm.`;
      }
    }
  }
  // Its ends (PL-10b-3b): never buried in a raised floor; a way out through a floor fits in the
  // last side, under that floor.
  const raiseAt = around.raiseAt ?? (() => 0);
  const ends = ductEnds(duct, raiseAt);
  const named = (end: 0 | 1) => end ? 'sa fin' : 'son départ';
  for (const end of ends) {
    // Outside the rooms there is no floor to get out on (PL-10d): each end opens into a room.
    if (!around.inRoom(end.point[0], end.point[1])) return `a ${named(end.end)} hors des pièces : finissez-le dans une pièce, après le mur qu’il traverse.`;
    if (end.kind === 'buried') return `a ${named(end.end)} dans un sol surélevé de ${Math.round(end.floor * 100)} cm : posez-le au moins à cette hauteur, ou assez bas pour passer dessous (son toit à ${Math.round((end.floor - DUCT_DECK) * 100)} cm au plus) et sortir par le sol.`;
    if (!end.exit) continue;
    const side = end.end ? sides.at(-1)! : sides[0]!;
    const need = end.exit.run + EXIT_CLEAR + DUCT.width;
    if (need > Math.hypot(side.to[0] - side.from[0], side.to[1] - side.from[1]) + EPS) return `est trop court à ${named(end.end)} pour les marches qui sortent par le sol : il lui faut un dernier côté de ${Math.round(need * 100)} cm.`;
    const rect = end.exit.outer;
    if ([[0.01, 0.01], [0.99, 0.01], [0.01, 0.99], [0.99, 0.99]].some(([a, b]) => Math.abs(raiseAt(rect.x + rect.width * a!, rect.z + rect.depth * b!) - end.floor) > EPS)) return `a les marches de ${named(end.end)} à cheval sur deux sols : éloignez sa sortie du mur.`;
  }
  // Under a raised floor, its roof stays under that floor.
  for (const box of ductFootprint(duct)) {
    for (const [a, b] of [[0.01, 0.01], [0.99, 0.01], [0.01, 0.99], [0.99, 0.99], [0.5, 0.5]] as const) {
      const [x, z] = [box.x + box.width * a, box.z + box.depth * b];
      const floor = raiseAt(x, z);
      if (floor > ductElevation(duct) + EPS && floor < ductTop(duct) + DUCT_DECK - EPS && !ends.some(end => end.exit && x >= end.exit.outer.x - EPS && x <= end.exit.outer.x + end.exit.outer.width + EPS && z >= end.exit.outer.z - EPS && z <= end.exit.outer.z + end.exit.outer.depth + EPS)) {
        return `passe dans un sol surélevé de ${Math.round(floor * 100)} cm : il lui faut ${Math.round((ductTop(duct) + DUCT_DECK) * 100)} cm de sol pour passer dessous, ou d’être posé au moins à sa hauteur.`;
      }
    }
  }
  // The ramps of a raised duct: on the floor of a room, clear of its walls.
  const slabs = wallSlabs(around);
  for (const ramp of ductRamps(duct, raiseAt)) {
    const { rect } = ramp;
    const run = ramp.slope[1] === 'x' ? rect.width : rect.depth;
    const room = `n’a pas la place de sa ${ramp.stairs ? 'volée de marches' : 'rampe'} à sa ${ramp.end ? 'fin' : 'bouche de départ'} : il faut ${Math.round(run * 100)} cm dans la pièce devant elle.`;
    if (slabs.some(item => Math.min(rect.x + rect.width, item.x + item.width) - Math.max(rect.x, item.x) > EPS &&
      Math.min(rect.z + rect.depth, item.z + item.depth) - Math.max(rect.z, item.z) > EPS)) return room;
    const steps = (length: number) => Math.max(2, Math.ceil(length / 0.05));
    for (let i = 0; i <= steps(rect.width); i++) {
      for (let j = 0; j <= steps(rect.depth); j++) {
        const x = rect.x + 0.01 + (rect.width - 0.02) * i / steps(rect.width);
        const z = rect.z + 0.01 + (rect.depth - 0.02) * j / steps(rect.depth);
        if (!around.inRoom(x, z)) return room;
      }
    }
  }
  const outer = [...sides.map((_, index) => footprint(sides, index, OUTER)), ...ductRamps(duct, raiseAt).map(ramp => ramp.rect)];
  if (outer.some(box => around.obstacles.some(item => Math.min(box.x + box.width, item.x + item.width) - Math.max(box.x, item.x) > EPS &&
    Math.min(box.z + box.depth, item.z + item.depth) - Math.max(box.z, item.z) > EPS))) return 'touche un pilier ou un mur intérieur.';
  return undefined;
}

/** The ground a duct covers, walls included (one rectangle per side). */
export function ductFootprint(duct: Pick<PlanDuct, 'points'>): Rect[] {
  const sides = ductSides(duct);
  return sides.map((_, index) => footprint(sides, index, OUTER));
}

/** The way up to a mouth of a raised duct (PL-10b-2): its ground, the way it rises, ramp or stairs. */
export interface DuctRamp {
  readonly rect: Rect;
  readonly slope: '+x' | '-x' | '+z' | '-z';
  readonly stairs: boolean;
  readonly end: 0 | 1;
  /** Floor it starts from. */
  readonly bottom: number;
}

/**
 * The ramps (or stairs) of a raised duct: one at each mouth, as wide as the duct with its walls,
 * running out from the mouth into the room and rising towards it. None for a duct on the floor.
 */
export function ductRamps(duct: Pick<PlanDuct, 'points' | 'elevation' | 'height'>, raiseAt: (x: number, z: number) => number = () => 0): DuctRamp[] {
  const inside = ductElevation(duct);
  return ductEnds(duct, raiseAt).flatMap(({ end, point, axis, way, floor, kind }) => {
    const rise = inside - floor;
    if (kind !== 'mouth' || rise <= EPS) return [];
    const stairs = rise > DUCT_CLIMB.ramp + EPS;
    const run = Math.ceil(rise / (stairs ? DUCT_CLIMB.stairsSlope : DUCT_CLIMB.rampSlope) / 0.05 - EPS) * 0.05;
    // Out of the duct, into the room.
    const [a, b] = axis === 'x' ? [point[0], point[0] + way * run] : [point[1], point[1] + way * run];
    const [low, high] = [round(Math.min(a, b)), round(Math.max(a, b))];
    const across = axis === 'x' ? point[1] : point[0];
    const rect = axis === 'x'
      ? { x: low, z: round(across - OUTER), width: round(high - low), depth: round(OUTER * 2) }
      : { x: round(across - OUTER), z: low, width: round(OUTER * 2), depth: round(high - low) };
    const slope = `${way > 0 ? '-' : '+'}${axis}` as DuctRamp['slope'];
    return [{ rect, slope, stairs, end, bottom: floor }];
  });
}

/**
 * The two walls along a side, cut where the inside of a neighbouring side passes. At a corner the
 * side along X covers the corner square (its walls run to the outer edge); the side along Z runs
 * its walls through the square as well, so that the outer edge of the bend is closed, less what
 * the walls along X already hold (no two pieces overlap).
 */
function sideWalls(sides: readonly Side[], index: number): Rect[] {
  const strips = (at: number) => {
    const side = sides[at]!;
    const box = footprint(sides, at, OUTER);
    // A side along Z reaches through the corner squares at its bends, like a side along X.
    const [lowBend, highBend] = direction(side) > 0 ? [at > 0, at < sides.length - 1] : [at < sides.length - 1, at > 0];
    const [from, to] = [round(box.z - (lowBend ? OUTER * 2 : 0)), round(box.z + box.depth + (highBend ? OUTER * 2 : 0))];
    return side.axis === 'x'
      ? [{ x: box.x, z: box.z, width: box.width, depth: DUCT.shell }, { x: box.x, z: round(box.z + box.depth - DUCT.shell), width: box.width, depth: DUCT.shell }]
      : [{ x: box.x, z: from, width: DUCT.shell, depth: round(to - from) }, { x: round(box.x + box.width - DUCT.shell), z: from, width: DUCT.shell, depth: round(to - from) }];
  };
  const inside = sides.map((_, other) => footprint(sides, other, HALF));
  const own = subtractAll(strips(index), inside);
  if (sides[index]!.axis === 'x') return own;
  const alongX = sides.flatMap((side, other) => side.axis === 'x' ? subtractAll(strips(other), inside) : []);
  return subtractAll(own, alongX);
}

/**
 * The entities of a duct: its walls and roof (structure, solid, cut where the walls of the plan
 * already stand), a hatch at each end that has one (a leaf that rises on a signal), and its volume
 * (a zone with `duct`, from mouth to mouth).
 */
export function ductEntities(duct: PlanDuct, around: DuctSurroundings): Entity[] {
  const sides = ductSides(duct);
  const slabs = wallSlabs(around);
  const solidSlabs = wallSlabs({ ...around, walls: around.walls.filter(wall => !wall.crawl) });
  const height = ductHeight(duct);
  const entities: Entity[] = [];
  const look = DUCT_LOOKS[ductLook(duct)];
  const shell = { structure: 'wall', solid: true, color: look.tint, surface: { material: look.material, tint: look.tint } } as const;
  let count = 0;
  const box = (rect: Rect, y: number, height: number, label: string, structure: 'wall' | 'floor' = 'wall') => entities.push({
    id: `plan-duct-${duct.id}-${++count}`, label: `${label} · conduit ${duct.id}`, ...shell, structure,
    position: [rect.x + rect.width / 2, y + height / 2, rect.z + rect.depth / 2], size: [rect.width, height, rect.depth],
  } as Entity);
  const rise = ductElevation(duct);
  const raiseAt = around.raiseAt ?? (() => 0);
  const ends = ductEnds(duct, raiseAt);
  // A way out through a raised floor (PL-10b-3b): no roof over its stairs, its walls up to the floor.
  const exits = ends.flatMap(end => (end.exit ? [{ ...end.exit, floor: end.floor }] : []));
  sides.forEach((_, index) => {
    for (const piece of subtractAll(sideWalls(sides, index), slabs)) box(piece, rise, height, 'Paroi');
    for (const piece of normalize(subtractAll([footprint(sides, index, OUTER)], [...slabs, ...exits.map(exit => exit.outer)]))) box(piece, rise + height, DUCT.shell, 'Toit');
    for (const exit of exits) {
      const top = exit.floor - DUCT_DECK - rise - height;
      if (top <= EPS) continue;
      for (const piece of subtractAll(sideWalls(sides, index), slabs)) {
        const part = intersection(piece, exit.outer);
        if (part) box(part, rise + height, round(top), 'Paroi');
      }
    }
    // A raised duct stands on a slab (its floor), cut by the walls like its roof. On the ground, a
    // metal plate of its look (PL-10c): inside, nothing of the room shows but past its mouths.
    if (rise > EPS) for (const piece of normalize(subtractAll([footprint(sides, index, OUTER)], slabs))) box(piece, 0, rise, 'Socle', 'floor');
    // The plate runs on through the low passages (PL-10d: outside the rooms, nothing else is under them).
    else for (const piece of normalize(subtractAll([footprint(sides, index, HALF)], solidSlabs))) box(piece, 0, PLATE, 'Fond', 'floor');
  });
  // In each low passage it crosses, a raised duct fills the opening under it (a sill).
  if (rise > EPS) {
    const seen = new Set<string>();
    for (const side of sides) {
      const [a, b] = side.axis === 'x' ? [side.from[0], side.to[0]] : [side.from[1], side.to[1]];
      const across = side.axis === 'x' ? side.from[1] : side.from[0];
      for (const wall of around.walls) {
        if (!wall.crawl || wall.axis === side.axis || wall.line <= Math.min(a, b) + EPS || wall.line >= Math.max(a, b) - EPS) continue;
        if (across < wall.from - EPS || across > wall.to + EPS) continue;
        const key = `${wall.axis}${wall.line}:${wall.from}`;
        if (seen.has(key)) continue;
        seen.add(key);
        box(wall.axis === 'x'
          ? { x: wall.from, z: round(wall.line - around.thickness / 2), width: round(wall.to - wall.from), depth: around.thickness }
          : { x: round(wall.line - around.thickness / 2), z: wall.from, width: around.thickness, depth: round(wall.to - wall.from) }, 0, rise, 'Seuil', 'floor');
      }
    }
  }
  // The way up to each mouth: a walking slope (neither solid nor a mechanism).
  for (const ramp of ductRamps(duct, raiseAt)) {
    const up = round(rise - ramp.bottom);
    entities.push({
      id: `plan-duct-${duct.id}-ramp-${ramp.end + 1}`, label: `${ramp.stairs ? 'Marches' : 'Rampe'} ${ramp.end + 1} · conduit ${duct.id}`,
      // The kit's ramp or stairs (a surface would draw a plain block).
      structure: 'floor', solid: false, shape: ramp.stairs ? 'stairs' : 'ramp', slope: ramp.slope, color: '#8d969c',
      position: [round(ramp.rect.x + ramp.rect.width / 2), round(ramp.bottom + up / 2), round(ramp.rect.z + ramp.rect.depth / 2)],
      size: [ramp.rect.width, up, ramp.rect.depth],
    } as Entity);
  }
  // The stairs inside the duct up to a raised floor, rising towards the end.
  for (const end of ends) {
    if (!end.exit) continue;
    const up = round(end.floor - rise);
    entities.push({
      id: `plan-duct-${duct.id}-stairs-${end.end + 1}`, label: `Marches de sortie ${end.end + 1} · conduit ${duct.id}`,
      structure: 'floor', solid: false, shape: 'stairs', slope: `${end.way > 0 ? '+' : '-'}${end.axis}`, color: '#8d969c',
      position: [round(end.exit.rect.x + end.exit.rect.width / 2), round(rise + up / 2), round(end.exit.rect.z + end.exit.rect.depth / 2)],
      size: [end.exit.rect.width, up, end.exit.rect.depth],
    } as Entity);
  }
  // Hatches: a leaf across the mouth, as wide as the inside, rising out of the way on a signal; at
  // a way out through the floor, a floor hatch flush with it, sliding under the floor.
  ends.forEach(({ point, axis, way, exit, floor }, end) => {
    if (!duct.hatch?.[end]) return;
    if (exit) {
      const length = axis === 'x' ? exit.open.width : exit.open.depth;
      const slide = round(length * 0.95 * way);
      entities.push({
        id: `plan-duct-${duct.id}-hatch-${end + 1}`, label: `Trappe de sol ${end + 1} · conduit ${duct.id}`, structure: 'door', solid: true, model: 'floor-hatch',
        position: [round(exit.open.x + exit.open.width / 2), round(floor - 0.021), round(exit.open.z + exit.open.depth / 2)], size: [exit.open.width, 0.04, exit.open.depth],
        color: '#7d8790', mechanism: { type: 'door', travel: axis === 'x' ? [slide, 0, 0] : [0, 0, slide] },
      } as Entity);
      return;
    }
    const side = { axis };
    entities.push({
      id: `plan-duct-${duct.id}-hatch-${end + 1}`, label: `Trappe ${end + 1} · conduit ${duct.id}`, structure: 'door', solid: true,
      position: [point[0], round(rise + height / 2), point[1]], size: side.axis === 'x' ? [0.03, height, DUCT.width] : [DUCT.width, height, 0.03],
      color: '#a3abb0', mechanism: { type: 'door', travel: [0, round(height * 0.95), 0] },
    } as Entity);
  });
  // Lights (PL-10c): a strip under the roof in the middle of each side, a faint trace light.
  if (duct.light) {
    sides.forEach((side, index) => {
      const length = Math.hypot(side.to[0] - side.from[0], side.to[1] - side.from[1]);
      const strip = round(Math.min(1.2, length * 0.6));
      entities.push({
        id: `plan-duct-${duct.id}-light-${index + 1}`, label: `Lumière · conduit ${duct.id}`, structure: 'light', solid: false, castShadow: false,
        position: [round((side.from[0] + side.to[0]) / 2), round(rise + height - 0.02), round((side.from[1] + side.to[1]) / 2)],
        size: side.axis === 'x' ? [strip, 0.03, 0.1] : [0.1, 0.03, strip], color: '#dff0ff',
        mechanism: { type: 'light', kind: 'point', style: 'strip', intensity: 0.8, range: 1.6, on: true, shadows: false },
      } as Entity);
    });
  }
  // The volume: the inside of each side, from mouth to mouth.
  sides.forEach((_, index) => {
    const volume = footprint(sides, index, HALF);
    entities.push({
      id: `plan-duct-${duct.id}-zone-${index + 1}`, label: `Volume · conduit ${duct.id}`, structure: 'trigger', solid: false,
      position: [round(volume.x + volume.width / 2), round(rise + height / 2), round(volume.z + volume.depth / 2)], size: [volume.width, height, volume.depth],
      color: '#9be15d', mechanism: { type: 'zone', duct: true },
    } as Entity);
  });
  return entities;
}

export type PlanPortal = FloorPlan['portals'][number];

/** Where a teleport hides in each duct: the middle of a side, its axis and way, and its length. */
export interface PortalEnd {
  readonly side: number;
  readonly centre: Point;
  readonly axis: 'x' | 'z';
  readonly direction: 1 | -1;
  readonly length: number;
}

/** The way a duct turns at the start of a side (−1 left, 1 right, 0 a mouth), seen going along it. */
function turnAt(sides: readonly Side[], index: number): number {
  const before = sides[index - 1];
  if (!before) return 0;
  const [ax, az] = vector(before);
  const [bx, bz] = vector(sides[index]!);
  return Math.sign(ax * bz - az * bx);
}
const vector = (side: Side): [number, number] => side.axis === 'x' ? [direction(side), 0] : [0, direction(side)];

/** Turns a ground vector by `turn` quarter turns, as R-01's heading turns by `turn` · π/2. */
export function quarterTurn([x, z]: readonly [number, number], turn: number): [number, number] {
  let [a, b] = [x, z];
  for (let i = 0; i < ((turn % 4) + 4) % 4; i++) [a, b] = [b, -a];
  return [a, b];
}

/**
 * Where a hidden teleport between two ducts goes (PL-11, docs/57 § 2.3), or why it cannot: the
 * middle of a side of each duct, of the same length, with a corner at both ends turning the same
 * ways — R-01 sees no further than those corners, so both places look alike. Of the pairs that
 * fit, those whose neighbouring sides are alike too come first (past a bend R-01 sees a little of
 * the next side), then the shortest sides: the least of each duct is in view (decision of
 * 2026-12-08: the plan picks the place). `turn` takes the way along `from` to the way along `to`;
 * `alike` says whether the neighbouring sides match.
 */
export function portalPlacement(ducts: readonly PlanDuct[], portal: Pick<PlanPortal, 'from' | 'to'>): { from: PortalEnd; to: PortalEnd; turn: number; alike: boolean } | { reason: string } {
  const a = ducts.find(item => item.id === portal.from);
  const b = ducts.find(item => item.id === portal.to);
  if (!a || !b) return { reason: 'relie un conduit qui n’existe plus.' };
  if (a === b) return { reason: 'part et arrive dans le même conduit.' };
  if (ductHeight(a) !== ductHeight(b)) return { reason: 'relie deux conduits de hauteurs différentes : le saut se verrait.' };
  if (Math.abs(ductElevation(a) - ductElevation(b)) > EPS) return { reason: 'relie deux conduits posés à des hauteurs différentes : le saut se verrait.' };
  if (ductLook(a) !== ductLook(b) || Boolean(a.light) !== Boolean(b.light)) return { reason: 'relie deux conduits d’aspect différent (habillage ou lumière) : le saut se verrait.' };
  const end = (sides: readonly Side[], index: number): PortalEnd => {
    const side = sides[index]!;
    const length = round(Math.hypot(side.to[0] - side.from[0], side.to[1] - side.from[1]));
    return { side: index, centre: [round((side.from[0] + side.to[0]) / 2), round((side.from[1] + side.to[1]) / 2)], axis: side.axis, direction: direction(side) as 1 | -1, length };
  };
  const [sa, sb] = [ductSides(a), ductSides(b)];
  let best: { from: PortalEnd; to: PortalEnd; turn: number; alike: boolean } | undefined;
  const same = (x: number, y: number) => Math.abs(x - y) <= 1e-3;
  for (let i = 1; i < sa.length - 1; i++) {
    for (let j = 1; j < sb.length - 1; j++) {
      const [from, to] = [end(sa, i), end(sb, j)];
      if (!same(from.length, to.length) || turnAt(sa, i) !== turnAt(sb, j) || turnAt(sa, i + 1) !== turnAt(sb, j + 1)) continue;
      // Past a bend R-01 sees a little of the next side: sides alike on both sides come first.
      const alike = same(end(sa, i - 1).length, end(sb, j - 1).length) && same(end(sa, i + 1).length, end(sb, j + 1).length);
      if (best && (best.alike && !alike || best.alike === alike && best.from.length <= from.length)) continue;
      const [ax, az] = vector(sa[i]!);
      const [bx, bz] = vector(sb[j]!);
      const turn = [0, 1, 2, 3].find(q => { const [x, z] = quarterTurn([ax, az], q); return Math.abs(x - bx) < EPS && Math.abs(z - bz) < EPS; })!;
      best = { from, to, turn, alike };
    }
  }
  return best ?? { reason: 'ne trouve aucun endroit où le saut ne se verrait pas : il faut, dans chaque conduit, un côté de même longueur entre deux coudes qui tournent du même côté.' };
}

/** The teleports of a portal: one at the middle of `from`, and one back from `to` when `both`. */
export function portalEntities(ducts: readonly PlanDuct[], portal: PlanPortal): Entity[] {
  const place = portalPlacement(ducts, portal);
  if ('reason' in place) return [];
  const from = ducts.find(item => item.id === portal.from)!;
  const [height, rise] = [ductHeight(from), ductElevation(from)];
  const gate = (id: string, at: PortalEnd, target: PortalEnd, direction: 1 | -1, turn: number): Entity => ({
    id, label: `Téléportation ${portal.id}`, structure: 'trigger', solid: false,
    position: [at.centre[0], round(rise + height / 2), at.centre[1]],
    size: at.axis === 'x' ? [0.1, height, DUCT.width] : [DUCT.width, height, 0.1],
    color: '#c58cff', mechanism: { type: 'teleport', axis: at.axis, direction, target: [target.centre[0], 0, target.centre[1]], turn },
  } as Entity);
  return [
    gate(`plan-portal-${portal.id}`, place.from, place.to, place.from.direction, place.turn),
    ...(portal.both ? [gate(`plan-portal-${portal.id}-back`, place.to, place.from, -place.to.direction as 1 | -1, (4 - place.turn) % 4)] : []),
  ];
}

/** The point halfway along a duct's path: where an arrow starts when no hidden place fits. */
export function ductMiddle(duct: PlanDuct): Point {
  const sides = duct.points.slice(1).map((point, index) => [duct.points[index]!, point] as const);
  const total = sides.reduce((sum, [a, b]) => sum + Math.hypot(b[0] - a[0], b[1] - a[1]), 0);
  let left = total / 2;
  for (const [a, b] of sides) {
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (left <= length && length > 0) return [round(a[0] + (b[0] - a[0]) * left / length), round(a[1] + (b[1] - a[1]) * left / length)];
    left -= length;
  }
  return [duct.points[0]![0], duct.points[0]![1]];
}

/** The arrow of a portal on the plan: between its hidden places, or between its ducts (refused). */
export function portalArrow(ducts: readonly PlanDuct[], portal: Pick<PlanPortal, 'from' | 'to'>): { from: Point; to: Point; ok: boolean } | undefined {
  const place = portalPlacement(ducts, portal);
  if (!('reason' in place)) return { from: place.from.centre, to: place.to.centre, ok: true };
  const a = ducts.find(item => item.id === portal.from);
  const b = ducts.find(item => item.id === portal.to);
  return a && b ? { from: ductMiddle(a), to: ductMiddle(b), ok: false } : undefined;
}
