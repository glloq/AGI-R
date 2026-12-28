import type { WallOpening } from './room';

/*
 * Openings through a low wall or an interior wall (question 3192, docs/206): a gate, a slot, a low
 * passage. One measure places them, along the wall from its first point: a corner added, a point moved
 * further on, and the opening stays where it is. An opening stays within one straight part.
 * Pure: the low wall's mesh and boxes, the plan's interior walls and the Studio all read it from here.
 */

/** What an opening leaves of the wall at each of its ends, at least (m). */
export const JAMB = 0.05;
const EPS = 1e-6;
const round = (value: number) => Math.round(value * 1e4) / 1e4;

/** An opening along its part [s0, s1] and up the wall [y0, y1] (m). */
export interface Hole { readonly s0: number; readonly s1: number; readonly y0: number; readonly y1: number; readonly index: number }
/** A full rectangle of the wall between its openings. */
export interface Panel { readonly s0: number; readonly s1: number; readonly y0: number; readonly y1: number }
export type Ground = readonly [x: number, z: number];

/** Length of each part of a wall along its points on the ground. */
export const partLengths = (points: readonly Ground[]) => points.slice(1).map((to, index) => Math.hypot(to[0] - points[index]![0], to[1] - points[index]![1]));

/**
 * The openings of each part, from its start: kept off the corners, cut at the wall's top, and never one
 * over another (the later one gives way). An opening too tall runs through the top: the wall is cut.
 */
export function holesOf(lengths: readonly number[], height: number, openings: readonly WallOpening[] | undefined): Hole[][] {
  const holes: Hole[][] = lengths.map(() => []);
  (openings ?? []).forEach((opening, index) => {
    let start = 0, part = 0;
    while (part < lengths.length - 1 && opening.at > start + lengths[part]! + EPS) start += lengths[part++]!;
    const length = lengths[part];
    if (length === undefined || length < 3 * JAMB || opening.from >= Math.min(opening.to, height) - 0.01) return;
    const width = Math.min(opening.width, length - 2 * JAMB), middle = Math.min(length - JAMB - width / 2, Math.max(JAMB + width / 2, opening.at - start));
    const hole = { s0: round(middle - width / 2), s1: round(middle + width / 2), y0: opening.from, y1: round(Math.min(opening.to, height)), index };
    if (holes[part]!.some(other => other.s0 < hole.s1 - EPS && other.s1 > hole.s0 + EPS && other.y0 < hole.y1 - EPS && other.y1 > hole.y0 + EPS)) return;
    holes[part]!.push(hole);
  });
  return holes;
}

/** What is left of a part [0, length] × [0, height], in as few rectangles as columns between its openings. */
export function panelsOf(length: number, height: number, holes: readonly Hole[]): Panel[] {
  const cuts = [...new Set([0, length, ...holes.flatMap(hole => [hole.s0, hole.s1])])].sort((a, b) => a - b);
  const panels: Panel[] = [];
  let open: Panel[] = [];
  for (let k = 0; k + 1 < cuts.length; k++) {
    const [s0, s1] = [cuts[k]!, cuts[k + 1]!];
    if (s1 - s0 < EPS) continue;
    const across = holes.filter(hole => hole.s0 < s1 - EPS && hole.s1 > s0 + EPS).sort((a, b) => a.y0 - b.y0);
    const full: [number, number][] = [];
    let y = 0;
    for (const hole of across) { if (hole.y0 > y + EPS) full.push([y, hole.y0]); y = Math.max(y, hole.y1); }
    if (y < height - EPS) full.push([y, height]);
    // The same height as in the column before: one rectangle goes on.
    open = full.map(([y0, y1]) => {
      const before = open.find(panel => Math.abs(panel.y0 - y0) < EPS && Math.abs(panel.y1 - y1) < EPS);
      if (before) panels.splice(panels.indexOf(before), 1);
      const panel = { s0: before?.s0 ?? s0, s1, y0, y1 };
      panels.push(panel);
      return panel;
    });
  }
  return panels;
}

/** Room left for a new opening `width` wide: the middle of the longest free run, along the whole wall. */
export function freePlace(lengths: readonly number[], height: number, openings: readonly WallOpening[] | undefined, width: number): number | undefined {
  let best: { at: number; run: number } | undefined, start = 0;
  holesOf(lengths, height, openings).forEach((holes, part) => {
    const stops = [...[...holes].sort((a, b) => a.s0 - b.s0), { s0: lengths[part]!, s1: lengths[part]! }];
    let from = 0;
    for (const { s0, s1 } of stops) {
      if (s0 - from >= width + 2 * JAMB && s0 - from > (best?.run ?? 0) + EPS) best = { at: round(start + (from + s0) / 2), run: s0 - from };
      from = Math.max(from, s1);
    }
    start += lengths[part]!;
  });
  return best?.at;
}
