// Lot CONDUITS-21 (docs/117 § 22, greg 2026-12-29 « remettre le surlignage du conduit pour commencer
// l'ajout d'une branche ») : a duct lit under the pointer, wherever it is pointed at, its roof and its
// inside seen from above included. Pure (tested in Node): what the view draws, in triangles.
import { DUCT, ductHeight, ductLevels, ductRoofAt, ductSpan, levelAlong, sideClimb, type PlanDuct } from './floor-plan-ducts';
import { ductBase } from './duct-edit';
import type { FloorPlan } from './room';
import type { DuctFace } from './duct-extrude';

type Vec3 = readonly [number, number, number];
type Color = readonly [number, number, number];
/** What the view draws over a level: lines, or with `fill` see-through triangles. */
export interface GuideShape { readonly points: readonly number[]; readonly color: Color; readonly fill?: true }

const EPS = 1e-6;
const quad = (a: Vec3, b: Vec3, c: Vec3, d: Vec3): number[] => [...a, ...b, ...c, ...a, ...c, ...d];

/** What is drawn of a duct: its line, heights and size. */
type DuctShape = Pick<PlanDuct, 'points' | 'levels' | 'height' | 'width' | 'incline'>;
/** A duct lit whole: its roof and its two sides, along its slopes, see-through. */
export function ductGlow(plan: FloorPlan, duct: PlanDuct, color: Color): GuideShape[] {
  return [{ points: ductBody(duct, ductBase(plan, duct)).points, color, fill: true }];
}

function ductBody(duct: DuctShape, base: number) {
  const { OUTER } = ductSpan(duct);
  // Just over the real faces, which it must not flicker with.
  const half = OUTER + 0.01;
  const points: number[] = [];
  const edges: number[] = [];
  const levels = ductLevels(duct);
  for (let side = 0; side < duct.points.length - 1; side++) {
    const [a, b] = [duct.points[side]!, duct.points[side + 1]!];
    const k = Math.abs(a[1] - b[1]) < EPS ? 0 : 1;
    const climb = sideClimb(duct, side);
    // Out to the corner's far wall, on the first side that meets there only.
    const way = Math.sign(b[k] - a[k]);
    const next = duct.points[side + 2];
    const turns = next && Math.abs(next[1 - k]! - b[1 - k]!) > EPS;
    const before = duct.points[side - 1];
    const turned = before && Math.abs(before[1 - k]! - a[1 - k]!) > EPS;
    const [from, to] = [a[k] + (turned ? way * half : 0), b[k] + (turns ? way * half : 0)];
    const [low, high] = [Math.min(from, to), Math.max(from, to)];
    const [inLow, inHigh] = [Math.min(a[k], b[k]), Math.max(a[k], b[k])];
    // Its slope where it will be, else from point to point (a side too short for it, drawn on the way).
    const fits = !climb || (climb.end > climb.start + EPS && climb.start > inLow - EPS && climb.end < inHigh + EPS);
    const cuts = [low, ...(!climb ? [] : fits ? [climb.start, climb.end] : [inLow, inHigh]).filter(cut => cut > low + EPS && cut < high - EPS), high];
    const heights = (along: number) => {
      const at = Math.min(inHigh, Math.max(inLow, along));
      const flat = levels[side]! + (levels[side + 1]! - levels[side]!) * Math.abs(at - a[k]) / Math.max(EPS, inHigh - inLow);
      const [floor, roof] = fits ? [levelAlong(duct, side, at), ductRoofAt(duct, side, at)] : [flat, flat + ductHeight(duct)];
      return [base + floor, base + roof + DUCT.shell + 0.01] as const;
    };
    const place = (along: number, y: number, across: number): Vec3 => (k ? [a[0] + across, y, along] : [along, y, a[1] + across]);
    for (let cut = 1; cut < cuts.length; cut++) {
      const [p, q] = [cuts[cut - 1]!, cuts[cut]!];
      const [[floorP, roofP], [floorQ, roofQ]] = [heights(p), heights(q)];
      points.push(...quad(place(p, roofP, -half), place(q, roofQ, -half), place(q, roofQ, half), place(p, roofP, half)));
      for (const across of [-half, half]) {
        points.push(...quad(place(p, floorP, across), place(q, floorQ, across), place(q, roofQ, across), place(p, roofP, across)));
        // Its edges, in bands wide enough to be seen from afar: along the roof, then along the floor.
        const inner = across - Math.sign(across) * BAND;
        edges.push(...quad(place(p, roofP, inner), place(q, roofQ, inner), place(q, roofQ, across), place(p, roofP, across)),
          ...quad(place(p, floorP, across), place(q, floorQ, across), place(q, floorQ + BAND, across), place(p, floorP + BAND, across)));
      }
    }
    // The two ends of the duct, framed.
    for (const [ends, along] of [[side === 0, a[k]], [side === duct.points.length - 2, b[k]]] as const) {
      if (!ends) continue;
      const [floor, roof] = heights(along);
      points.push(...quad(place(along, floor, -half), place(along, floor, half), place(along, roof, half), place(along, roof, -half)));
      for (const across of [-half, half - BAND]) edges.push(...quad(place(along, floor, across), place(along, floor, across + BAND), place(along, roof, across + BAND), place(along, roof, across)));
      edges.push(...quad(place(along, roof - BAND, -half), place(along, roof - BAND, half), place(along, roof, half), place(along, roof, -half)));
    }
  }
  return { points, edges };
}
const BAND = 0.05;

/**
 * A duct being drawn (lot CONDUITS-26, greg 2026-12-29 « il faut au minimum une représentation
 * simplifiée avant de valider ») : its volume, see-through, its edges in bands, and under a raised
 * one its shadow on the floor with a post at each point, so that its height reads. One point: a box
 * as wide as the duct, where it would begin. Triangles only: thin lines were lost from afar.
 */
export function ductGhost(points: readonly (readonly [number, number])[], levels: readonly number[], base: number, color: Color, { width, height, incline = true }: { readonly width: number; readonly height: number; readonly incline?: boolean }): GuideShape[] {
  if (!points.length) return [];
  const { OUTER } = ductSpan({ width });
  const [x, z] = points[0]!;
  const single = points.length === 1;
  const shape: DuctShape = {
    points: single ? [[x - OUTER, z], [x + OUTER, z]] : points.map(([px, pz]) => [px, pz] as [number, number]),
    levels: single ? [levels[0] ?? 0, levels[0] ?? 0] : points.map((_, index) => levels[index] ?? 0),
    height, width, ...(incline ? { incline: true as const } : {}),
  };
  const body = ductBody(shape, base);
  const marks: number[] = [];
  points.forEach(([px, pz], index) => {
    const level = levels[index] ?? 0;
    if (Math.abs(level) > 0.02) {
      for (const [dx, dz] of [[BAND / 2, 0], [0, BAND / 2]] as const) marks.push(...quad([px - dx, base, pz - dz], [px + dx, base, pz + dz], [px + dx, base + level, pz + dz], [px - dx, base + level, pz - dz]));
    }
    const next = points[index + 1];
    if (!next || (Math.abs(level) <= 0.02 && Math.abs(levels[index + 1] ?? 0) <= 0.02)) return;
    const [ax, az] = Math.abs(next[1] - pz) < EPS ? [0, BAND] : [BAND, 0];
    marks.push(...quad([px - ax, base + 0.01, pz - az], [next[0] - ax, base + 0.01, next[1] - az], [next[0] + ax, base + 0.01, next[1] + az], [px + ax, base + 0.01, pz + az]));
  });
  return [
    // Laid several times: nearly solid, whatever is behind.
    ...[0, 1].map(() => ({ points: body.points, color, fill: true as const })),
    ...[0, 1, 2, 3].map(() => ({ points: body.edges, color, fill: true as const })),
    ...(marks.length ? [0, 1, 2].map(() => ({ points: marks, color, fill: true as const })) : []),
  ];
}

/**
 * The place a face is pulled from, lit: the opening (an end) or the width of a branch on the wall,
 * filled, with an arrow the way it goes; from above (`free`), the place on the roof and both ways.
 */
export function faceGlow(duct: PlanDuct, face: DuctFace, color: Color): GuideShape[] {
  const { OUTER } = ductSpan(duct);
  const bottom = face.base + face.level;
  const top = bottom + ductHeight(duct) + DUCT.shell;
  const mid = (bottom + top) / 2;
  const shapes: GuideShape[] = [];
  const lit = (a: Vec3, b: Vec3, c: Vec3, d: Vec3) => {
    shapes.push({ points: [...a, ...b, ...b, ...c, ...c, ...d, ...d, ...a], color }, { points: quad(a, b, c, d), color, fill: true });
  };
  const ways: [number, number][] = face.free ? [[face.normal[0], face.normal[1]], [-face.normal[0], -face.normal[1]]] : [[face.normal[0], face.normal[1]]];
  for (const [nx, nz] of ways) {
    // The middle of the frame: an end's opening, or a branch's width on the wall.
    const [cx, cz] = face.kind === 'end' ? face.anchor : [face.anchor[0] + nx * (OUTER + 0.012), face.anchor[1] + nz * (OUTER + 0.012)];
    const [ax, az] = [Math.abs(nz), Math.abs(nx)];
    const corner = (side: number, y: number): Vec3 => [cx + ax * side * OUTER, y, cz + az * side * OUTER];
    lit(corner(-1, bottom), corner(1, bottom), corner(1, top), corner(-1, top));
    // A flat arrow, wide enough to be seen from afar.
    const at = (out: number, across: number): Vec3 => [cx + nx * out + ax * across, mid, cz + nz * out + az * across];
    const arrow = [...quad(at(0.08, -0.05), at(0.42, -0.05), at(0.42, 0.05), at(0.08, 0.05)), ...at(0.42, -0.16), ...at(0.68, 0), ...at(0.42, 0.16)];
    shapes.push({ points: arrow, color, fill: true }, { points: [...at(0.42, -0.16), ...at(0.68, 0), ...at(0.68, 0), ...at(0.42, 0.16), ...at(0.08, 0), ...at(0.68, 0)], color });
  }
  if (face.free) {
    const y = top + 0.012;
    const [x, z] = face.anchor;
    lit([x - OUTER, y, z - OUTER], [x + OUTER, y, z - OUTER], [x + OUTER, y, z + OUTER], [x - OUTER, y, z + OUTER]);
  }
  return shapes;
}
