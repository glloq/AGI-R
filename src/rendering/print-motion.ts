import type { Entity } from '../content/room';
import { frontYaw } from '../runtime/surveillance';

type Position = [number, number, number];

/** Share of the printing time the sheet spends coming out of the slot; the rest, reaching its place. */
export const SLOT_SHARE = 0.75;

const ease = (t: number) => t * t * (3 - 2 * t);
const lerp = (a: Position, b: Position, t: number): Position => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

/**
 * Where a printed sheet is drawn while its page comes out (docs/engine/29): from inside the
 * printer, at the height of its centre, out through its front face until the whole sheet is clear,
 * then on to the sheet's own place (`rest`). Progress 0 is inside, 1 is at rest. Visual only.
 */
export function sheetPosition(printer: Pick<Entity, 'size' | 'yaw' | 'angle'>, centre: Position, sheet: Pick<Entity, 'size'>, rest: Position, progress: number): Position {
  const yaw = frontYaw(printer);
  const front: Position = [Math.sin(yaw), 0, Math.cos(yaw)];
  const depth = Math.abs(front[0]) * printer.size[0] + Math.abs(front[2]) * printer.size[2];
  const length = Math.abs(front[0]) * sheet.size[0] + Math.abs(front[2]) * sheet.size[2];
  const out = depth / 2 + length / 2;
  const exit: Position = [centre[0] + front[0] * out, centre[1], centre[2] + front[2] * out];
  const p = Math.max(0, Math.min(1, progress));
  if (p < SLOT_SHARE) return lerp(centre, exit, ease(p / SLOT_SHARE));
  return lerp(exit, rest, ease((p - SLOT_SHARE) / (1 - SLOT_SHARE)));
}
