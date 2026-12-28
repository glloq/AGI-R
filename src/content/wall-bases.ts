import type { FloorPlan } from './room';

/**
 * Coverings of the foot of a room's walls (question 3191, docs/206): panelling, paint or padding from
 * the floor up to a height, wall by wall, with a line along the top. The author never cuts them: the
 * plan gives the holes of a wall (doors, low passages, ducts) and this module what is left between,
 * over and under them. Pure.
 */
type PlanRoom = FloorPlan['rooms'][number];
export type WallBase = NonNullable<PlanRoom['wallBases']>[number];
export type WallSide = NonNullable<WallBase['sides']>[number];

export const WALL_SIDES: readonly { readonly id: WallSide; readonly label: string }[] = [
  { id: 'north', label: 'Nord' }, { id: 'south', label: 'Sud' }, { id: 'west', label: 'Ouest' }, { id: 'east', label: 'Est' },
];
/** Heights the schema takes (m), what a new covering starts with, how far it and its line stand off the wall. */
export const WALL_BASE = { min: 0.2, max: 4, height: 1, thickness: 0.006, trim: 0.04, trimThickness: 0.014 } as const;
export const newWallBase = (): WallBase => ({ height: WALL_BASE.height, finish: { material: 'wood', tint: '#8f6544' } });

/** An opening or an obstacle on the face of a wall: along it, and its heights above the floor of the room. */
export interface WallGap { readonly from: number; readonly to: number; readonly bottom: number; readonly top: number }
/** A piece left of a covering, along the wall and in height. */
export interface WallPiece { readonly from: number; readonly to: number; readonly low: number; readonly high: number }

const EPS = 1e-4;

/** What a band from `low` to `high` keeps of a run of wall once its gaps are taken out: whole height between them, then over and under each. */
export function wallPieces(from: number, to: number, low: number, high: number, gaps: readonly WallGap[]): WallPiece[] {
  const met = gaps.filter(gap => gap.to > from + EPS && gap.from < to - EPS && gap.top > low + EPS && gap.bottom < high - EPS);
  const marks = [...new Set([from, to, ...met.flatMap(gap => [gap.from, gap.to])])].filter(at => at > from - EPS && at < to + EPS).sort((a, b) => a - b);
  const pieces: WallPiece[] = [];
  for (let k = 1; k < marks.length; k++) {
    const [a, b] = [marks[k - 1]!, marks[k]!];
    if (b - a < EPS) continue;
    let foot = low;
    const over = met.filter(gap => gap.from < b - EPS && gap.to > a + EPS).sort((p, q) => p.bottom - q.bottom);
    for (const gap of [...over, { bottom: high, top: high }]) {
      const top = Math.min(high, gap.bottom);
      if (top - foot > 0.005) {
        const beside = pieces.findIndex(piece => Math.abs(piece.to - a) < EPS && Math.abs(piece.low - foot) < EPS && Math.abs(piece.high - top) < EPS);
        if (beside >= 0) pieces[beside] = { ...pieces[beside]!, to: b };
        else pieces.push({ from: a, to: b, low: foot, high: top });
      }
      foot = Math.max(foot, gap.top);
    }
  }
  return pieces;
}

/** The part of a wall each covering of a room dresses, the later over the earlier: `[from, to]` runs along the wall, `origin` its west or north end. */
export function wallBaseRuns(bases: readonly WallBase[], side: WallSide, origin: number, from: number, to: number): { readonly index: number; readonly from: number; readonly to: number }[] {
  const runs: { index: number; from: number; to: number }[] = [];
  bases.forEach((base, index) => {
    if (base.sides && !base.sides.includes(side)) return;
    const [a, b] = base.span ? [Math.max(from, origin + Math.min(...base.span)), Math.min(to, origin + Math.max(...base.span))] : [from, to];
    if (b - a < 0.02) return;
    const kept = runs.flatMap(run => (run.to <= a + EPS || run.from >= b - EPS ? [run]
      : [{ ...run, to: Math.min(run.to, a) }, { ...run, from: Math.max(run.from, b) }].filter(part => part.to - part.from > 0.01)));
    runs.splice(0, runs.length, ...kept, { index, from: a, to: b });
  });
  return runs.sort((p, q) => p.from - q.from);
}
