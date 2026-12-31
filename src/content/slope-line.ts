import { stairSteps, STEP_HEIGHT } from '../runtime/terrain';
import type { Entity } from './room';

/**
 * A ramp or stairs as the wheels of a mobile robot take it (ROBOTS-7, docs/217, ADR 0318): a straight
 * line from its foot to its top. On stairs it rests on the noses of the treads, one tread sooner.
 */
export interface SlopeLine {
  readonly id: string;
  /** 0: along x, 2: along z; `rise`: which way it goes up. */
  readonly axis: 0 | 2;
  readonly rise: 1 | -1;
  /** Where it starts on that axis, how long it is on the ground, and its two heights. */
  readonly start: number;
  readonly run: number;
  readonly low: number;
  readonly high: number;
  /** Its middle and its half width on the other axis. */
  readonly middle: number;
  readonly half: number;
}
type Sloped = Pick<Entity, 'id' | 'position' | 'size' | 'shape' | 'slope' | 'riser' | 'mechanism'>;

/** Steeper than this (rise over run) its wheels would slip. */
const STEEP = 0.9;

/** What a robot rolls on, `legs`: one that climbs human steps too. A belt is none: it would carry it off. */
export function slopeLine(entity: Sloped, legs = false, at: readonly number[] = entity.position): SlopeLine | undefined {
  const { shape, slope, size, riser } = entity;
  if (!slope || (shape !== 'ramp' && shape !== 'stairs') || entity.mechanism || (riser !== undefined && riser > STEP_HEIGHT && !legs)) return undefined;
  const axis = slope[1] === 'x' ? 0 : 2, other = axis ? 0 : 2, rise = slope[0] === '+' ? 1 : -1, run = size[axis];
  if (size[1] / run > STEEP) return undefined;
  const tread = shape === 'stairs' ? run / stairSteps(size[1], riser) : 0;
  return { id: entity.id, axis, rise, start: at[axis]! - rise * (run / 2 + tread), run, low: at[1]! - size[1] / 2, high: at[1]! + size[1] / 2, middle: at[other]!, half: size[other] / 2 };
}

/** How far along it a point is: 0 at its foot, 1 at its top, beyond them outside. */
export const alongSlope = (line: SlopeLine, x: number, z: number) => ((line.axis ? z : x) - line.start) * line.rise / line.run;
/** Its height there; past its ends, that of the floor it leads to. */
export const slopeHeight = (line: SlopeLine, x: number, z: number) => line.low + (line.high - line.low) * Math.max(0, Math.min(1, alongSlope(line, x, z)));

/** Two floors this near are the same one (m). */
const SAME = 0.1;
/**
 * The heights a robot whose wheels are at `y` goes through on its way straight from one point to another:
 * where along it (0 to 1), and how high. None: it meets no slope. One met by its side is not climbed.
 */
export function rolls(lines: readonly SlopeLine[], from: readonly [number, number], to: readonly [number, number], y: number): (readonly [part: number, height: number])[] {
  const dx = to[0] - from[0], dz = to[1] - from[1];
  const met = lines.flatMap(line => {
    const across = line.axis ? [from[0], dx] as const : [from[1], dz] as const;
    const a = alongSlope(line, from[0], from[1]), b = alongSlope(line, to[0], to[1]);
    let enter = 0, leave = 1;
    for (const [start, by, low, high] of [[a, b - a, 0, 1], [across[0], across[1], line.middle - line.half, line.middle + line.half]] as const) {
      if (Math.abs(by) < 1e-9) { if (start <= low + 1e-6 || start >= high - 1e-6) return []; continue; }
      const p = (low - start) / by, q = (high - start) / by;
      enter = Math.max(enter, Math.min(p, q));
      leave = Math.min(leave, Math.max(p, q));
    }
    if (leave - enter < 1e-6) return [];
    const height = (part: number) => slopeHeight(line, from[0] + dx * part, from[1] + dz * part);
    return [{ enter, leave, first: height(enter), last: height(leave), ends: leave > 1 - 1e-6 || [line.low, line.high].some(level => Math.abs(height(leave) - level) < SAME) }];
  }).sort((one, two) => one.enter - two.enter);
  const found: [number, number][] = [];
  let height = y, past = 0;
  for (const { enter, leave, first, last, ends } of met) {
    if (!ends || enter < past - 1e-6 || Math.abs(first - height) > SAME) continue;
    found.push([enter, first], [leave, last]);
    height = last;
    past = leave;
  }
  return found;
}
/**
 * How a body `half` wide leans on the slope its feet are on: how much the ground rises by metre along x and z.
 * Its two ends are felt, so that it tips over the foot and the top little by little; undefined on the flat.
 */
export function leanOn(lines: readonly SlopeLine[], x: number, z: number, feet: number, half: number): readonly [number, number] | undefined {
  for (const line of lines) {
    const part = alongSlope(line, x, z), edge = half / line.run;
    if (part <= -edge || part >= 1 + edge || Math.abs((line.axis ? x : z) - line.middle) > line.half || Math.abs(slopeHeight(line, x, z) - feet) > 0.12) continue;
    const by = line.axis ? [0, half] as const : [half, 0] as const;
    const rises = (slopeHeight(line, x + by[0], z + by[1]) - slopeHeight(line, x - by[0], z - by[1])) / (2 * half);
    if (Math.abs(rises) > 1e-4) return line.axis ? [0, rises] : [rises, 0];
  }
  return undefined;
}
