import { SLIME_RADIUS, SLIME_TREAD_TILES, type SlimeLod } from './model';

export { SLIME_JUMPS, sampleSlimeJump, type SlimeJumpKind, type SlimeJumpSample } from '../../content/slime-jump';
const wrap = (x: number) => x-Math.floor(x);

/** Signed metres actually travelled, not desired velocity. Reset/teleport must pass discontinuity. */
export function advanceSlimeTread(phase: number, travel: number, radius = SLIME_RADIUS, discontinuity = false): number {
  if (discontinuity || !Number.isFinite(travel) || !Number.isFinite(radius) || radius<=0)
    return wrap(Number.isFinite(phase)?phase:0);
  return wrap((Number.isFinite(phase)?phase:0)+travel*SLIME_TREAD_TILES/(2*Math.PI*radius*1.038));
}

/** Projected diameter in render pixels: 36/48 hysteresis avoids threshold flicker. */
export function chooseSlimeLod(diameter: number, previous: SlimeLod, forceDetail = false): SlimeLod {
  if (forceDetail) return 0;
  return previous===0 ? (diameter<36?1:0) : (diameter>=48?0:1);
}

/** For perspective cameras, use view-space positive depth and effective vertical FOV. */
export function projectedSlimeDiameter(radius: number, depth: number, renderHeight: number, fovRadians: number): number {
  return radius*renderHeight/(Math.max(.001,depth)*Math.tan(fovRadians/2));
}
