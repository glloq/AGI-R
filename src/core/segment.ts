type Vector = readonly [number, number, number];

/** First contact as a fraction of the segment, including contact at the origin. */
export function intersectBox(start: Vector, end: Vector, center: Vector, size: Vector, margin = 0) {
  let entry = 0;
  let exit = 1;
  for (const axis of [0, 1, 2] as const) {
    const half = size[axis] / 2 + margin;
    const low = center[axis] - half - start[axis];
    const high = center[axis] + half - start[axis];
    const delta = end[axis] - start[axis];
    if (Math.abs(delta) < 1e-9) {
      if (low > 0 || high < 0) return null;
      continue;
    }
    const first = low / delta;
    const second = high / delta;
    entry = Math.max(entry, Math.min(first, second));
    exit = Math.min(exit, Math.max(first, second));
    if (entry > exit) return null;
  }
  return entry;
}

const local: [[number, number, number], [number, number, number]] = [[0, 0, 0], [0, 0, 0]];

/**
 * As `intersectBox`, for a box turned by `yaw` about the vertical (a pushed block that pivoted,
 * ADR 0151; same turn as Three.js `rotation.y`): the segment is brought into the box's own frame.
 */
export function intersectTurnedBox(start: Vector, end: Vector, center: Vector, size: Vector, yaw: number, margin = 0) {
  if (yaw === 0) return intersectBox(start, end, center, size, margin);
  const c = Math.cos(yaw), s = Math.sin(yaw);
  for (let i = 0; i < 2; i++) {
    const point = i === 0 ? start : end;
    const dx = point[0] - center[0], dz = point[2] - center[2];
    // The inverse turn: world (x, z) along the box's axes (c, −s) and (s, c).
    local[i]![0] = center[0] + dx * c - dz * s;
    local[i]![1] = point[1];
    local[i]![2] = center[2] + dx * s + dz * c;
  }
  return intersectBox(local[0], local[1], center, size, margin);
}
