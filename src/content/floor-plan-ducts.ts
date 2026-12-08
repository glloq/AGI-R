import { normalize, subtractAll, type Point, type Rect } from './plan-rects';
import type { Entity, FloorPlan } from './room';

/**
 * Ventilation ducts of the floor plan (PL-10, docs/57 § 2.2), pure: a low tunnel on the floor,
 * drawn corner by corner along X or Z, that goes from room to room through low passages. This
 * module checks a duct and builds it (two side walls and a roof, as boxes), with the volume that
 * holds R-01 in the compact mode and the robot view inside, and the hatches that shut its ends.
 * It knows nothing of rooms: floor-plan.ts gives it what it needs (no import cycle).
 */

export type PlanDuct = FloorPlan['ducts'][number];
type Side = { readonly from: Point; readonly to: Point; readonly axis: 'x' | 'z' };

/** Inside of a duct (m): wide and high enough for R-01 in the compact mode. */
export const DUCT = { width: 0.6, height: 0.5, shell: 0.05 } as const;
/** How far before its mouth a duct's volume starts (m): R-01 folds up before it enters. */
const LEAD = 0.25;
const EPS = 1e-6;
const round = (value: number) => Math.round(value * 1000) / 1000;
const HALF = DUCT.width / 2;
const OUTER = HALF + DUCT.shell;

/** What a duct needs to know of its plan: which room a point is in, and the walls with their openings. */
export interface DuctSurroundings {
  readonly inRoom: (x: number, z: number) => boolean;
  /** Walls and openings (from `planSegments`), with the low passage of each opening. */
  readonly walls: readonly { readonly axis: 'x' | 'z'; readonly line: number; readonly from: number; readonly to: number; readonly crawl: boolean }[];
  readonly thickness: number;
  /** What a duct may not cross: pillars, interior walls. */
  readonly obstacles: readonly Rect[];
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
 * along X or Z, never back on themselves, inside rooms, and cross walls only straight through a
 * low passage at least as wide as the duct; no pillar or interior wall in the way.
 */
export function ductProblem(duct: Pick<PlanDuct, 'points'>, around: DuctSurroundings): string | undefined {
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
        if (!crossed) return 'sort des pièces : il reste dans les pièces et passe d’une pièce à l’autre par un passage bas.';
        // Its own walls end in the wall it crosses: only the inside needs the passage.
        if (Math.abs(offset) > HALF) continue;
        if (!crossed.crawl) return 'traverse un mur sans passage bas : posez un passage bas de 60 cm où il passe.';
        const across = side.axis === 'x' ? z : x;
        const opening = around.walls.filter(wall => wall.crawl && wall.axis === crossed.axis && Math.abs(wall.line - crossed.line) < EPS);
        if (!opening.some(wall => wall.from <= across - HALF + EPS && wall.to >= across + HALF - EPS)) return 'est plus large que le passage bas qu’il traverse.';
      }
    }
  }
  const outer = sides.map((_, index) => footprint(sides, index, OUTER));
  if (outer.some(box => around.obstacles.some(item => Math.min(box.x + box.width, item.x + item.width) - Math.max(box.x, item.x) > EPS &&
    Math.min(box.z + box.depth, item.z + item.depth) - Math.max(box.z, item.z) > EPS))) return 'touche un pilier ou un mur intérieur.';
  return undefined;
}

/** The ground a duct covers, walls included (one rectangle per side). */
export function ductFootprint(duct: Pick<PlanDuct, 'points'>): Rect[] {
  const sides = ductSides(duct);
  return sides.map((_, index) => footprint(sides, index, OUTER));
}

/** The two walls along a side: `sign` −1 on its left, +1 on its right (looking along it). */
function sideWalls(sides: readonly Side[], index: number): Rect[] {
  const side = sides[index]!;
  const box = footprint(sides, index, OUTER);
  // The duct's own walls: a strip of `shell` on each long side of the outer footprint, cut where
  // the inside of a neighbouring side passes (at a corner, the inner wall stops at the corner).
  const strips: Rect[] = side.axis === 'x'
    ? [{ x: box.x, z: box.z, width: box.width, depth: DUCT.shell }, { x: box.x, z: round(box.z + box.depth - DUCT.shell), width: box.width, depth: DUCT.shell }]
    : [{ x: box.x, z: box.z, width: DUCT.shell, depth: box.depth }, { x: round(box.x + box.width - DUCT.shell), z: box.z, width: DUCT.shell, depth: box.depth }];
  const inside = sides.map((_, other) => footprint(sides, other, HALF));
  return subtractAll(strips, inside);
}

/**
 * The entities of a duct: its walls and roof (structure, solid, cut where the walls of the plan
 * already stand), a hatch at each end that has one (a leaf that rises on a signal), and its volume
 * (a zone with `duct`, from a little before each mouth).
 */
export function ductEntities(duct: PlanDuct, around: DuctSurroundings): Entity[] {
  const sides = ductSides(duct);
  const slabs = wallSlabs(around);
  const entities: Entity[] = [];
  const shell = { structure: 'wall', solid: true, color: '#8d969c', surface: { material: 'brushed-metal', tint: '#8d969c' } } as const;
  let count = 0;
  const box = (rect: Rect, y: number, height: number, label: string) => entities.push({
    id: `plan-duct-${duct.id}-${++count}`, label: `${label} · conduit ${duct.id}`, ...shell,
    position: [rect.x + rect.width / 2, y + height / 2, rect.z + rect.depth / 2], size: [rect.width, height, rect.depth],
  } as Entity);
  sides.forEach((_, index) => {
    for (const piece of subtractAll(sideWalls(sides, index), slabs)) box(piece, 0, DUCT.height, 'Paroi');
    for (const piece of normalize(subtractAll([footprint(sides, index, OUTER)], slabs))) box(piece, DUCT.height, DUCT.shell, 'Toit');
  });
  // Hatches: a leaf across the mouth, as wide as the inside, rising out of the way on a signal.
  const ends = [{ point: duct.points[0]!, side: sides[0]! }, { point: duct.points.at(-1)!, side: sides.at(-1)! }];
  ends.forEach(({ point, side }, end) => {
    if (!duct.hatch?.[end]) return;
    entities.push({
      id: `plan-duct-${duct.id}-hatch-${end + 1}`, label: `Trappe ${end + 1} · conduit ${duct.id}`, structure: 'door', solid: true,
      position: [point[0], DUCT.height / 2, point[1]], size: side.axis === 'x' ? [0.03, DUCT.height, DUCT.width] : [DUCT.width, DUCT.height, 0.03],
      color: '#a3abb0', mechanism: { type: 'door', travel: [0, round(DUCT.height * 0.95), 0] },
    } as Entity);
  });
  // The volume: the inside of each side, from LEAD before each mouth.
  sides.forEach((side, index) => {
    const sign = direction(side);
    const inner = footprint(sides, index, HALF);
    const grow = (rect: Rect, at: 'start' | 'end'): Rect => {
      const forward = at === 'end' ? sign : -sign;
      if (side.axis === 'x') return forward > 0 ? { ...rect, width: round(rect.width + LEAD) } : { ...rect, x: round(rect.x - LEAD), width: round(rect.width + LEAD) };
      return forward > 0 ? { ...rect, depth: round(rect.depth + LEAD) } : { ...rect, z: round(rect.z - LEAD), depth: round(rect.depth + LEAD) };
    };
    let volume = inner;
    if (index === 0) volume = grow(volume, 'start');
    if (index === sides.length - 1) volume = grow(volume, 'end');
    entities.push({
      id: `plan-duct-${duct.id}-zone-${index + 1}`, label: `Volume · conduit ${duct.id}`, structure: 'trigger', solid: false,
      position: [round(volume.x + volume.width / 2), DUCT.height / 2, round(volume.z + volume.depth / 2)], size: [volume.width, DUCT.height, volume.depth],
      color: '#9be15d', mechanism: { type: 'zone', duct: true },
    } as Entity);
  });
  return entities;
}
